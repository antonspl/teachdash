import { expect, test, type Locator, type Page } from '@playwright/test'
import { createTeacherAndLoginInUi } from './accounts'

// Playwright runs this test in Node. This is the only Node API it needs.
declare const process: { platform: string }

// The item rows of the lesson page (answers mocked: the look and the keyboard are browser
// behaviour). The hover, press and focus rows need 64rem and a pointer, so they run on the
// desktop project only.

const paragraph =
  'Йогурт и ёмкость: Съешьте ещё этих мягких французских булок и выпейте чаю'
const longWord = 'ы'.repeat(200)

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

async function mockLesson(page: Page, itemsOfP1: unknown[]) {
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
    route.fulfill({
      json: [
        { id: 'p1', title: 'Vocabulary', position: 1 },
        { id: 'p2', title: 'Dialogues', position: 2 },
      ],
    }),
  )
  await page.route(
    '**/api/teacher/courses/c1/lessons/l1/parts/p1/items',
    (route) => route.fulfill({ json: itemsOfP1 }),
  )
  await page.route(
    '**/api/teacher/courses/c1/lessons/l1/parts/p2/items',
    (route) => route.fulfill({ json: [] }),
  )
}

async function openLesson(page: Page, itemsOfP1: unknown[], query = '') {
  await mockLesson(page, itemsOfP1)
  await page.goto(`/teacher/courses/c1/lessons/l1${query}`)
  await expect(
    page.getByRole('list', { name: 'Items in “Vocabulary”' }),
  ).toBeVisible()
}

const rowsOf = (page: Page) =>
  page.getByRole('list', { name: 'Items in “Vocabulary”' }).getByRole('button')

