import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, tabKey } from './accounts'

const longTitle = 'Я'.repeat(200)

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
  // The header reserves the action's row: the text that replaces "Loading" starts at the same y.
  let answer: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    answer = resolve
  })
  const heldLessons = '**/api/teacher/courses/c1/lessons'
  await page.route(heldLessons, async (route) => {
    await gate
    await route.fulfill({ json: [] })
  })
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
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/teacher/courses/c1')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    en.lessons.pageTitleFallback,
  )
  await expect(page.getByText(en.ui.loading)).toBeVisible()
  const loadingBox = (await page.getByText(en.ui.loading).boundingBox())!
  answer()
  await expect(page.getByText(en.lessons.empty)).toBeVisible()
  const emptyBox = (await page.getByText(en.lessons.empty).boundingBox())!
  expect(emptyBox.y).toBe(loadingBox.y)
  await page.unroute(heldLessons)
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

async function mockCourse(page: Page, titles: string[]) {
  await page.route('**/api/teacher/courses/c1/students', (route) =>
    route.fulfill({ json: [] }),
  )
  // The delete dialog's affected-student count: no student, so the dialog looks as before.
  await page.route('**/delete-impact', (route) =>
    route.fulfill({ json: { affectedStudents: 0 } }),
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
  await page.route('**/api/teacher/courses/c1/lessons', (route) => {
    if (route.request().method() === 'GET') {
      return route.fulfill({
        json: titles.map((title, index) => ({
          id: `l${index + 1}`,
          title,
          position: index + 1,
        })),
      })
    }
    return route.fallback()
  })
}

function problemBody(status: number, code: string, errors?: unknown[]) {
  return {
    status,
    contentType: 'application/problem+json',
    body: JSON.stringify({ status, code, errors }),
  }
}

// The dialog stays inside the viewport and its buttons are stacked, the first above the second.
async function expectDialogFits(page: Page, where: string) {
  const dialog = page.getByRole('dialog')
  const viewport = page.viewportSize()!
  const box = (await dialog.boundingBox())!
  expect(box.x, `${where}: left`).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width, `${where}: right`).toBeLessThanOrEqual(
    viewport.width,
  )
  expect(box.y + box.height, `${where}: bottom`).toBeLessThanOrEqual(
    viewport.height,
  )
  expect(
    await horizontalOverflow(page),
    `${where}: page scroll`,
  ).toBeLessThanOrEqual(0)
  expect(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
    `${where}: dialog scroll width`,
  ).toBe(true)
}

async function expectStacked(page: Page, first: string, second: string) {
  const dialog = page.getByRole('dialog')
  const upper = (await dialog
    .getByRole('button', { name: first, exact: true })
    .boundingBox())!
  const lower = (await dialog
    .getByRole('button', { name: second, exact: true })
    .boundingBox())!
  expect(lower.y).toBeGreaterThanOrEqual(upper.y + upper.height - 1)
}

