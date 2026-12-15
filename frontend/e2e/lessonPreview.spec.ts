import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, tabKey } from './accounts'
import { post } from './itemSetup'
import { settle, stableBox } from './layout'
import {
  expectNoSideScroll,
  expectTabbedInputsClearOfTabBar,
  gapSegment,
  longLesson,
  textSegment,
  type SeedItem,
  type SeedLesson,
} from './studentSetup'

// The teacher's lesson preview (web-content-items R21, R22) against the real backend: a
// teacher builds a course through the API and the page opens the preview by its address
// (the Preview link and its clicks are in the lesson page specs).

type Seeded = { courseId: string; lessonId: string }

const theory: SeedItem = {
  type: 'theory',
  title: 'Hello',
  payload: { text: 'Say **hello**.' },
}
const gapFill = (...answers: string[]): SeedItem => ({
  type: 'gap-fill',
  title: null,
  payload: {
    segments: [
      textSegment('I have a '),
      gapSegment(...answers),
      textSegment(' and a '),
      gapSegment('dog'),
      textSegment('.'),
    ],
  },
})
const presentSimple = (secret = 'zebra'): SeedLesson => ({
  title: 'Present Simple',
  open: false,
  parts: [
    { title: 'Warm-up', items: [theory] },
    { title: 'Practice', items: [gapFill(secret)] },
  ],
})

// The teacher the page is logged in as builds a course with one lesson through the API.
async function seedLesson(
  page: Page,
  lesson: SeedLesson,
  courseTitle = 'English B1',
  language = 'en',
): Promise<Seeded> {
  const course = await post(page, 'teacher/courses', {
    title: courseTitle,
    instructionLanguage: language,
    targetLanguage: null,
  })
  const base = `teacher/courses/${course.id}`
  const created = await post(page, `${base}/lessons`, { title: lesson.title })
  for (const part of lesson.parts) {
    const path = `${base}/lessons/${created.id}/parts`
    const madePart = await post(page, path, { title: part.title })
    for (const item of part.items) {
      const body: Record<string, unknown> = {
        type: item.type,
        payload: item.payload,
      }
      if (item.title) body.title = item.title
      await post(page, `${path}/${madePart.id}/items`, body)
    }
  }
  return { courseId: String(course.id), lessonId: String(created.id) }
}

const previewUrl = (seed: Seeded) =>
  `/teacher/courses/${seed.courseId}/lessons/${seed.lessonId}/preview`
const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const gaps = (page: Page) =>
  page.getByRole('textbox', { name: /^(Gap|Пропуск) \d+$/ })

function tokenOf(page: Page, property: string, token: string) {
  return page.evaluate(
    ([prop, name]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(prop, `var(${name})`)
      document.body.append(probe)
      const value = getComputedStyle(probe).getPropertyValue(prop)
      probe.remove()
      return value
    },
    [property, token],
  )
}

test('[web-content-items/R22-S1] The saved lesson is shown in order, with the requests of the page only and no accepted answer', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const seed = await seedLesson(page, presentSimple())
  const requests: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/')) {
      requests.push(`${request.method()} ${url.pathname}`)
    }
  })

  await page.goto(previewUrl(seed))

  await expect(h1(page)).toHaveText('Present Simple')
  await expect(
    page
      .getByRole('heading', { level: 2 })
      .or(page.getByRole('heading', { level: 3 })),
  ).toHaveText(['Warm-up', 'Hello', 'Practice'])
  await expect(page.getByText('hello', { exact: true })).toBeVisible()
  await expect(gaps(page)).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(1)
  // the accepted answer is nowhere in the text, a value or an attribute
  const html = await page.content()
  expect(html).not.toContain('zebra')
  for (const input of await gaps(page).all())
    await expect(input).toHaveValue('')

  const api = requests.filter((entry) => !entry.endsWith('/api/me'))
  const teacher = api.filter((entry) => entry.includes('/api/teacher/'))
  const base = `/api/teacher/courses/${seed.courseId}`
  expect(teacher.filter((entry) => entry.endsWith(`${base}`))).toHaveLength(1)
  expect(
    teacher.filter((entry) => entry.endsWith(`${base}/lessons`)),
  ).toHaveLength(1)
  expect(
    teacher.filter((entry) =>
      entry.endsWith(`/lessons/${seed.lessonId}/parts`),
    ),
  ).toHaveLength(1)
  expect(teacher.filter((entry) => entry.endsWith('/items'))).toHaveLength(2)
  expect(api.filter((entry) => entry.includes('/api/student/'))).toEqual([])
  expect(api.filter((entry) => entry.includes('answer'))).toEqual([])
})