// A colour token as the browser computes it (a hex token reads back as rgb()).
function tokenColour(page: Page, name: string) {
  return page.evaluate((token) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${token})`
    document.body.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  }, name)
}

function tabKey(browserName: string) {
  return browserName === 'webkit' && process.platform === 'darwin'
    ? 'Alt+Tab'
    : 'Tab'
}

async function tabTo(page: Page, key: string, control: Locator) {
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press(key)
    if (await control.evaluate((el) => el === document.activeElement)) break
  }
  await expect(control).toBeFocused()
}

test.beforeEach(async ({ page, playwright, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium')
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('[web-content-items/R1-S3] A long first line wraps over many lines and a long word stays in the row, at 360 and 1280', async ({
  page,
}) => {
  await openLesson(page, [
    item('i1', `\n\n${paragraph}\nSecond line`, 1),
    item('i2', longWord, 2),
  ])
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 })
    const rows = rowsOf(page)
    await expect(rows).toHaveCount(2)
    // the paragraph shows only its first non-blank line, the word whole
    await expect(rows.nth(0)).not.toContainText('Second line')
    await expect(rows.nth(1)).toContainText(longWord)
    // nothing is cut: the text fits its box, and the page has no horizontal scroll
    for (const index of [0, 1]) {
      const text = rows.nth(index).locator('span').nth(2)
      const cut = await text.evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(cut, `row ${index} at ${width}`).toBeLessThanOrEqual(0)
      expect(
        await text.evaluate((el) => getComputedStyle(el).textOverflow),
      ).toBe('clip')
    }
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0)
    // the long word wraps over several lines (a row far taller than one line)
    const box = (await rows.nth(1).boundingBox())!
    expect(box.height).toBeGreaterThan(80)
    // the icon and the type name sit on the first line of the text
    const type = (await rows.nth(0).locator('span').nth(1).boundingBox())!
    const text = (await rows.nth(0).locator('span').nth(2).boundingBox())!
    expect(Math.abs(type.y - text.y)).toBeLessThanOrEqual(2)
  }
})

test('[web-content-items/R1-S8] A row in its default state: surface fill, divider edge, equal gaps, aligned type names', async ({
  page,
}) => {
  await openLesson(page, [
    item('i1', 'A', 1),
    item('i2', 'B\nsecond', 2),
    item('i3', 'C', 3),
  ])
  const rows = rowsOf(page)
  const surface = await tokenColour(page, '--color-surface')
  for (let index = 0; index < 3; index++) {
    await expect(rows.nth(index)).toHaveCSS('background-color', surface)
    await expect(rows.nth(index)).toHaveCSS('border-top-width', '1px')
    await expect(rows.nth(index)).toHaveCSS(
      'border-top-color',
      await tokenColour(page, '--color-divider'),
    )
    await expect(rows.nth(index)).not.toHaveAttribute('aria-current', /.*/)
  }
  // the rows are the same distance apart (8px) and the type names share one column
  const boxes = await Promise.all(
    [0, 1, 2].map((i) => rows.nth(i).boundingBox()),
  )
  expect(boxes[1]!.y - (boxes[0]!.y + boxes[0]!.height)).toBeCloseTo(8, 0)
  expect(boxes[2]!.y - (boxes[1]!.y + boxes[1]!.height)).toBeCloseTo(8, 0)
  const names = await Promise.all(
    [0, 1, 2].map((i) => rows.nth(i).locator('span').nth(1).boundingBox()),
  )
  expect(new Set(names.map((box) => Math.round(box!.x))).size).toBe(1)
})

test('[web-content-items/R1-S9] A row under the pointer turns sunken, a selected row does not change', async ({
  page,
}) => {
  await openLesson(page, [item('i1', 'A', 1), item('i2', 'B', 2)], '?item=i2')
  const rows = rowsOf(page)
  await rows.nth(0).hover()
  await expect(rows.nth(0)).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-surface-sunken'),
  )
  // the selected row keeps its fill under the pointer
  await rows.nth(1).hover()
  await expect(rows.nth(1)).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-accent-subtle'),
  )
  await expect(rows.nth(0)).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-surface'),
  )
})

test('[web-content-items/R1-S10] A row being pressed shows the pressed fill and returns to hover on release', async ({
  page,
}) => {
  await openLesson(page, [item('i1', 'A', 1)])
  const row = rowsOf(page).first()
  await row.hover()
  await page.mouse.down()
  await expect(row).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-neutral-background'),
  )
  // a release on the row would choose it (R1-S15): it is released outside, then hovered again
  await page.mouse.move(0, 0)
  await page.mouse.up()
  await row.hover()
  await expect(row).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-surface-sunken'),
  )
})

test('[web-content-items/R1-S11] The selected row alone has the accent fill, the bar and the accent icon', async ({
  page,
}) => {
  await openLesson(page, [item('i1', 'A', 1), item('i2', 'B', 2)], '?item=i2')
  const rows = rowsOf(page)
  const selected = rows.nth(1)
  await expect(selected).toHaveAttribute('aria-current', 'true')
  await expect(rows.nth(0)).not.toHaveAttribute('aria-current', /.*/)
  await expect(selected).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-accent-subtle'),
  )
  const accent = await tokenColour(page, '--color-accent')
  const bar = await selected.evaluate((el) => {
    const style = getComputedStyle(el, '::before')
    return { width: style.width, colour: style.backgroundColor }
  })
  expect(bar).toEqual({ width: '3px', colour: accent })
  await expect(selected.locator('span').first()).toHaveCSS('color', accent)
  // the other row has none of these
  const other = await rows.nth(0).evaluate((el) => ({
    content: getComputedStyle(el, '::before').content,
    icon: getComputedStyle(el.querySelector('span')!).color,
  }))
  expect(other.content).toBe('none')
  expect(other.icon).not.toBe(accent)
})

test('[web-content-items/R1-S12] A focused row shows the outer ring and the rows are 8px apart', async ({
  page,
  browserName,
}) => {
  await openLesson(page, [item('i1', 'A', 1), item('i2', 'B', 2)])
  const rows = rowsOf(page)
  await tabTo(page, tabKey(browserName), rows.first())
  await expect(rows.first()).toHaveCSS('outline-style', 'solid')
  await expect(rows.first()).toHaveCSS('outline-width', '2px')
  await expect(rows.first()).toHaveCSS('outline-offset', '2px')
  await expect(rows.first()).toHaveCSS(
    'outline-color',
    await tokenColour(page, '--color-focus-ring'),
  )
  // the ring reaches 4px out, and the neighbour is 8px away: it clears it by 4px
  const first = (await rows.first().boundingBox())!
  const second = (await rows.nth(1).boundingBox())!
  expect(second.y - (first.y + first.height)).toBeCloseTo(8, 0)
})

test('[web-content-items/R1-S13] A focused selected row keeps the ring outside the bar and the fill', async ({
  page,
  browserName,
}) => {
  await openLesson(page, [item('i1', 'A', 1), item('i2', 'B', 2)], '?item=i2')
  const selected = rowsOf(page).nth(1)
  await tabTo(page, tabKey(browserName), selected)
  await expect(selected).toHaveCSS('outline-style', 'solid')
  await expect(selected).toHaveCSS('outline-offset', '2px')
  await expect(selected).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-accent-subtle'),
  )
  // the 3px bar is inside the row's own edge, the ring outside it
  const bar = await selected.evaluate((el) => {
    const style = getComputedStyle(el, '::before')
    return { width: style.width, left: style.left, position: style.position }
  })
  expect(bar).toEqual({ width: '3px', left: '0px', position: 'absolute' })
})

test('[web-content-items/R1-S35] A selected row pressed keeps its fill and a hovered focused row shows the ring', async ({
  page,
  browserName,
}) => {
  await openLesson(page, [item('i1', 'A', 1), item('i2', 'B', 2)], '?item=i2')
  const rows = rowsOf(page)
  // first run: the selected row held down keeps the fill and the bar
  await rows.nth(1).hover()
  await page.mouse.down()
  await expect(rows.nth(1)).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-accent-subtle'),
  )
  expect(
    await rows.nth(1).evaluate((el) => getComputedStyle(el, '::before').width),
  ).toBe('3px')
  await page.mouse.up()
  // second run: the second row focused by keyboard, the pointer over it
  await page.mouse.move(0, 0)
  await tabTo(page, tabKey(browserName), rows.nth(0))
  await rows.nth(0).hover()
  await expect(rows.nth(0)).toHaveCSS(
    'background-color',
    await tokenColour(page, '--color-surface-sunken'),
  )
  await expect(rows.nth(0)).toHaveCSS('outline-style', 'solid')
  await expect(rows.nth(0)).toHaveCSS('outline-width', '2px')
})

for (const how of ['click', 'Enter', 'Space'] as const) {
  test(`[web-content-items/R1-S15] Choosing a row with ${how} replaces the entry and focus stays on the row`, async ({
    page,
  }) => {
    await openLesson(page, [item('i1', 'A', 1), item('i2', 'B', 2)])
    const rows = rowsOf(page)
    const length = await page.evaluate(() => history.length)
    if (how === 'click') {
      await rows.nth(1).click()
    } else {
      await rows.nth(1).focus()
      await page.keyboard.press(how === 'Enter' ? 'Enter' : ' ')
    }
    // the address gets the id by replacing the entry, the row is selected and has focus
    await expect(page).toHaveURL(/\/lessons\/l1\?item=i2$/)
    expect(await page.evaluate(() => history.length)).toBe(length)
    await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true')
    await expect(rows.nth(1)).toBeFocused()
    if (how === 'click') {
      // programmatic focus after a pointer press shows no ring
      expect(
        await rows.nth(1).evaluate((el) => el.matches(':focus-visible')),
      ).toBe(false)
    }
  })
}

test('[web-content-items/R1-S17] An unknown id is dropped by replacing the entry and nothing is selected', async ({
  page,
}) => {
  await mockLesson(page, [item('i1', 'A', 1)])
  await page.goto('/teacher/courses/c1/lessons/l1')
  await expect(rowsOf(page)).toHaveCount(1)
  const length = await page.evaluate(() => history.length)
  await page.goto('/teacher/courses/c1/lessons/l1?item=nope')
  await expect(page).toHaveURL(/\/lessons\/l1$/)
  await expect(rowsOf(page)).toHaveCount(1)
  await expect(rowsOf(page).first()).not.toHaveAttribute('aria-current', 'true')
  // the goto added one entry and the drop replaced it
  expect(await page.evaluate(() => history.length)).toBe(length + 1)
})