test('[web-content-structure/R8-S2] Dialogs and list fit a phone in both languages', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourse(page, [longTitle, 'Short'])
  let created = 0
  await page.route('**/api/teacher/courses/c1/lessons', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill(
          ++created === 1
            ? problemBody(400, 'VALIDATION_FAILED', [
                { field: 'title', code: 'REQUIRED' },
              ])
            : problemBody(409, 'LESSON_LIMIT_REACHED'),
        )
      : route.fallback(),
  )
  for (const code of ['en', 'ru'] as const) {
    const copy = code === 'ru' ? ru : en
    if (code === 'ru') await chooseLanguage(page, 'ru')
    created = 0
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/teacher/courses/c1')
    const table = page.getByRole('table', { name: copy.lessons.tableLabel })
    await expect(table).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)

    // the four row buttons wrap to a second line rather than overflow
    for (const button of await table.getByRole('button').all()) {
      const box = (await button.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(360)
    }

    await page.getByRole('button', { name: copy.lessons.add }).click()
    await expectDialogFits(page, `${code} create`)
    const dialog = page.getByRole('dialog')
    await dialog
      .getByRole('button', { name: copy.lessons.create.submit })
      .click()
    await expect(dialog.getByText(copy.fieldErrors.REQUIRED)).toBeVisible()
    await expectDialogFits(page, `${code} create with a field error`)
    await expectStacked(
      page,
      copy.lessons.create.cancel,
      copy.lessons.create.submit,
    )
    await dialog.getByLabel(copy.lessons.create.titleLabel).fill(longTitle)
    await dialog
      .getByRole('button', { name: copy.lessons.create.submit })
      .click()
    await expect(
      dialog.getByText(copy.errors.LESSON_LIMIT_REACHED),
    ).toBeVisible()
    await expectDialogFits(page, `${code} create with the limit banner`)
    await dialog
      .getByRole('button', { name: copy.lessons.create.cancel })
      .click()
    await expect(dialog).toHaveCount(0)

    await page
      .getByRole('button', {
        name: `${copy.lessons.rename.action}: ${longTitle}`,
      })
      .click()
    await expectDialogFits(page, `${code} rename`)
    await expectStacked(
      page,
      copy.lessons.create.cancel,
      copy.lessons.rename.submit,
    )
    await dialog
      .getByRole('button', { name: copy.lessons.create.cancel })
      .click()
    await expect(dialog).toHaveCount(0)

    await page
      .getByRole('button', {
        name: `${copy.lessons.delete.action}: ${longTitle}`,
      })
      .click()
    // the count answered (0: no line), so the dialog no longer changes its height
    await expect(dialog.getByRole('status')).toHaveText('')
    await expectDialogFits(page, `${code} delete`)
    await expectStacked(
      page,
      copy.lessons.delete.cancel,
      copy.lessons.delete.confirm,
    )
    // a long title is shown whole, not cut
    await expect(dialog.getByRole('heading').first()).toContainText(
      longTitle.slice(0, 20),
    )
    await dialog
      .getByRole('button', { name: copy.lessons.delete.cancel })
      .click()
    await expect(dialog).toHaveCount(0)
  }
})

async function focusedName(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return '(none)'
    return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
  })
}

test('[web-content-structure/R7-S1] A disabled Up or Down shows at the disabled opacity', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourse(page, ['Greetings', 'Short'])
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/teacher/courses/c1')
  const up = page.getByRole('button', { name: 'Up: Greetings' })
  await expect(up).toBeDisabled()
  const [token, opacity, enabled] = await Promise.all([
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue(
        '--opacity-disabled',
      ),
    ),
    up.evaluate((node) => getComputedStyle(node).opacity),
    page
      .getByRole('button', { name: 'Down: Greetings' })
      .evaluate((node) => getComputedStyle(node).opacity),
  ])
  expect(Number(opacity)).toBe(Number(token))
  expect(enabled).toBe('1')
})

