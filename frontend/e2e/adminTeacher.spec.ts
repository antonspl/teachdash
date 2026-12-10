import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  chooseLanguage,
  createStudent,
  createTeacherWithJoinLink,
  loginAsAdminInUi,
} from './accounts'
import { settle, stableBox } from './layout'

const NBSP = ' '

function teacherRow(over: Record<string, unknown> = {}) {
  return {
    id: 't1',
    name: 'Anna Smith',
    email: 'anna@example.com',
    role: 'TEACHER',
    timeZone: 'UTC',
    active: true,
    hasPassword: true,
    ...over,
  }
}

// The Teachers list has 45 teachers and the teacher "t1" is first on every page of 20
// (so a link to it is there for any `page`); the lookup (size 100) gets the whole list.
// "t1" has the given students.
async function stubBackend(
  page: Page,
  students: unknown[],
  teacher: Record<string, unknown> = {},
) {
  await page.route('**/api/admin/teachers?*', (route) => {
    const size = Number(new URL(route.request().url()).searchParams.get('size'))
    const fillers = Array.from({ length: 44 }, (_, index) =>
      teacherRow({
        id: `x${index}`,
        name: `Pager Person ${String(index + 1).padStart(2, '0')}`,
        email: `pager${index + 1}@example.com`,
      }),
    )
    const items =
      size >= 45
        ? [teacherRow(teacher), ...fillers]
        : [teacherRow(teacher), ...fillers.slice(0, size - 1)]
    return route.fulfill({ json: { items, total: 45 } })
  })
  await page.route('**/api/admin/teachers/t1/students', (route) =>
    route.fulfill({ json: students }),
  )
}

function studentRow(index: number, over: Record<string, unknown> = {}) {
  return {
    id: `s${index}`,
    name: `Student Number ${index}`,
    email: `student${index}@example.com`,
    timeZone: 'Europe/Berlin',
    active: true,
    nativeLanguage: 'en',
    ...over,
  }
}

async function noSideScroll(page: Page) {
  await settle(page)
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }))
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport)
}

test('[web-admin-teachers/R7-S1] The name link opens the teacher page, which survives a reload', async ({
  page,
  playwright,
  baseURL,
}) => {
  test.skip(
    test.info().project.name !== 'desktop-chromium',
    'Uses the desktop keyboard',
  )
  // given a teacher with two students
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const name = `Linked Teacher ${unique}`
  const teacher = await createTeacherWithJoinLink(playwright, baseURL, name)
  await createStudent(playwright, baseURL, teacher, { name: 'Zed Student' })
  await createStudent(playwright, baseURL, teacher, { name: 'Amy Student' })
  await loginAsAdminInUi(page)
  await page.goto(`/admin?q=${encodeURIComponent(name)}`)
  const link = page.getByRole('link', { name })
  await expect(link).toBeVisible()

  // then the name link comes before the row's actions in the Tab order
  const row = page.getByRole('row').filter({ has: link })
  await link.focus()
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(
    'BUTTON',
  )
  expect(
    await row
      .locator('a, button')
      .first()
      .evaluate((el) => el.tagName),
  ).toBe('A')

  // when it is pressed
  await link.focus()
  await page.keyboard.press('Enter')

  // then the teacher page shows the name, the count and both students
  await expect(page.getByRole('heading', { level: 1, name })).toBeFocused()
  await expect(page).toHaveURL(/\/admin\/teachers\/[^/]+$/)
  const table = page.getByRole('table', { name: en.students.table })
  await expect(table.getByRole('row')).toHaveCount(3)
  await expect(page.getByText(`2${NBSP}students`).first()).toBeVisible()
  const names = await table.locator('tbody tr td:first-child').allTextContents()
  expect(names[0]).toContain('Amy Student')

  // and a reload (no state) finds the title by lookup
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(table.getByRole('row')).toHaveCount(3)
})

test('[web-admin-teachers/R7-S9] An unknown id shows the not-found state in the frame', async ({
  page,
}) => {
  await loginAsAdminInUi(page)
  await page.goto('/admin/teachers/no-such-teacher')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: en.adminTeacher.titleFallback,
    }),
  ).toBeVisible()
  await expect(page.getByRole('alert')).toHaveText(en.adminTeacher.notFound)
  await expect(page.getByRole('table')).toHaveCount(0)
  await page.getByRole('link', { name: en.adminTeacher.toTeachers }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(
    page.getByRole('heading', { level: 1, name: en.rail.teachers }),
  ).toBeFocused()
})