test('[web-content-items/R22-S1] A Cyrillic lesson reads in Russian with «Пропуск 1» and no accepted answer', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const seed = await seedLesson(
    page,
    {
      title: 'Простое настоящее',
      open: false,
      parts: [
        {
          title: 'Практика',
          items: [
            {
              type: 'gap-fill',
              title: null,
              payload: {
                segments: [textSegment('У меня '), gapSegment('зебра')],
              },
            },
          ],
        },
      ],
    },
    'Русский',
    'ru',
  )
  await page.goto('/teacher')
  await chooseLanguage(page, 'ru')

  await page.goto(previewUrl(seed))

  await expect(h1(page)).toHaveText('Простое настоящее')
  await expect(page.getByRole('textbox', { name: 'Пропуск 1' })).toHaveValue('')
  await expect(page.getByText(ru.lessonPreview.notice)).toBeVisible()
  expect(await page.content()).not.toContain('зебра')
})

for (const width of [1280, 1920]) {
  test(`[web-content-items/R22-S2] The reading column, the back link and the notice at ${width} px`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
    const seed = await seedLesson(page, presentSimple())
    await page.goto(previewUrl(seed))
    await expect(h1(page)).toHaveText('Present Simple')
    await expect(gaps(page).first()).toBeVisible()
    await settle(page)

    const main = page.locator('main')
    await expect(main).toHaveCSS(
      'background-color',
      await tokenOf(page, 'background-color', '--color-surface'),
    )
    // the text column is --reading-width wide and centred in the area
    const reading = parseFloat(await tokenOf(page, 'width', '--reading-width'))
    const sides = await main.evaluate((node) => {
      const style = getComputedStyle(node)
      return {
        left: parseFloat(style.paddingLeft),
        right: parseFloat(style.paddingRight),
        inner: node.getBoundingClientRect().width,
      }
    })
    expect(sides.inner - sides.left - sides.right).toBeCloseTo(reading, 0)
    expect(sides.left).toBeCloseTo(sides.right, 0)
    const text = await page
      .getByText('Say', { exact: false })
      .first()
      .evaluate((node) => {
        const style = getComputedStyle(node)
        return {
          size: parseFloat(style.fontSize),
          line: parseFloat(style.lineHeight),
        }
      })
    expect(text.size).toBeCloseTo(
      parseFloat(await tokenOf(page, 'font-size', '--text-reading')),
      1,
    )
    expect(text.line / text.size).toBeCloseTo(1.6, 1)

    // the order: back link, h1, notice, first part
    const back = page.getByRole('link', { name: 'Back: Present Simple' })
    const notice = page.getByText(en.lessonPreview.notice)
    const part = page.getByRole('heading', { level: 2, name: 'Warm-up' })
    const boxes = [
      await stableBox(back),
      await stableBox(h1(page)),
      await stableBox(notice),
      await stableBox(part),
    ]
    for (let at = 1; at < boxes.length; at += 1) {
      expect(boxes[at].y).toBeGreaterThan(boxes[at - 1].y)
    }
    await expect(back).toHaveCSS(
      'font-size',
      await tokenOf(page, 'font-size', '--text-base'),
    )
    await expect(part).toHaveCSS(
      'font-size',
      await tokenOf(page, 'font-size', '--text-large'),
    )
    await expect(part).toHaveCSS('font-weight', '600')
    await expect(
      page.getByRole('heading', { level: 3, name: 'Hello' }),
    ).toHaveCSS('font-size', await tokenOf(page, 'font-size', '--text-reading'))

    // no side panel, lesson tree or progress bar; one main and one h1
    await expect(page.getByRole('complementary')).toHaveCount(0)
    await expect(page.getByRole('tree')).toHaveCount(0)
    await expect(page.getByRole('progressbar')).toHaveCount(0)
    await expect(page.locator('main')).toHaveCount(1)
    await expect(h1(page)).toHaveCount(1)
    await expect(
      page.getByRole('link', { name: en.rail.courses }),
    ).toHaveAttribute('aria-current', 'page')
  })
}

