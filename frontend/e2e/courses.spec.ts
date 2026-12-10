import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, pageOf } from './accounts'
import { settle, stableBox } from './layout'

const longTitle = 'Я'.repeat(200)

async function createCourse(page: Page, title: string, language = 'English') {
  await page.getByRole('button', { name: en.courses.add }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(en.courses.create.titleLabel).fill(title)
  await dialog
    .getByLabel(en.courses.create.language)
    .selectOption({ label: language })
  await dialog.getByRole('button', { name: en.courses.create.submit }).click()
}

async function rowTitles(page: Page) {
  return page
    .getByRole('table', { name: en.courses.tableLabel })
    .getByRole('row')
    .evaluateAll((rows) =>
      rows
        .slice(1)
        .map((row) => row.querySelector('[role="cell"]')?.textContent),
    )
}

async function mockCourses(page: Page) {
  await page.route('**/api/teacher/courses?*', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: pageOf([
            {
              id: '1',
              title: longTitle,
              instructionLanguage: 'ru',
              targetLanguage: null,
            },
            {
              id: '2',
              title: 'Reading club',
              instructionLanguage: 'en',
              targetLanguage: 'ru',
            },
          ]),
        })
      : route.fallback(),
  )
}

async function horizontalOverflow(page: Page) {
  await settle(page)
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
}

test('[web-content-structure/R1-S6] The list fits a 360 px screen', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourses(page)
  for (const code of ['en', 'ru'] as const) {
    if (code === 'ru') await chooseLanguage(page, 'ru')
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/teacher')
    const copy = code === 'ru' ? ru : en
    const table = page.getByRole('table', { name: copy.courses.tableLabel })
    await expect(table).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)

    const long = table.getByText(longTitle)
    const longBox = await stableBox(long)
    expect(longBox.x + longBox.width).toBeLessThanOrEqual(360)
    await settle(page)
    expect(
      await long.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true)

    const rows = table.getByRole('row')
    for (const index of [1, 2]) {
      const row = rows.nth(index)
      const rename = row.getByRole('button', {
        name: copy.courses.rename.action,
      })
      const renameBox = await stableBox(rename)
      const cells = await row.getByRole('cell').all()
      for (const cell of cells.slice(0, 2)) {
        const box = await stableBox(cell)
        expect(renameBox.y).toBeGreaterThanOrEqual(box.y + box.height - 1)
      }
    }
    const add = page.getByRole('button', { name: copy.courses.add })
    const heading = page.getByRole('heading', { level: 1 })
    const [addBox, headingBox] = [
      await stableBox(add),
      await stableBox(heading),
    ]
    expect(addBox.y).toBeGreaterThanOrEqual(headingBox.y + headingBox.height)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const last = rows.last()
    const tabBar = page.getByRole('navigation', { name: copy.rail.label })
    const lastBox = await stableBox(last)
    const tabBox = await stableBox(tabBar)
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(tabBox.y + 1)
  }
})

test('[web-content-structure/R1-S3] The empty state fits a 360 px screen in both languages', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  for (const code of ['en', 'ru'] as const) {
    if (code === 'ru') await chooseLanguage(page, 'ru')
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/teacher')
    const copy = code === 'ru' ? ru : en
    await expect(page.getByText(copy.courses.empty)).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    const add = page.getByRole('button', { name: copy.courses.add })
    const heading = page.getByRole('heading', { level: 1 })
    const [addBox, headingBox] = [
      await stableBox(add),
      await stableBox(heading),
    ]
    expect(addBox.y).toBeGreaterThanOrEqual(headingBox.y + headingBox.height)
    await expect(
      page
        .getByRole('navigation', { name: copy.rail.label })
        .getByRole('link', { name: copy.rail.courses }),
    ).toHaveAttribute('aria-current', 'page')
  }
})

