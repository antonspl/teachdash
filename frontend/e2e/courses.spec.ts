import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'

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
  await page.route('**/api/teacher/courses', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: [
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
          ],
        })
      : route.fallback(),
  )
}

async function horizontalOverflow(page: Page) {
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
    const longBox = (await long.boundingBox())!
    expect(longBox.x + longBox.width).toBeLessThanOrEqual(360)
    expect(
      await long.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true)

    const rows = table.getByRole('row')
    for (const index of [1, 2]) {
      const row = rows.nth(index)
      const rename = row.getByRole('button', {
        name: copy.courses.rename.action,
      })
      const renameBox = (await rename.boundingBox())!
      const cells = await row.getByRole('cell').all()
      for (const cell of cells.slice(0, 2)) {
        const box = (await cell.boundingBox())!
        expect(renameBox.y).toBeGreaterThanOrEqual(box.y + box.height - 1)
      }
    }
    const add = page.getByRole('button', { name: copy.courses.add })
    const heading = page.getByRole('heading', { level: 1 })
    const [addBox, headingBox] = [
      (await add.boundingBox())!,
      (await heading.boundingBox())!,
    ]
    expect(addBox.y).toBeGreaterThanOrEqual(headingBox.y + headingBox.height)
    await page.mouse.wheel(0, 2000)
    const last = rows.last()
    const tabBar = page.getByRole('navigation', { name: copy.rail.label })
    const lastBox = (await last.boundingBox())!
    const tabBox = (await tabBar.boundingBox())!
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(tabBox.y + 1)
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
    const title = (await row.getByRole('cell').first().boundingBox())!
    const button = row.getByRole('button', { name: new RegExp(`^${rename}`) })
    const box = (await button.boundingBox())!
    await expect(button).toHaveText(rename)
    expect(
      await button.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    ).toBe(true)
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    const titleText = row.getByText('Reading club')
    const text = (await titleText.boundingBox())!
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
