import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
} from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'
import { post } from './itemSetup'
import { settle } from './layout'

// The gap-fill item type (web-content-items R9-R11) against the real backend: the draft flow,
// the first Save, the layout numbers. A run is 1280 CSS px wide on desktop-chromium and 360 on
// the two phone projects; a test that is for one kind says so in its first line. The
// stubbed 400 of R10-S9 is the only mocked answer.

let phone = false
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) => {
  phone = testInfo.project.name !== 'desktop-chromium'
})

type Lang = 'en' | 'ru'

const copy = (lang: Lang) => (lang === 'ru' ? ru : en)

// A teacher, a course, a lesson "Greetings" and one part "Vocabulary" through the API, then the
// lesson page open at the width of the run.
async function setup(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  lang: Lang = 'en',
  width = phone ? 360 : 1280,
) {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  if (lang === 'ru') await chooseLanguage(page, 'ru')
  const course = await post(page, 'teacher/courses', {
    title: 'English B1',
    instructionLanguage: lang === 'ru' ? 'ru' : 'en',
    targetLanguage: lang === 'ru' ? null : 'en',
  })
  const lessons = `teacher/courses/${course.id}/lessons`
  const lesson = await post(page, lessons, { title: 'Greetings' })
  const part = await post(page, `${lessons}/${lesson.id}/parts`, {
    title: 'Vocabulary',
  })
  const itemsPath = `${lessons}/${lesson.id}/parts/${part.id}/items`
  const url = `/teacher/courses/${course.id}/lessons/${lesson.id}`
  await page.setViewportSize({ width, height: 800 })
  return {
    itemsPath,
    url,
    open: async (query = '') => {
      await page.goto(`${url}${query}`)
      // an editor view at 360 has no "Add item"; the item's own pane is the sign
      if (query) await expect(pane(page, lang)).toBeVisible()
      else {
        await expect(
          page.getByRole('button', { name: copy(lang).items.add }).first(),
        ).toBeVisible()
      }
    },
  }
}

const pane = (page: Page, lang: Lang = 'en') =>
  page.getByRole('region', { name: copy(lang).items.editor.label })
const outline = (page: Page, lang: Lang = 'en') =>
  page.getByRole('list', {
    name: copy(lang).items.listLabel.replace('{{title}}', 'Vocabulary'),
  })
const textArea = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.gapFill.label,
    exact: true,
  })
const saveButton = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.editor.save,
    exact: true,
  })
const backButton = (page: Page) =>
  page.getByRole('button', { name: 'Back: Greetings' })

// "Add item", then the entry "Gap fill" (or «Пропуски»).
async function pickGapFill(page: Page, lang: Lang = 'en') {
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  await page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.gapFill.full),
    })
    .click()
  await expect(page).toHaveURL(/\?item=new$/)
}

// Every request of the API sent from now on.
function recordRequests(page: Page) {
  const sent: Request[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/')) sent.push(request)
  })
  return sent
}

const writes = (sent: Request[]) =>
  sent.filter((request) => request.method() !== 'GET')

async function noSideScroll(page: Page) {
  await settle(page)
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0)
}

// Whether some point of `locator` that lies in the window is the topmost element there, so
// the element is not entirely hidden behind the footer, the tab bar or anything else.
function notHidden(locator: Locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.x + Math.min(r.width / 2, 8)
    const top = Math.max(r.top, 0)
    const bottom = Math.min(r.bottom, window.innerHeight)
    for (let y = top + 1; y < bottom; y += 4) {
      const hit = document.elementFromPoint(x, y)
      if (hit !== null && (hit === el || el.contains(hit))) return true
    }
    return false
  })
}

const gapSegments = [
  { type: 'text', text: 'I have a ' },
  { type: 'gap', answers: ['kitty', 'cat'] },
  { type: 'text', text: '.' },
]

