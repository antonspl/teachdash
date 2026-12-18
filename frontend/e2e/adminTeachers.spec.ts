import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  chooseLanguage,
  createTeacher,
  createTeacherAndLoginInUi,
  loginAsAdminInUi,
} from './accounts'
import { settle, stableBox } from './layout'

function boxOf(locator: Locator) {
  return stableBox(locator)
}

async function labelGeometry(label: Locator) {
  await settle(label.page())
  return label.evaluate((node) => {
    const badge = node.parentElement!
    const track = badge.closest('td')!.getBoundingClientRect()
    const bounds = badge.getBoundingClientRect()
    const icon = badge.querySelector('svg')!.getBoundingClientRect()
    const style = getComputedStyle(badge)
    const available =
      track.width -
      icon.width -
      parseFloat(style.columnGap) -
      parseFloat(style.paddingInlineStart) -
      parseFloat(style.paddingInlineEnd)
    const unwrapped = node.cloneNode(true) as HTMLElement
    unwrapped.style.position = 'absolute'
    unwrapped.style.visibility = 'hidden'
    unwrapped.style.whiteSpace = 'nowrap'
    unwrapped.style.inlineSize = 'max-content'
    badge.append(unwrapped)
    const textWidth = unwrapped.getBoundingClientRect().width
    unwrapped.remove()
    const range = document.createRange()
    const text = node.firstChild!
    const words = [...(text.textContent ?? '').matchAll(/\S+/g)].map((word) => {
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word[0].length)
      return [...range.getClientRects()]
    })
    const pieces = words.flat()
    const within = (inner: DOMRect, outer: DOMRect) =>
      inner.left >= outer.left - 0.5 &&
      inner.top >= outer.top - 0.5 &&
      inner.right <= outer.right + 0.5 &&
      inner.bottom <= outer.bottom + 0.5
    return {
      available,
      textWidth,
      lines: new Set(pieces.map((piece) => Math.round(piece.top))).size,
      wholeWords: words.every((word) => word.length === 1),
      badgeFits: within(bounds, track),
      iconFits: within(icon, bounds),
      labelFits: pieces.every(
        (piece) => within(piece, bounds) && piece.left >= icon.right - 0.5,
      ),
    }
  })
}

async function baselineOf(locator: Locator) {
  await settle(locator.page())
  return locator.evaluate((node) => {
    const probe = document.createElement('span')
    probe.style.display = 'inline-block'
    node.prepend(probe)
    const baseline = probe.getBoundingClientRect().bottom
    probe.remove()
    return baseline
  })
}

test('[web-admin-teachers/R1-S4] The page fits a phone screen', async ({
  page,
}) => {
  // given a teacher with a long email, created in the UI so a link is shown
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const email = `e2e-long-${unique}-${'x'.repeat(30)}@a-rather-long-domain-name.example.com`
  const name = 'Мария Александровна Иванова-Ковалёва-Смирнова'
  await page.setViewportSize({ width: 360, height: 800 })
  await loginAsAdminInUi(page)
  await chooseLanguage(page, 'ru')
  await page.getByRole('button', { name: ru.adminTeachers.add }).click()
  await page.getByLabel(ru.adminTeachers.create.name).fill(name)
  await page.getByLabel(ru.adminTeachers.create.email).fill(email)
  await page
    .getByLabel(ru.adminTeachers.create.nativeLanguage)
    .selectOption('de')

  // when the link is shown
  await page
    .getByRole('button', { name: ru.adminTeachers.create.submit })
    .click()
  const row = page.locator('tbody').getByRole('row').filter({ hasText: email })
  const follow = row.locator('xpath=following-sibling::tr[1]')
  await expect(
    follow.getByLabel(ru.issuedLink.label.replace('{{name}}', name)),
  ).toBeVisible()

  // then nothing scrolls sideways and the row's buttons are visible
  await settle(page)
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }))
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport)
  const buttons = row.getByRole('button')
  expect(await buttons.count()).toBeGreaterThan(0)
  for (const button of await buttons.all()) {
    await expect(button).toBeVisible()
    const box = await stableBox(button)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(widths.viewport)
  }

  // Each badge keeps its own icon and fits within the viewport.
  for (const text of [
    ru.adminTeachers.status.WAITING,
    ru.adminTeachers.justAdded,
  ]) {
    const badge = row.getByText(text, { exact: true }).locator('..')
    await expect(badge).toBeVisible()
    await expect(badge.locator('svg')).toBeVisible()
    const box = await boxOf(badge)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(widths.viewport)
  }

  // and the "Add teacher" dialog fits too
  await page.getByRole('button', { name: ru.adminTeachers.add }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await settle(page)
  const after = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }))
  expect(after.scroll).toBeLessThanOrEqual(after.viewport)
  const controls = dialog.locator('input, select, button')
  expect(await controls.count()).toBeGreaterThan(3)
  for (const control of await controls.all()) {
    await expect(control).toBeVisible()
    const box = await stableBox(control)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(after.viewport)
  }
})