test('[web-content-structure/R8-S3] Keyboard order, Escape and focus return', async ({
  page,
  playwright,
  baseURL,
  browserName,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourse(page, ['Greetings', 'Short'])
  for (const wide of [true, false]) {
    await page.setViewportSize({ width: wide ? 1280 : 800, height: 900 })
    await page.goto('/teacher/courses/c1')
    await expect(
      page.getByRole('table', { name: en.lessons.tableLabel }),
    ).toBeVisible()
    // R5-S2: each title is a link to its lesson page (the page itself arrives with the builder).
    const link = page.getByRole('link', { name: 'Greetings' })
    await expect(link).toHaveAttribute('href', '/teacher/courses/c1/lessons/l1')
    await expect(page.getByRole('link', { name: 'Short' })).toHaveAttribute(
      'href',
      '/teacher/courses/c1/lessons/l2',
    )
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())

    const order: string[] = []
    for (let step = 0; step < 28; step++) {
      await page.keyboard.press(tabKey(browserName))
      order.push(await focusedName(page))
    }
    const trail = order.join(' | ')
    const at = (name: string) => order.indexOf(name)
    expect(at(en.frame.skipToMain), trail).toBe(0)
    const add = at(en.lessons.add)
    expect(add, trail).toBeGreaterThan(0)
    // The title link comes first in its row, then the row's buttons.
    const rows = [
      'Greetings',
      'Rename: Greetings',
      'Down: Greetings',
      'Delete: Greetings',
      'Short',
      'Rename: Short',
      'Up: Short',
      'Delete: Short',
    ]
    expect(order.slice(add + 1, add + 1 + rows.length), trail).toEqual(rows)
    const railItem = order.findIndex((entry) => entry.includes(en.rail.courses))
    if (wide) {
      expect(railItem, trail).toBeGreaterThan(0)
      expect(railItem, trail).toBeLessThan(add)
    } else {
      // the title bar's back button comes first, the tab bar's items after the rows
      expect(railItem, trail).toBeLessThan(add)
      const tabBarItem = order.findIndex(
        (entry, index) =>
          index > add + rows.length && entry.includes(en.rail.courses),
      )
      expect(tabBarItem, trail).toBeGreaterThan(add + rows.length)
    }

    for (const opener of [
      page.getByRole('button', { name: en.lessons.add }),
      page.getByRole('button', { name: 'Rename: Short' }),
      page.getByRole('button', { name: 'Delete: Short' }),
    ]) {
      await opener.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      for (let step = 0; step < 12; step++) {
        await page.keyboard.press(tabKey(browserName))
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

test('[web-content-structure/R8-S4] The page works at 200% zoom', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourse(page, [longTitle, 'Short'])
  // 200% zoom of a 1280 px window leaves 640 CSS px; a 1280 px high one leaves 400
  await page.setViewportSize({ width: 640, height: 400 })
  await page.goto('/teacher/courses/c1')
  const table = page.getByRole('table', { name: en.lessons.tableLabel })
  await expect(table).toBeVisible()
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
  for (const button of await table.getByRole('button').all()) {
    const box = (await button.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(640)
  }
  for (const opener of [
    page.getByRole('button', { name: en.lessons.add }),
    page.getByRole('button', { name: `Rename: ${longTitle}` }),
    page.getByRole('button', { name: `Delete: ${longTitle}` }),
  ]) {
    await opener.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    const box = (await dialog.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(640)
    expect(box.y + box.height).toBeLessThanOrEqual(400)
    // a dialog taller than the screen scrolls inside itself, so its last button can be reached
    const last = dialog.getByRole('button').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  }
})

// The delete dialog's count line (R13): a count answered by `answer`, or held until released.
async function routeCount(page: Page) {
  let answer: 'count' | 'failed' | 'held' = 'count'
  let release: () => void = () => undefined
  await page.route(
    '**/api/teacher/courses/c1/lessons/*/delete-impact',
    async (route) => {
      if (answer === 'held') {
        await new Promise<void>((resolve) => {
          release = resolve
        })
      }
      await route
        .fulfill(
          answer === 'failed'
            ? problemBody(500, 'INTERNAL_ERROR')
            : { json: { affectedStudents: 3 } },
        )
        .catch(() => undefined)
    },
  )
  return {
    set: (next: 'count' | 'failed' | 'held') => {
      answer = next
    },
    release: () => release(),
  }
}

test('[web-content-structure/R13-S8] The lesson count line fits a phone in both languages', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCourse(page, [longTitle, 'Short'])
  const count = await routeCount(page)
  for (const code of ['ru', 'en'] as const) {
    const copy = code === 'ru' ? ru : en
    if (code === 'ru') await chooseLanguage(page, 'ru')
    else await chooseLanguage(page, 'en')
    for (const run of ['count', 'failed'] as const) {
      const where = `${code} ${run}`
      count.set(run)
      await page.setViewportSize({ width: 360, height: 800 })
      await page.goto('/teacher/courses/c1')
      await page
        .getByRole('button', {
          name: `${copy.lessons.delete.action}: ${longTitle}`,
        })
        .click()
      const dialog = page.getByRole('dialog')
      const line = dialog.getByRole('status')
      await expect(line, where).toHaveText(
        run === 'count'
          ? copy.lessons.delete.impact_other.replace('{{count, number}}', '3')
          : copy.deleteImpact.failed,
      )
      await expectDialogFits(page, where)
      await expectStacked(
        page,
        copy.lessons.delete.cancel,
        copy.lessons.delete.confirm,
      )
      // the line wraps and is never cut
      const text = await line.locator('p').evaluate((node) => {
        const style = getComputedStyle(node)
        return {
          clipped: node.scrollWidth > node.clientWidth + 1,
          nowrap: style.whiteSpace === 'nowrap',
          ellipsis: style.textOverflow === 'ellipsis',
          lines: Math.round(
            node.getBoundingClientRect().height / parseFloat(style.lineHeight),
          ),
        }
      })
      expect(text.clipped, where).toBe(false)
      expect(text.nowrap, where).toBe(false)
      expect(text.ellipsis, where).toBe(false)
      if (run === 'count') expect(text.lines, where).toBeGreaterThan(1)

      // shorter than the dialog: it scrolls inside itself and its last button can be reached
      await page.setViewportSize({ width: 360, height: 400 })
      const box = (await dialog.boundingBox())!
      expect(box.y + box.height, `${where}: bottom at 400`).toBeLessThanOrEqual(
        400,
      )
      const last = dialog.getByRole('button').last()
      await last.scrollIntoViewIfNeeded()
      await expect(last, where).toBeInViewport()
      expect(await horizontalOverflow(page), where).toBeLessThanOrEqual(0)
      await dialog
        .getByRole('button', { name: copy.lessons.delete.cancel })
        .click()
      await expect(dialog).toHaveCount(0)
    }
  }
})

test('[web-content-structure/R13-S9] Keyboard and focus in the lesson delete dialog do not change with the count', async ({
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
  await mockCourse(page, ['Greetings', 'Short'])
  const count = await routeCount(page)
  let deletes = 0
  page.on('request', (request) => {
    if (request.method() === 'DELETE') deletes += 1
  })
  for (const run of ['held', 'answered'] as const) {
    count.set('held')
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/teacher/courses/c1')
    const opener = page.getByRole('button', { name: 'Delete: Short' })
    await opener.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog')
    const keep = dialog.getByRole('button', { name: en.lessons.delete.cancel })
    const line = dialog.getByRole('status')
    await expect(keep, run).toBeFocused()
    await expect(line).toHaveText(en.deleteImpact.loading)
    if (run === 'answered') {
      count.release()
      await expect(line).toHaveText(
        en.lessons.delete.impact_other.replace('{{count, number}}', '3'),
      )
      await expect(keep, run).toBeFocused()
    }

    // Tab: from "Keep lesson" to "Delete lesson", then round the dialog; the line takes no
    // focus and Tab never reaches the page behind
    const seen: string[] = []
    for (let step = 0; step < 8; step++) {
      await page.keyboard.press(tabKey(browserName))
      seen.push(
        await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null
          if (el === document.body) return 'BODY'
          if (el?.closest('dialog') === null) return 'OUTSIDE'
          if (el?.closest('[role="status"]')) return 'LINE'
          return el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? ''
        }),
      )
    }
    expect(seen[0], run).toBe(en.lessons.delete.confirm)
    expect(seen, run).not.toContain('OUTSIDE')
    expect(seen, run).not.toContain('LINE')

    // Escape closes the idle dialog, also while the count loads
    await keep.focus()
    if (run === 'held') {
      await expect(line).toHaveText(en.deleteImpact.loading)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(opener, run).toBeFocused()
    count.release()
  }
  expect(deletes).toBe(0)
})
