import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'

const longTitle = 'Я'.repeat(200)

async function mockCoursePage(page: Page) {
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
        { id: 'l1', title: longTitle, position: 1 },
        { id: 'l2', title: 'Short', position: 2 },
      ],
    }),
  )
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
}

test('[web-content-structure/R5-S9] The page fits a 360 px screen', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCoursePage(page)
  for (const code of ['en', 'ru'] as const) {
    if (code === 'ru') await chooseLanguage(page, 'ru')
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/teacher/courses/c1')
    const copy = code === 'ru' ? ru : en
    const table = page.getByRole('table', { name: copy.lessons.tableLabel })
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
      const buttons = row.getByRole('button')
      await expect(buttons).toHaveCount(4)
      const cell = (await row.getByRole('cell').first().boundingBox())!
      for (const button of await buttons.all()) {
        const box = (await button.boundingBox())!
        expect(box.y).toBeGreaterThanOrEqual(cell.y + cell.height - 1)
        expect(box.x + box.width).toBeLessThanOrEqual(360)
      }
    }
    // The number sits beside the first line of the title; a wrapped title continues
    // under the title, not under the number.
    const numberBox = (await rows
      .nth(1)
      .getByText('1', { exact: true })
      .boundingBox())!
    expect(numberBox.x + numberBox.width).toBeLessThanOrEqual(longBox.x + 1)
    expect(numberBox.y + numberBox.height).toBeLessThanOrEqual(
      longBox.y + longBox.height / 2,
    )

    const add = page.getByRole('button', { name: copy.lessons.add })
    const heading = page.getByRole('heading', { level: 1 })
    const [addBox, headingBox] = [
      (await add.boundingBox())!,
      (await heading.boundingBox())!,
    ]
    expect(addBox.y).toBeGreaterThanOrEqual(headingBox.y + headingBox.height)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const tabBar = page.getByRole('navigation', { name: copy.rail.label })
    const lastBox = (await rows.last().boundingBox())!
    const tabBox = (await tabBar.boundingBox())!
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(tabBox.y + 1)
  }
})

test('[web-content-structure/R6-S5] A lesson title may repeat, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: en.courses.add }).click()
  const courseDialog = page.getByRole('dialog')
  await courseDialog.getByLabel(en.courses.create.titleLabel).fill('English B1')
  await courseDialog
    .getByLabel(en.courses.create.language)
    .selectOption({ label: 'English' })
  await courseDialog
    .getByRole('button', { name: en.courses.create.submit })
    .click()
  await page.getByRole('link', { name: 'English B1' }).click()
  await expect(page.getByText(en.lessons.empty)).toBeVisible()

  for (let count = 1; count <= 2; count++) {
    await page.getByRole('button', { name: en.lessons.add }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(en.lessons.create.titleLabel).fill('Greetings')
    await dialog.getByRole('button', { name: en.lessons.create.submit }).click()
    await expect(dialog).toHaveCount(0)
    await expect(
      page.getByRole('table', { name: en.lessons.tableLabel }).getByRole('row'),
    ).toHaveCount(count + 1)
  }
  const cells = page
    .getByRole('table', { name: en.lessons.tableLabel })
    .getByRole('row')
    .locator('[role="cell"]:first-child')
  await expect(cells).toHaveText(['1Greetings', '2Greetings'])
  await expect(page.locator('body')).not.toContainText(/taken/i)
})