test('[web-admin-teachers/R1-S9] Long Russian badges fit the narrow admin table', async ({
  page,
  request,
  playwright,
  baseURL,
  isMobile,
  browserName,
}) => {
  // given three real account states, including a teacher created from the narrow page
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const activeName = `Активная ${suffix}`
  const inactive = await createTeacher(request, `Неактивная ${suffix}`)
  const active = await createTeacherAndLoginInUi(
    page,
    playwright,
    baseURL,
    activeName,
  )
  await page.context().clearCookies()
  await page.setViewportSize({ width: 360, height: 800 })
  await loginAsAdminInUi(page)
  // all three teachers carry the suffix in their name or email: one search finds them
  await page.goto(`/admin?q=${encodeURIComponent(suffix)}`)
  await chooseLanguage(page, 'ru')

  const table = page.getByRole('table')
  await expect(table).toHaveAccessibleName(ru.rail.teachers)
  const teacherRow = (email: string) =>
    table.locator('tbody').getByRole('row').filter({ hasText: email })
  const inactiveRow = teacherRow(inactive.email)
  await inactiveRow
    .getByRole('button', { name: ru.adminTeachers.actions.deactivate })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: ru.adminTeachers.deactivate.confirm })
    .click()
  await expect(
    inactiveRow.getByText(ru.adminTeachers.status.DEACTIVATED),
  ).toBeVisible()

  const name = 'Мария Александровна Иванова-Ковалёва-Смирнова'
  const email = `e2e-compact-${suffix}-${'x'.repeat(30)}@example.com`
  const timeZone = 'America/Argentina/Rio_Gallegos'
  await page.getByRole('button', { name: ru.adminTeachers.add }).click()
  const dialog = page.getByRole('dialog')
  const fields = ru.adminTeachers.create
  await dialog.getByLabel(fields.name).fill(name)
  await dialog.getByLabel(fields.email).fill(email)
  await dialog.getByLabel(fields.timeZone).selectOption(timeZone)
  await dialog.getByLabel(fields.nativeLanguage).selectOption('de')
  await dialog.getByRole('button', { name: fields.submit }).click()

  // when the reloaded list includes the new waiting teacher
  const pinned = teacherRow(email)
  const justAdded = pinned.getByText(ru.adminTeachers.justAdded, {
    exact: true,
  })
  const waiting = pinned.getByText(ru.adminTeachers.status.WAITING, {
    exact: true,
  })
  await expect(justAdded).toBeVisible()
  await expect(waiting).toBeVisible()
  const isLinuxDesktop = process.platform === 'linux' && !isMobile
  for (const label of [justAdded, waiting]) {
    const badge = label.locator('..')
    await expect(badge.locator('svg')).toBeVisible()
    await expect(badge.locator('svg')).toHaveAttribute('aria-hidden', 'true')
    const geometry = await labelGeometry(label)
    expect(geometry).toMatchObject({
      badgeFits: true,
      iconFits: true,
      labelFits: true,
      wholeWords: true,
    })
    // The Linux desktop scenario requires the translated Just added label to wrap.
    if (isLinuxDesktop && label === justAdded) {
      expect(geometry.textWidth).toBeGreaterThan(geometry.available)
      expect(geometry.lines).toBeGreaterThan(1)
    } else if (geometry.textWidth > geometry.available) {
      // Other native fonts can fit the same label on a single line.
      expect(geometry.lines).toBeGreaterThan(1)
    }
  }

  const actions = ru.adminTeachers.actions
  const rows = [
    {
      row: pinned,
      email,
      status: ru.adminTeachers.status.WAITING,
      actions: [actions.inviteLink, actions.deactivate],
    },
    {
      row: teacherRow(active.email),
      email: active.email,
      status: ru.adminTeachers.status.ACTIVE,
      actions: [actions.resetLink, actions.deactivate],
    },
    {
      row: inactiveRow,
      email: inactive.email,
      status: ru.adminTeachers.status.DEACTIVATED,
      actions: [actions.reactivate],
    },
  ]
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await settle(page)
    const statusLeft = (await boxOf(waiting.locator('..'))).x
    for (const teacher of rows) {
      const cells = teacher.row.getByRole('cell')
      const status = await boxOf(
        teacher.row.getByText(teacher.status, { exact: true }).locator('..'),
      )
      expect(Math.abs(status.x - statusLeft)).toBeLessThanOrEqual(0.5)
      const mail = await boxOf(
        teacher.row.getByText(teacher.email, { exact: true }),
      )
      const zone = await boxOf(cells.nth(2))
      expect(Math.abs(mail.y - zone.y)).toBeLessThanOrEqual(0.5)
      const actionCell = cells.last()
      await expect(actionCell.getByRole('button')).toHaveCount(
        teacher.actions.length,
      )
      for (const name of teacher.actions) {
        const button = actionCell.getByRole('button', { name, exact: true })
        await expect(button).toBeVisible()
        await expect(button).toBeEnabled()
        const bounds = await boxOf(button)
        expect(bounds.y).toBeGreaterThanOrEqual(zone.y + zone.height - 0.5)
        expect(bounds.x).toBeGreaterThanOrEqual(0)
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 0.5)
        await expect(button.locator('svg')).toBeVisible()
      }
    }
    for (const element of [table, page.locator('html')]) {
      await expect(element).toHaveJSProperty(
        'scrollWidth',
        await element.evaluate((node) => node.clientWidth),
      )
    }
  }

  const buttons = pinned.getByRole('button')
  await buttons.first().focus()
  // macOS WebKit uses Option+Tab to visit all controls and links.
  const isMacWebKit = browserName === 'webkit' && process.platform === 'darwin'
  await page.keyboard.press(isMacWebKit ? 'Alt+Tab' : 'Tab')
  await expect(buttons.last()).toBeFocused()

  await chooseLanguage(page, 'en')
  await page.setViewportSize({ width: 360, height: 800 })
  await settle(page)
  const html = page.locator('html')
  await expect(html).toHaveJSProperty(
    'scrollWidth',
    await html.evaluate((node) => node.clientWidth),
  )

  if (!isMobile) {
    await page.setViewportSize({ width: 1024, height: 800 })
    await settle(page)
    const primary = await boxOf(pinned.getByRole('cell').first())
    const firstAction = await boxOf(buttons.first())
    const lastAction = await boxOf(buttons.last())
    expect(firstAction.y).toBeLessThan(primary.y + primary.height)
    expect(Math.abs(firstAction.y - lastAction.y)).toBeLessThanOrEqual(0.5)

    await page.setViewportSize({ width: 360, height: 800 })
    await settle(page)
    await chooseLanguage(page, 'ru')
    for (const width of [1232, 1233]) {
      await page.setViewportSize({ width, height: 800 })
      await settle(page)
      const primary = await boxOf(pinned.getByRole('cell').first())
      const firstAction = await boxOf(buttons.first())
      if (width === 1232) {
        expect(firstAction.y).toBeGreaterThanOrEqual(
          primary.y + primary.height - 1,
        )
      } else {
        expect(firstAction.y).toBeLessThan(primary.y + primary.height)
      }
      for (const label of [justAdded, waiting]) {
        await expect(label.locator('..')).toHaveCSS('white-space', 'nowrap')
        await expect
          .poll(async () => (await labelGeometry(label)).lines)
          .toBe(1)
      }
      const nameBaseline = await baselineOf(
        pinned.getByText(name, { exact: true }),
      )
      const wideStatusBaseline = await baselineOf(waiting)
      expect(Math.abs(wideStatusBaseline - nameBaseline)).toBeLessThanOrEqual(1)
    }
  }
})