test('[web-content-structure/R1-S7] Russian actions drop under the title on a narrow main area', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourses(page)
  await chooseLanguage(page, 'ru')
  const rename = ru.courses.rename.action

  for (const width of [1024, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/teacher')
    const row = page
      .getByRole('table', { name: ru.courses.tableLabel })
      .getByRole('row')
      .nth(2)
    const title = await stableBox(row.getByRole('cell').first())
    const button = row.getByRole('button', { name: new RegExp(`^${rename}`) })
    const box = await stableBox(button)
    await expect(button).toHaveText(rename)
    await settle(page)
    expect(
      await button.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    ).toBe(true)
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    const titleText = row.getByText('Reading club')
    const text = await stableBox(titleText)
    if (width === 1024) {
      expect(box.y).toBeGreaterThanOrEqual(text.y + text.height - 1)
      expect(Math.abs(box.x - title.x)).toBeLessThanOrEqual(1)
    } else {
      expect(box.y).toBeLessThan(text.y + text.height)
      expect(box.x).toBeGreaterThan(title.x + title.width)
    }
  }
})

test('[web-content-structure/R2-S12] A title in another case is a duplicate, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await createCourse(page, 'English B1')
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(await rowTitles(page)).toEqual(['English B1'])

  await createCourse(page, 'english b1')
  const dialog = page.getByRole('dialog')
  const title = dialog.getByLabel(en.courses.create.titleLabel)
  await expect(dialog.getByText(en.courses.errors.titleTaken)).toBeVisible()
  await expect(title).toBeFocused()

  await title.fill('English B2')
  await dialog.getByRole('button', { name: en.courses.create.submit }).click()
  await expect(dialog).toBeHidden()
  expect(await rowTitles(page)).toEqual(['English B2', 'English B1'])
})

test('[web-content-structure/R3-S4] A rename in the same title with another case, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await createCourse(page, 'English B1')
  await expect(page.getByRole('dialog')).toBeHidden()

  for (const next of ['english b1', 'English B1']) {
    await page
      .getByRole('button', {
        name: new RegExp(`^${en.courses.rename.action}:`),
      })
      .click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(en.courses.create.titleLabel).fill(next)
    await dialog
      .getByRole('button', { name: en.courses.rename.submit, exact: true })
      .click()
    await expect(dialog).toBeHidden()
    expect(await rowTitles(page)).toEqual([next])
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
})

function problemBody(status: number, code: string, errors?: unknown[]) {
  return {
    status,
    contentType: 'application/problem+json',
    body: JSON.stringify({ status, code, errors }),
  }
}