test('[web-admin-teachers/R7-S11] Back on a phone returns to the list with its search and page', async ({
  page,
}) => {
  // given a list on page 2 with a search, below 64rem
  await page.setViewportSize({ width: 360, height: 800 })
  await loginAsAdminInUi(page)
  await stubBackend(page, [studentRow(1)])
  await page.goto('/admin?q=an&page=2')
  const link = page.getByRole('link', { name: 'Anna Smith' })
  await link.click()
  await expect(page).toHaveURL(/\/admin\/teachers\/t1$/)

  // then the title bar has the parent line and the back button
  await expect(
    page.getByRole('heading', { level: 1, name: 'Anna Smith' }),
  ).toBeVisible()
  const back = page.locator('[data-frame-back]')
  await expect(back).toBeVisible()
  await expect(
    page.locator('main p', { hasText: en.rail.teachers }).first(),
  ).toBeVisible()
  await noSideScroll(page)

  // when it is pressed, the list is back with the search kept and its h1 focused
  await back.click()
  await expect(page).toHaveURL(/\/admin\?q=an&page=2$/)
  await expect(page.getByRole('searchbox')).toHaveValue('an')
  await expect(
    page.getByRole('heading', { level: 1, name: en.rail.teachers }),
  ).toBeFocused()
})

for (const [code, texts] of [
  ['en', en],
  ['ru', ru],
] as const) {
  test(`[web-admin-teachers/R7-S13] The page fits a phone screen (${code})`, async ({
    page,
  }) => {
    // given a student with a long email and zone and a teacher with a very long name
    await page.setViewportSize({ width: 360, height: 800 })
    await loginAsAdminInUi(page)
    await chooseLanguage(page, code)
    const longName = `Teacher ${'LongName'.repeat(25)}`
    await stubBackend(
      page,
      [
        studentRow(1, {
          name: 'Анастасия Константинопольская-Ковалёва',
          email: `${'x'.repeat(40)}@example.com`,
          timeZone: 'America/Argentina/ComodRivadavia',
          nativeLanguage: 'ru',
        }),
        studentRow(2),
      ],
      { name: longName },
    )
    await page.goto('/admin')
    await page.getByRole('link', { name: longName }).click()

    // then
    const title = page.getByRole('heading', { level: 1 })
    const table = page.getByRole('table', { name: texts.students.table })
    await expect(table.getByRole('row')).toHaveCount(3)
    await noSideScroll(page)
    const titleBox = await stableBox(title)
    expect(titleBox.height).toBeGreaterThan(40)
    expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
    const count = page.getByText(new RegExp(`^2${NBSP}`)).first()
    expect((await stableBox(count)).y).toBeGreaterThanOrEqual(
      titleBox.y + titleBox.height - 1,
    )

    // each row: name and language on the first line, email and zone on the second
    const cells = table.locator('tbody tr').first().getByRole('cell')
    const [first, language, zone] = await Promise.all(
      [0, 1, 2].map((index) => stableBox(cells.nth(index))),
    )
    expect(Math.abs(first.y - language.y)).toBeLessThan(6)
    expect(zone.y).toBeGreaterThan(language.y)
    expect(language.x).toBeGreaterThan(first.x)
    await expect(table.getByRole('button')).toHaveCount(0)
  })
}

test('[web-admin-teachers/R7-S13] In Russian the table follows R38-S6 at 1024 and 1232', async ({
  page,
}) => {
  test.skip(
    test.info().project.name !== 'desktop-chromium',
    'Sets its own viewport',
  )
  await page.setViewportSize({ width: 1280, height: 800 })
  await loginAsAdminInUi(page)
  await chooseLanguage(page, 'ru')
  await stubBackend(page, [
    studentRow(1, {
      name: 'Анастасия Константинопольская',
      email: 'anastasiya.konstantinopolskaya@example.com',
      timeZone: 'America/Argentina/ComodRivadavia',
      nativeLanguage: 'pt',
    }),
    studentRow(2, { nativeLanguage: 'ru' }),
  ])
  await page.goto('/admin')
  await page.getByRole('link', { name: 'Anna Smith' }).click()
  const table = page.getByRole('table', { name: ru.students.table })
  await expect(table.getByRole('row')).toHaveCount(3)
  for (const width of [1024, 1232]) {
    await page.setViewportSize({ width, height: 800 })
    await settle(page)
    for (const row of await table.locator('tbody tr').all()) {
      const cells = row.getByRole('cell')
      await expect(cells).toHaveCount(3)
      const [name, language, zone] = await Promise.all(
        [0, 1, 2].map((index) => stableBox(cells.nth(index))),
      )
      expect(Math.abs(name.y - language.y)).toBeLessThan(6)
      expect(Math.abs(name.y - zone.y)).toBeLessThan(6)
      expect(language.x).toBeGreaterThanOrEqual(name.x + name.width - 1)
      expect(zone.x).toBeGreaterThanOrEqual(language.x + language.width - 1)
    }
    await noSideScroll(page)
    expect(await table.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
  }
})