test('[web-content-items/R22-S4] A typed answer stays local: no request, no form, no Send, empty after a reload', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const seed = await seedLesson(page, presentSimple())
  await page.addInitScript(() => {
    const sent: string[] = []
    ;(window as unknown as { __beacons: string[] }).__beacons = sent
    navigator.sendBeacon = (url) => {
      sent.push(String(url))
      return true
    }
    const open = XMLHttpRequest.prototype.open
    XMLHttpRequest.prototype.open = function (
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ) {
      sent.push(`xhr ${method} ${url}`)
      return (open as (...args: unknown[]) => void).call(
        this,
        method,
        url,
        ...rest,
      )
    } as typeof open
  })
  const requests: string[] = []
  page.on('request', (request) => {
    requests.push(`${request.method()} ${new URL(request.url()).pathname}`)
  })
  await page.goto(previewUrl(seed))
  await expect(gaps(page)).toHaveCount(2)
  await settle(page)
  const loaded = requests.length
  const beacons = await page.evaluate(
    () => (window as unknown as { __beacons: string[] }).__beacons.length,
  )

  await gaps(page).first().fill('cat')
  await gaps(page).first().press('Enter')
  await gaps(page).nth(1).fill('dog')

  await expect(gaps(page).first()).toHaveValue('cat')
  await expect(gaps(page).nth(1)).toHaveValue('dog')
  const main = page.locator('main')
  await expect(main.locator('form')).toHaveCount(0)
  await expect(main.getByRole('button')).toHaveCount(0)
  await expect(main.locator('[aria-live]')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveCount(1)
  await expect(page.getByRole('status')).toHaveText(en.lessonPreview.notice)
  await settle(page)
  expect(requests.length).toBe(loaded)
  expect(requests.filter((entry) => entry.includes('/api/student/'))).toEqual(
    [],
  )
  expect(requests.filter((entry) => !entry.startsWith('GET'))).toEqual([])
  expect(
    await page.evaluate(
      () => (window as unknown as { __beacons: string[] }).__beacons.length,
    ),
  ).toBe(beacons)

  await page.reload()
  await expect(gaps(page).first()).toHaveValue('')
  await expect(gaps(page).nth(1)).toHaveValue('')
})

test('[web-content-items/R21-S7] A teacher whose session ended before the first load sees the login page and the session-ended message, with no lesson title', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const seed = await seedLesson(page, presentSimple())
  await page.route('**/api/teacher/courses/**', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/problem+json',
      body: JSON.stringify({ status: 401, code: 'UNAUTHENTICATED' }),
    }),
  )

  await page.goto(previewUrl(seed))

  await expect(h1(page)).toHaveText(en.login.title)
  await expect(page.getByText(en.login.sessionEnded)).toBeVisible()
  await expect(page.getByText('Present Simple')).toHaveCount(0)
  await expect(page.getByText('Warm-up')).toHaveCount(0)
})

