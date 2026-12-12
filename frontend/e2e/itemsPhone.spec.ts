import { expect, test, type Page } from '@playwright/test'
import { createTeacherAndLoginInUi } from './accounts'

// The item rows on a phone: two views, so the outline marks no row. The answers are mocked.
// A run starts at 360 CSS px on the phone projects.

const item = (id: string, text: string, position: number) => ({
  id,
  type: 'theory',
  title: null,
  payload: { text },
  position,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})

async function mockLesson(page: Page) {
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
    route.fulfill({ json: [{ id: 'l1', title: 'Greetings', position: 1 }] }),
  )
  await page.route('**/api/teacher/courses/c1/lessons/l1/parts', (route) =>
    route.fulfill({ json: [{ id: 'p1', title: 'Vocabulary', position: 1 }] }),
  )
  await page.route(
    '**/api/teacher/courses/c1/lessons/l1/parts/p1/items',
    (route) =>
      route.fulfill({
        json: [item('i1', 'Hello', 1), item('i2', 'Goodbye!', 2)],
      }),
  )
}

test('[web-content-items/R1-S14] Phones have no selected row', async ({
  page,
  playwright,
  baseURL,
}, testInfo) => {
  test.skip(testInfo.project.name === 'desktop-chromium')
  // given the lesson page at 360 CSS px with an item named in the address (the outline
  // of an item chosen and then left by the back button is task 5.1)
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLesson(page)
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/teacher/courses/c1/lessons/l1?item=i2')
  const rows = page
    .getByRole('list', { name: 'Items in “Vocabulary”' })
    .getByRole('button')
  await expect(rows).toHaveCount(2)

  // then no row has aria-current, the accent fill, the bar or an accent icon
  const surface = await page.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--color-surface)'
    document.body.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  })
  for (let index = 0; index < 2; index++) {
    const row = rows.nth(index)
    await expect(row).not.toHaveAttribute('aria-current', /.*/)
    await expect(row).toHaveCSS('background-color', surface)
    expect(
      await row.evaluate((el) => getComputedStyle(el, '::before').content),
    ).toBe('none')
  }
})