test('[web-admin-teachers/R2-S1] Admin creates a teacher', async ({ page }) => {
  // given a logged-in admin on /admin
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const name = `Created Teacher ${unique}`
  const email = `e2e-create-${unique}@example.com`
  await loginAsAdminInUi(page)

  // when the admin enters a name, a new email and a time zone, and submits
  await page.getByRole('button', { name: en.adminTeachers.add }).click()
  const nameField = page.getByLabel(en.adminTeachers.create.name, {
    exact: true,
  })
  const emailField = page.getByLabel(en.adminTeachers.create.email, {
    exact: true,
  })
  await nameField.fill(name)
  await emailField.fill(email)
  await page
    .getByLabel(en.adminTeachers.create.timeZone)
    .selectOption('Europe/Berlin')
  await page
    .getByLabel(en.adminTeachers.create.nativeLanguage)
    .selectOption('de')
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/admin/teachers') &&
      response.request().method() === 'POST',
  )
  await page
    .getByRole('button', { name: en.adminTeachers.create.submit })
    .click()

  // then the dialog closes and the set-password link is shown with the new teacher's name
  expect((await created).status()).toBe(201)
  await expect(page.getByRole('dialog')).toBeHidden()
  const row = page.locator('tbody').getByRole('row').first()
  const follow = row.locator('xpath=following-sibling::tr[1]')
  const link = follow.getByLabel(en.issuedLink.label.replace('{{name}}', name))
  await expect(link).toBeVisible()
  await expect(link).toHaveValue(
    /^https?:\/\/[^/]+(\/[^/#?]+)*\/set-password#token=.+/,
  )

  // and the following row contains one cell spanning all columns
  await expect(follow.getByRole('cell')).toHaveCount(1)
  await expect(follow.getByRole('cell')).toHaveAttribute('colspan', '4')
  await expect(follow.getByRole('cell')).toHaveAttribute('aria-colspan', '4')
  // and the first teacher row is the new teacher
  await expect(row).toContainText(email)
  await expect(row).toContainText(name)
  await expect(row).toContainText(en.adminTeachers.justAdded)
})

for (const [code, texts] of [
  ['en', en],
  ['ru', ru],
] as const) {
  test(`[web-admin-teachers/R6-S13] The search fits a phone screen (${code})`, async ({
    page,
  }) => {
    // given the admin page 360 pixels wide
    await page.setViewportSize({ width: 360, height: 800 })
    await loginAsAdminInUi(page)
    if (code === 'ru') {
      await chooseLanguage(page, 'ru')
    }

    // when the page is loaded
    const label = page.getByText(texts.adminTeachers.search.label, {
      exact: true,
    })
    const field = page.getByLabel(texts.adminTeachers.search.label)
    await expect(field).toBeVisible()
    await settle(page)

    // then the label sits above a full-width field
    const labelBox = await stableBox(label)
    const fieldBox = await stableBox(field)
    expect(labelBox.y + labelBox.height).toBeLessThanOrEqual(fieldBox.y + 1)
    // (the Russian label may wrap onto a second line; it never leaves the screen)
    expect(labelBox.x + labelBox.width).toBeLessThanOrEqual(360)
    expect(fieldBox.x).toBeGreaterThanOrEqual(0)
    expect(fieldBox.x + fieldBox.width).toBeLessThanOrEqual(360)
    expect(fieldBox.width).toBeGreaterThan(360 - 2 * 24 - 8)

    // and with a 200-character search with no result the text wraps and nothing scrolls
    await field.fill('я'.repeat(200))
    await field.press('Enter')
    const none = page.getByText(
      texts.adminTeachers.search.noMatch
        .replace('{{query}}', 'я'.repeat(200))
        .replace(/[“”«»]/g, (mark) => mark),
      { exact: true },
    )
    await expect(none).toBeVisible()
    await settle(page)
    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }))
    expect(widths.scroll).toBeLessThanOrEqual(widths.viewport)
    expect(
      (await stableBox(none)).x + (await stableBox(none)).width,
    ).toBeLessThanOrEqual(360)
  })
}

