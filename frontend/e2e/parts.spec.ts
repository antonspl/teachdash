import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import { createTeacherAndLoginInUi } from './accounts'

// The lesson page against mocked answers: its layout, tree and focus rules are browser
// behaviour. The flows against the real backend come with the part actions.

const lessons = [
  { id: 'l1', title: 'Greetings', position: 1 },
  { id: 'l2', title: 'At the market', position: 2 },
  { id: 'l3', title: 'Past simple', position: 3 },
]

const parts = Array.from({ length: 15 }, (_, index) => ({
  id: `p${index + 1}`,
  title: index === 12 ? 'Quiz' : `Part number ${index + 1}`,
  position: index + 1,
}))

async function mockLessonPage(page: Page) {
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
    route.fulfill({ json: lessons }),
  )
  await page.route('**/api/teacher/courses/c1/lessons/l1/parts', (route) =>
    route.fulfill({ json: parts }),
  )
  await page.route('**/api/teacher/courses/c1/lessons/l2/parts', (route) =>
    route.fulfill({
      json: [
        { id: 'p91', title: 'Prices', position: 1 },
        { id: 'p92', title: 'Bargaining', position: 2 },
      ],
    }),
  )
}

async function inViewport(page: Page, name: string) {
  const box = await page.getByRole('heading', { level: 2, name }).boundingBox()
  const size = page.viewportSize()!
  return box !== null && box.y >= 0 && box.y + box.height <= size.height
}

function treeLink(page: Page, name: string) {
  return page
    .getByRole('navigation', { name: en.tree.label })
    .getByRole('link', {
      name,
    })
}

test('[web-content-structure/R9-S1] A lesson title on the course page opens the lesson page', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLessonPage(page)
  await page.goto('/teacher/courses/c1')

  await page.getByRole('link', { name: 'Greetings' }).click()

  await expect(page).toHaveURL(/\/teacher\/courses\/c1\/lessons\/l1$/)
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Greetings')
  await expect(title).toBeFocused()
  await expect(
    page.getByRole('navigation').getByRole('link', { name: en.rail.courses }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('button', { name: /^Back/ })).toHaveCount(0)
})

test('[web-content-structure/R9-S10] "Hide" shows at 80rem and wider, the drawer button below it', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLessonPage(page)

  // at 1280 px the tree is in place and "Hide" collapses it
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/teacher/courses/c1/lessons/l1')
  await expect(page.getByRole('button', { name: en.tree.hide })).toBeVisible()
  await expect(page.getByRole('button', { name: en.tree.show })).toHaveCount(0)
  await page.getByRole('button', { name: en.tree.hide }).click()
  const show = page.getByRole('button', { name: en.tree.show })
  await expect(
    page.getByRole('navigation', { name: en.tree.label }),
  ).toHaveCount(0)
  await expect(show).toBeFocused()
  await show.click()
  await expect(treeLink(page, 'Greetings')).toBeFocused()

  // at 1279 px the tree is a drawer: no "Hide", a "Show lessons" button
  await page.setViewportSize({ width: 1279, height: 800 })
  await expect(page.getByRole('button', { name: en.tree.hide })).toHaveCount(0)
  await expect(page.getByRole('button', { name: en.tree.show })).toBeVisible()
})

test('[web-content-structure/R9-S11] Between 64rem and 80rem the tree is a drawer', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLessonPage(page)
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.goto('/teacher/courses/c1/lessons/l1')
  const show = page.getByRole('button', { name: en.tree.show })
  const drawer = page.getByRole('dialog', { name: en.tree.label })

  // opening: a modal dialog of the tree's width, focus on the current lesson's link
  await show.click()
  await expect(drawer).toBeVisible()
  await expect(drawer.getByRole('link', { name: 'Greetings' })).toBeFocused()
  const width = (await drawer.boundingBox())!.width
  expect(width).toBeGreaterThan(200)
  expect(width).toBeLessThan(300)
  // the page behind is inert: Tab stays inside the drawer
  for (let step = 0; step < 8; step++) {
    await page.keyboard.press('Tab')
    expect(
      await page.evaluate(
        () => document.activeElement?.closest('dialog') !== null,
      ),
    ).toBe(true)
  }

  // Escape, the close button and the backdrop each close it and return focus
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(show).toBeFocused()
  await show.click()
  await drawer.getByRole('button', { name: en.tree.close }).click()
  await expect(drawer).toHaveCount(0)
  await expect(show).toBeFocused()
  await show.click()
  await page.mouse.click(900, 400)
  await expect(drawer).toHaveCount(0)
  await expect(show).toBeFocused()

  // picking a part closes it, scrolls its head into view and leaves focus on "Show lessons"
  expect(await inViewport(page, 'Quiz')).toBe(false)
  await show.click()
  await drawer.getByRole('link', { name: 'Quiz' }).click()
  await expect(drawer).toHaveCount(0)
  await expect(show).toBeFocused()
  await expect.poll(() => inViewport(page, 'Quiz')).toBe(true)

  // picking another lesson opens its page, drawer closed, h1 focused
  await show.click()
  await drawer.getByRole('link', { name: 'At the market' }).click()
  await expect(page).toHaveURL(/\/lessons\/l2$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(drawer).toHaveCount(0)
})

test('[web-content-structure/R9-S12] Picking a part scrolls the outline to it and focuses its head', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLessonPage(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/teacher/courses/c1/lessons/l1')
  await expect(
    page.getByRole('list', { name: en.parts.listLabel }),
  ).toBeVisible()
  expect(await inViewport(page, 'Quiz')).toBe(false)

  await treeLink(page, 'Quiz').click()

  await expect(
    page.getByRole('heading', { level: 2, name: 'Quiz' }),
  ).toBeFocused()
  expect(await inViewport(page, 'Quiz')).toBe(true)

  // a part of another lesson opens that page and picks the part once its parts loaded
  await page.getByRole('button', { name: 'Show parts: At the market' }).click()
  await treeLink(page, 'Bargaining').click()
  await expect(page).toHaveURL(/\/lessons\/l2$/)
  await expect(
    page.getByRole('heading', { level: 2, name: 'Bargaining' }),
  ).toBeFocused()
  expect(await page.evaluate(() => history.state?.usr?.partId)).toBeUndefined()
})

test('[web-content-structure/R9-S13] On phones there is no tree and the back button leads to the course', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLessonPage(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/teacher/courses/c1/lessons/l1')

  const back = page.getByRole('button', {
    name: `${en.titleBar.back}: English B1`,
  })
  await expect(back).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Greetings')
  await expect(
    page.getByRole('navigation', { name: en.tree.label }),
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: en.tree.show })).toHaveCount(0)
  await expect(page.getByRole('button', { name: en.tree.hide })).toHaveCount(0)
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0)

  await back.click()
  await expect(page).toHaveURL(/\/teacher\/courses\/c1$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})