// The dialog fits the viewport, scrolls inside itself, and nothing in it is cut off.
async function expectDialogFits(page: Page, where: string) {
  const dialog = page.getByRole('dialog')
  await settle(page)
  const result = await dialog.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const cut = Array.from(node.querySelectorAll('*'))
      .filter((el) => !['INPUT', 'SELECT', 'OPTION'].includes(el.tagName))
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`)
    return {
      left: box.left,
      right: box.right,
      height: box.height,
      viewport: window.innerHeight,
      width: window.innerWidth,
      cut,
    }
  })
  expect(result.left, `${where}: left edge`).toBeGreaterThanOrEqual(0)
  expect(result.right, `${where}: right edge`).toBeLessThanOrEqual(result.width)
  expect(result.height, `${where}: height`).toBeLessThanOrEqual(result.viewport)
  expect(result.cut, `${where}: cut off`).toEqual([])
  expect(
    await horizontalOverflow(page),
    `${where}: scroll`,
  ).toBeLessThanOrEqual(0)
  const actions = dialog.getByRole('button').filter({ hasNotText: /^$/ })
  const names = await actions.allTextContents()
  expect(names.length).toBeGreaterThan(1)
}

async function expectStackedButtons(
  page: Page,
  cancel: string,
  primary: string,
) {
  const dialog = page.getByRole('dialog')
  const cancelBox = await stableBox(
    dialog.getByRole('button', { name: cancel, exact: true }),
  )
  const primaryBox = await stableBox(
    dialog.getByRole('button', { name: primary, exact: true }),
  )
  expect(cancelBox.y + cancelBox.height).toBeLessThanOrEqual(primaryBox.y + 1)
}

test('[web-content-structure/R4-S2] Dialogs and list fit a phone in both languages', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourses(page)
  let posts = 0
  await page.route('**/api/teacher/courses', (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    posts += 1
    return route.fulfill(
      posts % 2 === 1
        ? problemBody(400, 'VALIDATION_FAILED', [
            { field: 'title', code: 'REQUIRED' },
            { field: 'instructionLanguage', code: 'REQUIRED' },
          ])
        : problemBody(409, 'COURSE_LIMIT_REACHED'),
    )
  })
  await page.route('**/api/teacher/courses/1', (route) =>
    route.fulfill(
      problemBody(409, 'TITLE_TAKEN', [
        { field: 'title', code: 'TITLE_TAKEN' },
      ]),
    ),
  )
  for (const code of ['en', 'ru'] as const) {
    if (code === 'ru') await chooseLanguage(page, 'ru')
    const copy = code === 'ru' ? ru : en
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/teacher')
    await page.getByRole('button', { name: copy.courses.add }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expectDialogFits(page, `${code} create dialog`)
    await expectStackedButtons(
      page,
      copy.courses.create.cancel,
      copy.courses.create.submit,
    )

    const submit = dialog.getByRole('button', {
      name: copy.courses.create.submit,
    })
    await submit.click()
    await expect(
      dialog.getByText(copy.courses.errors.languageRequired),
    ).toBeVisible()
    await expectDialogFits(page, `${code} create dialog with errors`)
    await submit.click()
    await expect(
      dialog.getByText(copy.errors.COURSE_LIMIT_REACHED),
    ).toBeVisible()
    await expectDialogFits(page, `${code} create dialog with the limit banner`)

    // short viewport: the dialog scrolls inside itself
    await page.setViewportSize({ width: 360, height: 320 })
    await expectDialogFits(page, `${code} create dialog, short screen`)
    await page.setViewportSize({ width: 360, height: 800 })
    await dialog
      .getByRole('button', { name: copy.courses.create.cancel })
      .click()
    await expect(dialog).toBeHidden()

    await page
      .getByRole('button', {
        name: new RegExp(`^${copy.courses.rename.action}:`),
      })
      .first()
      .click()
    await expect(dialog).toBeVisible()
    await expectDialogFits(page, `${code} rename dialog`)
    await expectStackedButtons(
      page,
      copy.courses.create.cancel,
      copy.courses.rename.submit,
    )
    await dialog
      .getByRole('button', { name: copy.courses.rename.submit, exact: true })
      .click()
    await expect(dialog.getByText(copy.courses.errors.titleTaken)).toBeVisible()
    await expectDialogFits(page, `${code} rename dialog with TITLE_TAKEN`)
    await dialog
      .getByRole('button', { name: copy.courses.create.cancel })
      .click()
  }
})

// A short name for the focused element: its accessible label or text.
async function focusedName(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return '(none)'
    return (
      el?.getAttribute('aria-label') ??
      el?.textContent?.trim() ??
      el?.tagName ??
      ''
    )
  })
}

test('[web-content-structure/R4-S3] Keyboard order, Escape and focus return', async ({
  page,
  playwright,
  baseURL,
  browserName,
  isMobile,
}) => {
  test.skip(
    browserName === 'webkit' && isMobile,
    'Mobile WebKit emulation moves no focus with the Tab key',
  )
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await page.route('**/api/teacher/courses?*', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: pageOf([
            {
              id: '1',
              title: 'English B1',
              instructionLanguage: 'en',
              targetLanguage: null,
            },
            {
              id: '2',
              title: 'Reading club',
              instructionLanguage: 'en',
              targetLanguage: 'ru',
            },
          ]),
        })
      : route.fallback(),
  )
  const tabBarName = en.rail.label
  for (const wide of [true, false]) {
    await page.setViewportSize({ width: wide ? 1280 : 800, height: 900 })
    await page.goto('/teacher')
    await expect(
      page.getByRole('table', { name: en.courses.tableLabel }),
    ).toBeVisible()
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())

    const order: string[] = []
    for (let step = 0; step < 30; step++) {
      await page.keyboard.press('Tab')
      order.push(await focusedName(page))
    }
    const at = (name: string | RegExp) =>
      order.findIndex((entry) =>
        typeof name === 'string' ? entry === name : name.test(entry),
      )
    const skip = at(en.frame.skipToMain)
    expect(skip, order.join(' | ')).toBe(0)
    const add = at(en.courses.add)
    const firstLink = at('English B1')
    const secondLink = at('Reading club')
    const first = at(`${en.courses.rename.action}: English B1`)
    const second = at(`${en.courses.rename.action}: Reading club`)
    const navItem = at(en.rail.courses)
    expect(add, order.join(' | ')).toBeGreaterThanOrEqual(0)
    expect(firstLink).toBeGreaterThan(add)
    expect(first).toBeGreaterThan(firstLink)
    expect(secondLink).toBeGreaterThan(first)
    expect(second).toBeGreaterThan(secondLink)
    if (wide) {
      expect(navItem).toBeGreaterThan(skip)
      expect(navItem).toBeLessThan(add)
    } else {
      expect(add).toBeGreaterThan(skip)
      expect(navItem).toBeGreaterThan(second)
      const nav = page.getByRole('navigation', { name: tabBarName })
      await expect(nav).toBeVisible()
    }

    for (const opener of [
      page.getByRole('button', { name: en.courses.add }),
      page.getByRole('button', {
        name: `${en.courses.rename.action}: Reading club`,
      }),
    ]) {
      await opener.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      for (let step = 0; step < 12; step++) {
        await page.keyboard.press('Tab')
        // Tab may leave the page for the browser's own controls; it never reaches the page behind
        expect(
          await page.evaluate(
            () =>
              document.activeElement === document.body ||
              document.activeElement?.closest('dialog') !== null,
          ),
        ).toBe(true)
      }
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(opener).toBeFocused()
    }
  }
})

test('The skip link moves focus to the main area without outlining it', async ({
  page,
  playwright,
  baseURL,
  browserName,
  isMobile,
}) => {
  test.skip(
    browserName === 'webkit' && isMobile,
    'Mobile WebKit emulation moves no focus with the Tab key',
  )
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await page.goto('/teacher')
  await expect(
    page.getByRole('heading', { name: en.rail.courses }),
  ).toBeVisible()
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: en.frame.skipToMain })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  const main = page.getByRole('main')
  await expect(main).toBeFocused()
  await expect(main).toHaveCSS('outline-color', 'rgba(0, 0, 0, 0)')
})

async function mockOneCourse(page: Page) {
  await page.route('**/api/teacher/courses?*', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: pageOf([
            {
              id: 'c1',
              title: 'English B1',
              instructionLanguage: 'en',
              targetLanguage: null,
            },
          ]),
        })
      : route.fallback(),
  )
}

test('[web-content-structure/R5-S1] A course title opens the course page', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockOneCourse(page)
  await mockCoursePage(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/teacher')
  await page.getByRole('link', { name: 'English B1' }).click()

  await expect(page).toHaveURL(/\/teacher\/courses\/c1$/)
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveCount(1)
  await expect(heading).toHaveText('English B1')
  await expect(heading).toBeFocused()
  await expect(page.getByRole('button', { name: en.lessons.add })).toBeVisible()
  await expect(
    page.getByRole('navigation').getByRole('link', { name: en.rail.courses }),
  ).toHaveAttribute('aria-current', 'page')
})

async function mockCoursePage(page: Page) {
  await page.route('**/api/teacher/courses/c1/students', (route) =>
    route.fulfill({ json: [] }),
  )
  await page.route('**/api/teacher/courses/c1', (route) =>
    route.fulfill({
      json: {
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'en',
        targetLanguage: null,
      },
    }),
  )
  await page.route('**/api/teacher/courses/c1/lessons', (route) =>
    route.fulfill({
      json: [
        {
          id: 'l1',
          title: 'Greetings',
          position: 1,
          createdAt: '',
          updatedAt: '',
        },
      ],
    }),
  )
}

test('[web-content-structure/R5-S8] The rail stays on Courses and the phone has a way back', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockOneCourse(page)
  await mockCoursePage(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/teacher/courses/c1')
  await expect(
    page.getByRole('navigation').getByRole('link', { name: en.rail.courses }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('button', { name: new RegExp(`^${en.titleBar.back}`) }),
  ).toHaveCount(0)

  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/teacher/courses/c1')
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveText('English B1')
  const back = page.getByRole('button', {
    name: `${en.titleBar.back}: ${en.rail.courses}`,
  })
  await expect(back).toBeVisible()
  await expect(page.locator('p').filter({ hasText: /^Courses$/ })).toBeVisible()
  await expect(
    page
      .getByRole('navigation', { name: en.rail.label })
      .getByRole('link', { name: en.rail.courses }),
  ).toHaveAttribute('aria-current', 'page')
  await back.click()
  await expect(page).toHaveURL(/\/teacher$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    en.rail.courses,
  )
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})