// ---- The pager (R6-S16 to R6-S18, R6-S24, web-client R36-S28) ----

// The backend has 45 teachers: the list answers by its page (20 rows a page).
async function stub45Teachers(page: Page) {
  await page.route('**/api/admin/teachers?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const from = Number(params.get('page')) * Number(params.get('size'))
    const items = Array.from({ length: 45 }, (_, index) => ({
      id: String(900 + index),
      name: `Pager Person ${String(index + 1).padStart(2, '0')}`,
      email: `pager${index + 1}@example.com`,
      role: 'TEACHER',
      timeZone: 'UTC',
      active: true,
      hasPassword: true,
    })).slice(from, from + 20)
    return route.fulfill({ json: { items, total: 45 } })
  })
}

for (const [code, texts] of [
  ['en', en],
  ['ru', ru],
] as const) {
  test(`[web-admin-teachers/R6-S24] The pager fits a phone screen (${code})`, async ({
    page,
  }) => {
    // given 45 teachers and the admin page 360 pixels wide
    await stub45Teachers(page)
    await page.setViewportSize({ width: 360, height: 800 })
    await loginAsAdminInUi(page)
    if (code === 'ru') {
      await chooseLanguage(page, 'ru')
    }

    // when the page is loaded
    const pagers = page.getByRole('navigation', {
      name: texts.adminTeachers.pager.label,
    })
    await expect(pagers).toHaveCount(2)
    await settle(page)

    // then each pager is a full-width row: Previous at the start, the text centred, Next at
    // the end, each button at least as tall as the control height
    const text = texts.adminTeachers.pager.page
      .replace('{{page}}', '1')
      .replace('{{pages}}', '3')
    for (const index of [0, 1]) {
      const pager = pagers.nth(index)
      const row = await stableBox(pager)
      const previous = await stableBox(
        pager.getByRole('button', { name: texts.adminTeachers.pager.previous }),
      )
      const next = await stableBox(
        pager.getByRole('button', { name: texts.adminTeachers.pager.next }),
      )
      const label = await stableBox(pager.getByText(text, { exact: true }))
      expect(row.width).toBeGreaterThan(360 - 2 * 24 - 8)
      expect(previous.x - row.x).toBeLessThanOrEqual(1)
      expect(row.x + row.width - (next.x + next.width)).toBeLessThanOrEqual(1)
      expect(
        Math.abs(label.x + label.width / 2 - (row.x + row.width / 2)),
      ).toBeLessThanOrEqual(2)
      expect(previous.height).toBeGreaterThanOrEqual(40)
      expect(next.height).toBeGreaterThanOrEqual(40)
    }
    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }))
    expect(widths.scroll).toBeLessThanOrEqual(widths.viewport)
  })
}