test('[web-content-items/R9-S7] A pick of "Gap fill" opens the draft and the first Save creates the item', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates "Gap fill"
  await pickGapFill(page)

  // then the editor shows the empty text area and the muted line, and no request was sent
  await expect(textArea(page)).toHaveValue('')
  await expect(pane(page).getByText(en.items.draft.preview)).toBeVisible()
  await expect(pane(page).getByText(en.items.draft.notSaved)).toBeVisible()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])
  if (phone) {
    // at 360 no draft row is shown, the outline is not
    await expect(
      page.getByRole('list', { name: en.parts.listLabel }),
    ).toHaveCount(0)
    await expect(backButton(page)).toBeVisible()
  } else {
    // at 1280 the part holds one row with the note
    await expect(outline(page).getByRole('button')).toHaveCount(1)
    await expect(
      outline(page).getByRole('button', {
        name: 'Gaps, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }

  // when the markup is typed and "Save" is pressed once
  await textArea(page).fill('I have a [kitty/cat].')
  expect(writes(sent)).toEqual([])
  const [response] = await Promise.all([
    page.waitForResponse(
      (item) =>
        item.request().method() === 'POST' && item.url().endsWith('/items'),
    ),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title key
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].postDataJSON()).toEqual({
    type: 'gap-fill',
    payload: { segments: gapSegments },
  })
  expect(Object.keys(posts[0].postDataJSON())).not.toContain('title')

  // and the 201 gives the new id in the address, the note, the box and one input, and the
  // focus is on the heading
  expect(response.status()).toBe(201)
  const created = (await response.json()) as { id: string | number }
  await expect(page).toHaveURL(new RegExp(`\\?item=${created.id}$`))
  await expect(
    pane(page).getByText(en.items.editor.note.saved, { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByRole('heading', {
      level: 2,
      name: en.items.types.gapFill.full,
    }),
  ).toBeFocused()
  await expect(
    pane(page).getByText('I have a', { exact: false }).last(),
  ).toBeVisible()
  await expect(
    pane(page).getByRole('textbox', { name: 'Gap 1', exact: true }),
  ).toHaveCount(1)
  await expect(
    pane(page).getByRole('textbox', { name: /^Gap \d+$/ }),
  ).toHaveCount(1)

  // and the part holds exactly one row with the new id (at 360 after the back button)
  if (phone) {
    await expect(backButton(page)).toBeVisible()
    await backButton(page).click()
  }
  await expect(outline(page).getByRole('button')).toHaveCount(1)
  await expect(
    outline(page).getByRole('button', {
      name: 'Gaps, I have a ___.',
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-content-items/R9-S8] Discarding an edited gap-fill draft sends nothing', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with `I have a [kitty`
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickGapFill(page)
  const sent = recordRequests(page)
  await textArea(page).fill('I have a [kitty')

  // when the teacher presses "Discard"
  await pane(page)
    .getByRole('button', { name: en.items.editor.discard, exact: true })
    .click()

  // then "Discard changes?" is asked first
  const dialog = page.getByRole('dialog', { name: en.items.discard.title })
  await expect(dialog).toBeVisible()
  expect(sent.map((request) => request.url())).toEqual([])

  // and after "Discard changes" the draft is gone and focus is on "Add item"
  await dialog
    .getByRole('button', { name: en.items.discard.confirm, exact: true })
    .click()
  await expect(dialog).toHaveCount(0)
  const add = page.getByRole('button', { name: en.items.add }).first()
  await expect(add).toBeFocused()
  // (at 360 the outline is shown again)
  await expect(
    page.getByRole('list', { name: en.parts.listLabel }),
  ).toBeVisible()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  await expect(page).not.toHaveURL(/\?item=/)

  // and no POST and no other request of an item was sent during the run
  expect(writes(sent)).toEqual([])
  expect(
    sent.filter((request) => /\/items\/[^/?]+/.test(request.url())),
  ).toEqual([])
})

// The message of a field error: the list under the text area, no live region, the icon.
async function expectFieldMessage(page: Page, lang: Lang, message: string) {
  const area = textArea(page, lang)
  await expect(area).toHaveAttribute('aria-invalid', 'true')
  const list = pane(page, lang).locator('ul', { hasText: message })
  await expect(list).toHaveCount(1)
  await expect(list.locator('li')).toHaveCount(1)
  await expect(list.locator('li svg')).toHaveCount(1)
  expect(await list.getAttribute('role')).toBeNull()
  // the danger border (the colour is eased in, so it is polled)
  const danger = await area.evaluate((el) => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--color-danger-text)'
    el.parentElement!.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  })
  await expect(area).toHaveCSS('border-top-color', danger)
}

for (const lang of ['en', 'ru'] as const) {
  test(`[web-content-items/R10-S3] The first Save of an untouched draft shows the "add a gap" message (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open and untouched in a part with no item
    const lesson = await setup(page, playwright, baseURL, lang)
    await lesson.open()
    await pickGapFill(page, lang)
    const sent = recordRequests(page)

    // when the teacher presses "Save"
    const [response] = await Promise.all([
      page.waitForResponse(
        (item) =>
          item.request().method() === 'POST' && item.url().endsWith('/items'),
      ),
      saveButton(page, lang).click(),
    ])

    // then one POST is sent with no segments and the answer is the 400 of the backend
    const posts = writes(sent)
    expect(posts).toHaveLength(1)
    expect(posts[0].postDataJSON()).toEqual({
      type: 'gap-fill',
      payload: { segments: [] },
    })
    expect(response.status()).toBe(400)
    const problem = (await response.json()) as {
      code: string
      errors: { field: string; code: string }[]
    }
    expect(problem.code).toBe('VALIDATION_FAILED')
    expect(problem.errors).toEqual([
      expect.objectContaining({ field: 'payload.segments', code: 'REQUIRED' }),
    ])

    // and the text area shows the message with the danger border and the alert icon
    await expectFieldMessage(page, lang, copy(lang).items.gapFill.errors.noGap)

    // and focus is on the text area, no banner, the note and "Save" are as before
    await expect(textArea(page, lang)).toBeFocused()
    await expect(pane(page, lang).getByRole('alert')).toHaveCount(0)
    await expect(
      pane(page, lang).getByText(copy(lang).items.draft.notSaved, {
        exact: true,
      }),
    ).toBeVisible()
    await expect(saveButton(page, lang)).toBeEnabled()
    // and no row with an id was added
    if (phone) {
      await expect(page).toHaveURL(/\?item=new$/)
      await expect(
        page.getByRole('list', { name: copy(lang).parts.listLabel }),
      ).toHaveCount(0)
    } else {
      await expect(outline(page, lang).getByRole('button')).toHaveCount(1)
    }
    const listed = (await (
      await page.request.get(`/api/${lesson.itemsPath}`)
    ).json()) as unknown[]
    expect(listed).toEqual([])
  })
}

test('[web-content-items/R10-S9] After the first Save of an untouched draft the message sits above the sticky footer', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and untouched
  const lesson = await setup(page, playwright, baseURL, 'en')
  await lesson.open()
  await pickGapFill(page, 'en')

  // when the teacher presses "Save" and the 400 is shown
  await Promise.all([
    page.waitForResponse(
      (item) =>
        item.request().method() === 'POST' && item.url().endsWith('/items'),
    ),
    saveButton(page, 'en').click(),
  ])
  await expectFieldMessage(page, 'en', copy('en').items.gapFill.errors.noGap)

  // then the message is wholly in the window, above the sticky footer
  const message = pane(page, 'en').getByText(
    copy('en').items.gapFill.errors.noGap,
    { exact: true },
  )
  await expect(textArea(page, 'en')).toBeFocused()
  await expect
    .poll(async () => {
      const box = (await message.boundingBox())!
      const footer = (await pane(page, 'en').locator('footer').boundingBox())!
      return box.y >= 0 && box.y + box.height <= footer.y + 1
    })
    .toBe(true)
})

test('[web-content-items/R9-S4] At 360 the hint wraps with no clipping and no side scroll', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the editor open (a draft) at the width of the run
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickGapFill(page)

  // then the text area is described by the hint, which wraps inside the pane
  const describedBy = await textArea(page).getAttribute('aria-describedby')
  expect(describedBy).toBeTruthy()
  const hint = page.locator(`[id="${describedBy!.split(' ')[0]}"]`)
  await expect(hint).toHaveText(en.items.gapFill.hint)
  const measured = await hint.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    return {
      right: rect.right,
      clipped: el.scrollWidth - el.clientWidth,
      lines: rect.height / parseFloat(getComputedStyle(el).lineHeight),
    }
  })
  expect(measured.clipped).toBeLessThanOrEqual(0)
  expect(measured.right).toBeLessThanOrEqual(phone ? 360 : 1280)
  if (phone) expect(measured.lines).toBeGreaterThan(2.5)
  await noSideScroll(page)
})

// The size tokens as the browser computes them for an input in the preview box: a probe next to
// the input takes its font, so `ch` is measured as the input measures it.
function tokenSizes(input: Locator) {
  return input.evaluate((el) => {
    const style = getComputedStyle(el)
    const probe = document.createElement('div')
    probe.style.cssText = `position:absolute;visibility:hidden;box-sizing:border-box;width:var(--answer-width);height:var(--control-height);font-family:${style.fontFamily};font-size:${style.fontSize}`
    el.parentElement!.append(probe)
    const expected = probe.getBoundingClientRect()
    probe.remove()
    const actual = el.getBoundingClientRect()
    return {
      width: actual.width,
      height: actual.height,
      expectedWidth: expected.width,
      expectedHeight: expected.height,
    }
  })
}

const previewInput = (page: Page, name: string) =>
  pane(page).getByRole('textbox', { name, exact: true })

test('[web-content-items/R11-S1] Each preview input is --answer-width wide and --control-height high', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a saved gap-fill item with two gaps, open in the editor
  const lesson = await setup(page, playwright, baseURL)
  await post(page, lesson.itemsPath, {
    type: 'gap-fill',
    payload: {
      segments: [
        { type: 'text', text: 'I have a ' },
        { type: 'gap', answers: ['kitty', 'cat'] },
        { type: 'text', text: ' and a ' },
        { type: 'gap', answers: ['dog'] },
        { type: 'text', text: '.' },
      ],
    },
  })
  await lesson.open()
  await outline(page).getByRole('button').click()

  // when the teacher types into the two inputs
  const first = previewInput(page, 'Gap 1')
  const second = previewInput(page, 'Gap 2')
  await first.fill('puppy')
  await second.fill('x')

  // then each input has the computed width and height of the tokens, and the typed text stays
  for (const input of [first, second]) {
    const sizes = await tokenSizes(input)
    expect(sizes.width).toBeCloseTo(sizes.expectedWidth, 0)
    expect(sizes.height).toBeCloseTo(sizes.expectedHeight, 0)
    await expect(input).toHaveAttribute('autocomplete', 'off')
    await expect(input).toHaveAttribute('spellcheck', 'false')
  }
  await expect(first).toHaveValue('puppy')
  // and no accepted answer is shown in the preview box
  const box = pane(page).locator('div:has(> div > h3) > div[lang]')
  await expect(box).toContainText('I have a')
  await expect(box).not.toContainText('kitty')
  await expect(box).not.toContainText('dog')
})

// 25 gaps between short words and one text of 500 letters with no space.
function longPreviewSegments() {
  const segments: unknown[] = [{ type: 'text', text: 'ы'.repeat(500) }]
  for (let index = 1; index <= 25; index++) {
    segments.push({ type: 'gap', answers: [`a${index}`] })
    segments.push({ type: 'text', text: ` word${index} ` })
  }
  return segments
}

test('[web-content-items/R11-S4] The preview fits with 25 gaps and a long word, and a focused input is not hidden', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a gap-fill item of 25 gaps and a text of 500 letters, at 360 (phones) or 1100
  const lesson = await setup(
    page,
    playwright,
    baseURL,
    'en',
    phone ? 360 : 1100,
  )
  await post(page, lesson.itemsPath, {
    type: 'gap-fill',
    payload: { segments: longPreviewSegments() },
  })
  await lesson.open()
  await outline(page).getByRole('button').click()

  // when the preview is shown and the last input is focused
  const inputs = pane(page).getByRole('textbox', { name: /^Gap \d+$/ })
  await expect(inputs).toHaveCount(25)
  const last = inputs.last()
  await last.focus()
  await expect(last).toBeFocused()

  // then the page has no horizontal scroll, the long word wraps inside the box
  await noSideScroll(page)
  const word = pane(page).getByText('ы'.repeat(500), { exact: false }).last()
  expect(
    await word.evaluate((el) => {
      const box = el.closest('[lang]') ?? el
      return box.scrollWidth - box.clientWidth
    }),
  ).toBeLessThanOrEqual(0)
  expect(await word.evaluate((el) => getComputedStyle(el).overflowWrap)).toBe(
    'anywhere',
  )
  // and every input is control-height high, and the focused one is not hidden by the sticky
  // footer or the tab bar
  for (const index of [0, 12, 24]) {
    const sizes = await tokenSizes(inputs.nth(index))
    expect(sizes.height).toBeCloseTo(sizes.expectedHeight, 0)
  }
  expect(await notHidden(last)).toBe(true)
})

test('[web-content-items/R10-S9] Twenty-five messages keep the sticky footer and the focused text area in view', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given an item with unsaved changes: 25 empty gaps, and a PATCH answered 400 with 25 errors
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'gap-fill',
    payload: { segments: gapSegments },
  })
  const sent = recordRequests(page)
  const patches: unknown[] = []
  await page.route(`**/api/${lesson.itemsPath}/${item.id}`, (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback()
    patches.push(route.request().postDataJSON())
    return route.fulfill({
      status: 400,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        status: 400,
        code: 'VALIDATION_FAILED',
        errors: Array.from({ length: 25 }, (_, index) => ({
          field: `payload.segments[${index * 2}].answers[0]`,
          code: 'REQUIRED',
        })),
      }),
    })
  })
  await lesson.open(`?item=${item.id}`)
  await textArea(page).fill(Array(25).fill('[]').join(' '))

  // when the teacher presses "Save"
  await saveButton(page).click()

  // then the client sent the PATCH (an empty answer is not stopped by the syntax check)
  await expect.poll(() => patches.length).toBe(1)
  expect(writes(sent)).toHaveLength(1)

  // and the list shows 25 messages, the footer banner is added, focus is on the text area
  const list = pane(page).locator('ul', { hasText: 'Gap 1 “[]”' })
  await expect(list.locator('li')).toHaveCount(25)
  await expect(list.locator('li').first()).toContainText(
    'Gap 1 “[]” has an empty answer.',
  )
  await expect(list.locator('li').last()).toContainText(
    'Gap 25 “[]” has an empty answer.',
  )
  await expect(pane(page).getByRole('alert')).toHaveCount(1)
  await expect(textArea(page)).toBeFocused()

  // and the page has no horizontal scroll, the sticky footer keeps its place in the window,
  // and the focused text area is not hidden under it or under the tab bar
  await noSideScroll(page)
  await expect(saveButton(page)).toBeInViewport({ ratio: 1 })
  expect(await notHidden(saveButton(page))).toBe(true)
  const footer = pane(page).locator('footer')
  const box = (await footer.boundingBox())!
  const viewport = page.viewportSize()!
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  const tabBar = page.getByRole('navigation', { name: en.rail.label })
  // the focused text area after the Save, before this test scrolls anything: when it is in the
  // window, the footer and the tab bar do not cover it
  const overlaps = async () => {
    const area = (await textArea(page).boundingBox())!
    const covers = [(await footer.boundingBox())!]
    if (phone) covers.push((await tabBar.boundingBox())!)
    return covers.map(
      (cover) =>
        Math.min(area.y + area.height, cover.y + cover.height) -
        Math.max(area.y, cover.y),
    )
  }
  const inWindow = await textArea(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return r.bottom > 0 && r.top < window.innerHeight
  })
  if (inWindow) {
    for (const overlap of await overlaps())
      expect(overlap).toBeLessThanOrEqual(1)
  }
  // the banner is reachable: scrolled to, it is above the footer and the tab bar, not under
  // them (the page also scrolls to it on its own in most runs; WebKit does not always)
  const banner = pane(page).getByRole('alert')
  await banner.scrollIntoViewIfNeeded()
  expect(await notHidden(banner)).toBe(true)
  // the page scrolls to the banner, which can leave the text area above the window with the 25
  // messages between; scrolled to, it is in the window clear of both
  await textArea(page).scrollIntoViewIfNeeded()
  await expect(textArea(page)).toBeFocused()
  expect(await notHidden(textArea(page))).toBe(true)
  for (const overlap of await overlaps()) expect(overlap).toBeLessThanOrEqual(1)
})

// A pointer over a preview input steps its border to the muted text colour, as other inputs do
// (design-code States, Hover); desktop only (a hover media query).
test('[web-content-items/R11-S1] A hovered preview input has the muted border and its padding is --space-group', async ({
  page,
  playwright,
  baseURL,
}) => {
  test.skip(phone, 'hover is a desktop pointer state')
  // given a saved gap-fill item open in the editor
  const lesson = await setup(page, playwright, baseURL)
  await post(page, lesson.itemsPath, {
    type: 'gap-fill',
    payload: {
      segments: [
        { type: 'text', text: 'I have a ' },
        { type: 'gap', answers: ['kitty'] },
        { type: 'text', text: '.' },
      ],
    },
  })
  await lesson.open()
  await outline(page).getByRole('button').click()
  const input = previewInput(page, 'Gap 1')
  const token = (name: string, property: 'color' | 'width') =>
    page.evaluate(
      ([n, prop]) => {
        const probe = document.createElement('div')
        if (prop === 'color') probe.style.color = `var(${n})`
        else probe.style.width = `var(${n})`
        document.body.append(probe)
        const style = getComputedStyle(probe)
        const value = prop === 'color' ? style.color : style.width
        probe.remove()
        return value
      },
      [name, property],
    )
  await expect(input).toHaveCSS(
    'border-top-color',
    await token('--color-control-border', 'color'),
  )

  // when the pointer is over it
  await input.hover()

  // then the border is the muted text colour; the text padding is --space-group
  await expect(input).toHaveCSS(
    'border-top-color',
    await token('--color-text-muted', 'color'),
  )
  await expect(input).toHaveCSS(
    'padding-left',
    await token('--space-group', 'width'),
  )
})

// The selected gap-fill row is marked as the other rows are (web-content-items R11-S7, desktop:
// the accent fill and the bar from 64rem) and its type column fits the short name.
test('[web-content-items/R11-S7] At 1280 the selected gap-fill row has the accent fill and bar and the type name fits', async ({
  page,
  playwright,
  baseURL,
}) => {
  test.skip(phone, 'the 360 run is in itemsPhone.spec.ts')
  // given a theory item and a gap-fill item, the gap-fill one open
  const lesson = await setup(page, playwright, baseURL)
  await post(page, lesson.itemsPath, {
    type: 'theory',
    payload: { text: 'Hello, my name is Anna.' },
  })
  await post(page, lesson.itemsPath, {
    type: 'gap-fill',
    payload: {
      segments: [
        { type: 'text', text: 'I have a ' },
        { type: 'gap', answers: ['kitty'] },
        { type: 'text', text: ' to school.' },
      ],
    },
  })
  await lesson.open()
  const rows = outline(page).getByRole('button')
  await rows.nth(1).click()

  // then it alone has aria-current, the accent fill and the 3px accent bar
  const selected = rows.nth(1)
  await expect(selected).toHaveAttribute('aria-current', 'true')
  await expect(rows.nth(0)).not.toHaveAttribute('aria-current', /.*/)
  const colour = (name: string) =>
    page.evaluate((n) => {
      const probe = document.createElement('div')
      probe.style.backgroundColor = `var(${n})`
      document.body.append(probe)
      const value = getComputedStyle(probe).backgroundColor
      probe.remove()
      return value
    }, name)
  await expect(selected).toHaveCSS(
    'background-color',
    await colour('--color-accent-subtle'),
  )
  const bar = await selected.evaluate((el) => {
    const style = getComputedStyle(el, '::before')
    return { width: style.width, colour: style.backgroundColor }
  })
  expect(bar).toEqual({ width: '3px', colour: await colour('--color-accent') })

  // and the type column holds "Gaps" whole and the page has no side scroll
  const type = selected.locator('span').nth(1)
  await expect(type).toHaveText(en.items.types.gapFill.short)
  expect(
    await type.evaluate(
      (el) =>
        el.getBoundingClientRect().height /
        parseFloat(getComputedStyle(el).lineHeight),
    ),
  ).toBeLessThan(1.5)
  await noSideScroll(page)
})