test("[web-content-items/R22-S9] Teacher B opening teacher A's lesson sees the not-found state and nothing of A's lesson", async ({
  page,
  playwright,
  baseURL,
  browser,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const secret = 'Anna secret lesson'
  const a = await seedLesson(page, {
    ...presentSimple('quokka'),
    title: secret,
  })

  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 800 },
  })
  try {
    const other = await context.newPage()
    await createTeacherAndLoginInUi(other, playwright, baseURL, 'Boris')
    const b = await seedLesson(other, presentSimple('okapi'), 'Boris course')

    // A's course and lesson, then A's lesson id under B's own course
    for (const address of [
      previewUrl(a),
      `/teacher/courses/${b.courseId}/lessons/${a.lessonId}/preview`,
    ]) {
      await other.goto(address)
      await expect(other.getByRole('alert')).toHaveText(en.parts.lessonNotFound)
      await expect(h1(other)).toHaveText(en.parts.pageTitleFallback)
      const course = other.getByRole('link', { name: en.parts.toCourse })
      await expect(course).toBeVisible()
      await expect(other.getByText(en.lessonPreview.notice)).toHaveCount(0)
      await expect(other.getByRole('heading', { level: 2 })).toHaveCount(0)
      await expect(other.getByRole('heading', { level: 3 })).toHaveCount(0)
      const html = await other.content()
      for (const word of [secret, 'Warm-up', 'Practice', 'Hello', 'quokka']) {
        expect(html, word).not.toContain(word)
      }
      // the back link above the h1 stays on a wide screen
      await expect(other.getByRole('link', { name: /^Back:/ })).toBeVisible()
    }
  } finally {
    await context.close()
  }
})

for (const width of [360, 320]) {
  for (const language of ['en', 'ru'] as const) {
    test(`[web-content-items/R22-S12] The long lesson fits ${width} px in ${language}`, async ({
      page,
      playwright,
      baseURL,
      browserName,
    }) => {
      const copy = language === 'en' ? en : ru
      await page.setViewportSize({ width, height: 800 })
      await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
      const long = longLesson('W')
      long.parts[0].items.push({
        type: 'theory',
        title: 'Formula',
        payload: {
          text: [
            `Long ${'V'.repeat(300)}`,
            '',
            '| one | two | three | four | five | six |',
            '|---|---|---|---|---|---|',
            `| ${'a'.repeat(40)} | b | c | d | e | f |`,
            '',
            'Pythagoras: $x^2 + y^2 = z^2$',
          ].join('\n'),
        },
      })
      const seed = await seedLesson(page, long)
      if (language === 'ru') {
        await page.goto('/teacher')
        await chooseLanguage(page, 'ru')
      }
      await page.goto(previewUrl(seed))
      await expect(h1(page)).toBeVisible()
      await expect(gaps(page)).toHaveCount(25)
      await settle(page)

      await expectNoSideScroll(page, `${width} ${language}`)
      for (const heading of [
        h1(page),
        page.getByRole('heading', { level: 2 }),
        page.getByText(copy.lessonPreview.notice),
      ]) {
        const box = await stableBox(heading)
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        expect(
          await heading.evaluate((node) => node.scrollWidth - node.clientWidth),
        ).toBeLessThanOrEqual(0)
      }
      expect(
        await page
          .getByText('W'.repeat(500), { exact: false })
          .last()
          .evaluate((node) => node.scrollWidth - node.clientWidth),
      ).toBeLessThanOrEqual(0)
      // the title bar shows the back button and the parent line
      await expect(page.locator('[data-frame-back]')).toBeVisible()
      await expect(
        page.locator('main p').filter({ hasText: 'English B1' }).first(),
      ).toHaveText('English B1')
      // a focused gap is not hidden by the tab bar
      await expectTabbedInputsClearOfTabBar(
        page,
        gaps(page),
        tabKey(browserName),
        copy.rail.label,
        width,
      )
      await expectNoSideScroll(page, `${width} ${language} after focus`)
    })
  }
}