test('[web-admin-teachers/R6-S16] The pager keeps focus at the ends, and R6-S17 the bottom press scrolls to the list', async ({
  page,
}) => {
  // given 45 teachers and the admin on page 2 with the keyboard on Next
  await stub45Teachers(page)
  await page.setViewportSize({ width: 1280, height: 600 })
  await loginAsAdminInUi(page)
  await page.goto('/admin?page=2')
  const top = page.getByRole('navigation', {
    name: en.adminTeachers.pager.label,
  })
  const next = top.first().getByRole('button', {
    name: en.adminTeachers.pager.next,
  })
  const previous = top.first().getByRole('button', {
    name: en.adminTeachers.pager.previous,
  })
  await expect(page.getByText('Pager Person 21')).toBeVisible()
  await next.focus()

  // when Enter is pressed
  await page.keyboard.press('Enter')

  // then Next is disabled and focus is on Previous
  await expect(next).toBeDisabled()
  await expect(previous).toBeFocused()
  await expect(top.first()).toContainText('Page 3 of 3')

  // and the bottom pager's Previous scrolls the list top into view without moving focus
  await expect(page.getByText('Pager Person 41')).toBeVisible()
  const bottomPrevious = top.last().getByRole('button', {
    name: en.adminTeachers.pager.previous,
  })
  await bottomPrevious.scrollIntoViewIfNeeded()
  await bottomPrevious.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Pager Person 21')).toBeVisible()
  await expect(bottomPrevious).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(200)
})

