import { expect, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import { ACCEPT } from '../src/api/headers'
import { createTeacherAndLoginInUi } from './accounts'

// A lesson made through the real backend for the item specs: a teacher, a course, a lesson
// and its parts, then the lesson page open at 1280 px.

async function csrf(page: Page) {
  const cookie = (await page.context().cookies()).find(
    (item) => item.name === 'XSRF-TOKEN',
  )
  expect(cookie, 'the backend sets the XSRF-TOKEN cookie').toBeTruthy()
  return { Accept: ACCEPT, 'X-XSRF-TOKEN': cookie!.value }
}

// A `POST` that must answer 201; returns the created resource.
export async function post(page: Page, path: string, data: unknown) {
  const response = await page.request.post(`/api/${path}`, {
    headers: await csrf(page),
    data,
  })
  expect(response.status(), path).toBe(201)
  return (await response.json()) as { id: string | number }
}

// Adds `count` theory items to a part through the API.
export async function postItems(
  page: Page,
  itemsPath: string,
  count: number,
  text = (index: number) => `Item number ${index}`,
) {
  for (let index = 1; index <= count; index++) {
    await post(page, itemsPath, {
      type: 'theory',
      payload: { text: text(index) },
    })
  }
}

export async function realLesson(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  partTitles: string[],
  // False when the test has logged a teacher in already.
  login = true,
) {
  if (login) await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const course = await post(page, 'teacher/courses', {
    title: 'English B1',
    instructionLanguage: 'en',
    targetLanguage: null,
  })
  const base = `teacher/courses/${course.id}/lessons`
  const lesson = await post(page, base, { title: 'Greetings' })
  const partsPath = `${base}/${lesson.id}/parts`
  const partIds: string[] = []
  for (const title of partTitles) {
    partIds.push(String((await post(page, partsPath, { title })).id))
  }
  return {
    // The items path of a part, for `postItems`.
    itemsPath: (index: number) => `${partsPath}/${partIds[index]}/items`,
    // Opens the lesson page through the course page, as a teacher does.
    open: async () => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(`/teacher/courses/${course.id}`)
      await page.getByRole('link', { name: 'Greetings' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Greetings',
      )
      await expect(
        page.getByRole('button', { name: en.parts.add }),
      ).toBeVisible()
    },
  }
}
