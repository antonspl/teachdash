import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  createStudent,
  createTeacherAndLoginInUi,
  createTeacherWithJoinLink,
  loginAsAdminInUi,
  loginInUi,
} from './accounts'

type Playwright = Parameters<typeof createTeacherAndLoginInUi>[1]

type Run = {
  role: string
  // Signs in through the login page and ends on the role's cabinet.
  signIn: (
    page: Page,
    playwright: Playwright,
    baseURL: string | undefined,
  ) => Promise<void>
  // The cabinet's h1 in Russian.
  heading: string
}

const runs: Run[] = [
  {
    role: 'teacher',
    signIn: async (page, playwright, baseURL) => {
      await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
    },
    heading: ru.rail.courses,
  },
  {
    role: 'student',
    signIn: async (page, playwright, baseURL) => {
      const teacher = await createTeacherWithJoinLink(playwright, baseURL)
      const student = await createStudent(playwright, baseURL, teacher)
      await loginInUi(page, student, /\/student$/)
    },
    heading: ru.cabinet.student,
  },
  {
    role: 'admin',
    signIn: (page) => loginAsAdminInUi(page),
    heading: ru.rail.teachers,
  },
]

for (const run of runs) {
  test(`[web-client/R20-S11] Choosing a language in the Profile menu returns focus to the Profile button (${run.role})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the UI language is en and the signed-in person has the Profile menu open
    await page.setViewportSize({ width: 1280, height: 800 })
    await run.signIn(page, playwright, baseURL)
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en')
    await page
      .getByRole('navigation', { name: en.rail.label })
      .getByRole('button', { name: en.header.profile })
      .click()

    // when the person chooses Русский in the menu
    await page.getByRole('menuitemradio', { name: 'Русский' }).click()

    // then the page re-renders in ru at once, with focus on the Profile button
    await expect(
      page.getByRole('heading', { level: 1, name: run.heading }),
    ).toBeVisible()
    const trigger = page
      .getByRole('navigation', { name: ru.rail.label })
      .getByRole('button', { name: ru.header.profile })
    await expect(trigger).toBeFocused()
    expect(
      await page.evaluate(() => document.activeElement === document.body),
    ).toBe(false)
    expect(
      await page.evaluate(() => localStorage.getItem('teachdash.lang')),
    ).toBe('ru')
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('ru')
  })
}