test('[web-admin-teachers/R6-S17] The bottom Previous to the first page keeps the list top in view', async ({
  page,
}) => {
  // given 45 teachers, the admin on page 2 with the keyboard on the bottom Previous
  await stub45Teachers(page)
  await page.setViewportSize({ width: 1280, height: 600 })
  await loginAsAdminInUi(page)
  await page.goto('/admin?page=2')
  const bars = page.getByRole('navigation', {
    name: en.adminTeachers.pager.label,
  })
  const bottomPrevious = bars.last().getByRole('button', {
    name: en.adminTeachers.pager.previous,
  })
  const bottomNext = bars.last().getByRole('button', {
    name: en.adminTeachers.pager.next,
  })
  await expect(page.getByText('Pager Person 21')).toBeVisible()
  await bottomPrevious.scrollIntoViewIfNeeded()
  await bottomPrevious.focus()

  // when Enter is pressed
  await page.keyboard.press('Enter')

  // then page 1 shows, Previous is disabled, focus is on the bottom Next and the list top (its first row) stays in view
  await expect(page.getByText('Pager Person 01')).toBeVisible()
  await expect(bottomPrevious).toBeDisabled()
  await expect(bottomNext).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(200)
  await expect(page.getByText('Pager Person 01')).toBeInViewport()
})

test('[web-admin-teachers/R6-S18] A pager press keeps focus off the heading and [web-client/R36-S28] the rail link focuses it', async ({
  page,
}) => {
  // given 45 teachers and the admin on page 1 with Next focused
  await stub45Teachers(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await loginAsAdminInUi(page)
  const heading = page.getByRole('heading', { level: 1 })
  const next = page
    .getByRole('navigation', { name: en.adminTeachers.pager.label })
    .first()
    .getByRole('button', { name: en.adminTeachers.pager.next })
  await expect(page.getByText('Pager Person 01')).toBeVisible()
  await next.focus()

  // when Next is pressed, then Back
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\?page=2$/)
  await expect(page.getByText('Pager Person 21')).toBeVisible()

  // then the heading did not take focus and the button kept it
  await expect(heading).not.toBeFocused()
  await expect(next).toBeFocused()
  await page.goBack()
  await expect(page.getByText('Pager Person 01')).toBeVisible()
  await expect(heading).not.toBeFocused()

  // and the rail link to /admin from ?page=2 focuses the heading
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\?page=2$/)
  await page
    .getByRole('navigation', { name: en.rail.label })
    .getByRole('link', { name: en.rail.teachers })
    .click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(heading).toBeFocused()
})
