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

// The List choice item type (web-item-dropdown R1 and R2) against the real backend: the draft
// flow, the first Save, the limits the client does not check, the layout numbers. A run is
// 1280 CSS px wide on desktop-chromium and 360 on the two phone projects; a test that is for
// one kind says so in its first line.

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
    name: copy(lang).items.dropdown.label,
    exact: true,
  })
const titleField = (page: Page) =>
  pane(page).getByRole('textbox', { name: en.items.editor.titleLabel })
const saveButton = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.editor.save,
    exact: true,
  })
const backButton = (page: Page) =>
  page.getByRole('button', { name: 'Back: Greetings' })

// "Add item", then the entry "List choice" (or «Выбор из списка»).
async function pickDropdown(page: Page, lang: Lang = 'en') {
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  await page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.dropdown.full),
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

const postItem = (page: Page) =>
  page.waitForResponse(
    (item) =>
      item.request().method() === 'POST' && item.url().endsWith('/items'),
  )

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

const catSegments = [
  { type: 'text', text: 'The cat ' },
  { type: 'gap', options: ['is', 'was', 'are'], correct: 1 },
  { type: 'text', text: ' here.' },
]

// The message list under the text area: marked, one `li` with the icon for each message, no
// live region. Returns the list.
async function expectMessages(
  page: Page,
  lang: Lang,
  messages: string[],
  danger = true,
) {
  const area = textArea(page, lang)
  await expect(area).toHaveAttribute('aria-invalid', 'true')
  const list = pane(page, lang).locator('ul', { hasText: messages[0] })
  await expect(list).toHaveCount(1)
  await expect(list.locator('li')).toHaveCount(messages.length)
  await expect(list.locator('li svg')).toHaveCount(messages.length)
  for (const [index, message] of messages.entries())
    await expect(list.locator('li').nth(index)).toHaveText(message)
  expect(await list.getAttribute('role')).toBeNull()
  if (danger) {
    // the danger border (the colour is eased in, so it is polled)
    const colour = await area.evaluate((el) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--color-danger-text)'
      el.parentElement!.append(probe)
      const value = getComputedStyle(probe).color
      probe.remove()
      return value
    })
    await expect(area).toHaveCSS('border-top-color', colour)
  }
  return list
}

test('[web-item-dropdown/R1-S7] A pick of "List choice" opens the draft and the first Save creates the item', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates "List choice"
  await pickDropdown(page)

  // then no request was sent, the editor shows the empty text area, the counter and the line
  await expect(textArea(page)).toHaveValue('')
  await expect(pane(page).getByText(/^Gaps: 0 of 25\./)).toBeVisible()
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
        name: 'List, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }

  // when the markup is typed and "Save" is pressed once
  await textArea(page).fill('The cat [is/was*/are] here.')
  expect(writes(sent)).toEqual([])
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title key
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].postDataJSON()).toEqual({
    type: 'dropdown',
    payload: { segments: catSegments },
  })
  expect(Object.keys(posts[0].postDataJSON())).not.toContain('title')

  // and the 201 gives the new id in the address, the note, the box and one select, and the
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
      name: en.items.types.dropdown.full,
    }),
  ).toBeFocused()
  await expect(
    pane(page).getByText('The cat', { exact: false }).last(),
  ).toBeVisible()
  await expect(
    pane(page).getByRole('combobox', { name: 'Gap 1', exact: true }),
  ).toHaveCount(1)
  await expect(
    pane(page).getByRole('combobox', { name: /^Gap \d+$/ }),
  ).toHaveCount(1)

  // and the part holds exactly one row with the new id (at 360 after the back button)
  if (phone) {
    await expect(backButton(page)).toBeVisible()
    await backButton(page).click()
  }
  await expect(outline(page).getByRole('button')).toHaveCount(1)
  await expect(
    outline(page).getByRole('button', {
      name: 'List, The cat ___ here.',
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-item-dropdown/R1-S8] Discarding an edited dropdown draft sends nothing', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with `The cat [is*/was`
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickDropdown(page)
  const sent = recordRequests(page)
  await textArea(page).fill('The cat [is*/was')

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
  await expect(
    page.getByRole('button', { name: en.items.add }).first(),
  ).toBeFocused()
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

test('[web-item-dropdown/R1-S2] At 360 the hint and the limits line wrap with no clipping and no side scroll', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a saved dropdown item open in the editor at the width of the run
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'dropdown',
    payload: { segments: catSegments },
  })
  await lesson.open(`?item=${item.id}`)

  // then the text area holds the markup, has 12 rows and no maxlength, and carries the
  // content language
  await expect(textArea(page)).toHaveValue('The cat [is/was*/are] here.')
  await expect(textArea(page)).toHaveAttribute('rows', '12')
  await expect(textArea(page)).not.toHaveAttribute('maxlength', /.*/)
  await expect(textArea(page)).toHaveAttribute('lang', 'en')

  // and it is described by the hint and the limits line, which wrap inside the pane
  const ids = (await textArea(page).getAttribute('aria-describedby'))!.split(
    ' ',
  )
  expect(ids.length).toBeGreaterThanOrEqual(2)
  const [hint, limits] = ids.map((id) => page.locator(`[id="${id}"]`))
  await expect(hint).toHaveText(en.items.dropdown.hint)
  await expect(limits).toHaveText(
    'Gaps: 1 of 25. Each gap has 2 to 5 options of up to 100 characters. Text between gaps: up to 500 characters.',
  )
  expect(await limits.getAttribute('role')).toBeNull()
  expect(await limits.getAttribute('aria-live')).toBeNull()
  await expect(pane(page).getByText('51 segments')).toHaveCount(0)
  for (const line of [hint, limits]) {
    const measured = await line.evaluate((el) => {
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
  }
  await noSideScroll(page)
})

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-dropdown/R2-S4] The first Save of an untouched draft shows the "add a gap" message (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open and untouched in a part with no item
    const lesson = await setup(page, playwright, baseURL, lang)
    await lesson.open()
    await pickDropdown(page, lang)
    const sent = recordRequests(page)

    // when the teacher presses "Save"
    const [response] = await Promise.all([
      postItem(page),
      saveButton(page, lang).click(),
    ])

    // then one POST is sent with no segments and the answer is the 400 of the backend
    const posts = writes(sent)
    expect(posts).toHaveLength(1)
    expect(posts[0].postDataJSON()).toEqual({
      type: 'dropdown',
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
    await expectMessages(page, lang, [copy(lang).items.dropdown.errors.noGap])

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

// One limit the client does not check: the text, what the backend answers, the message.
const limitCases = [
  {
    name: 'an option of 101 letters',
    text: `The cat [${'a'.repeat(101)}*/b] here.`,
    field: 'payload.segments[1].options[0]',
    message: `An option in gap 1 “[${'a'.repeat(101)}*/b]” is longer than 100 characters. Shorten it.`,
  },
  {
    name: 'a text of 501 letters',
    text: `${'a'.repeat(501)} [is*/was]`,
    field: 'payload.segments[0].text',
    message: en.items.gapFill.errors.textTooLong
      .replace('{{number}}', '1')
      .replace('{{max}}', '500'),
  },
  {
    name: '26 gaps',
    text: '[a*/b]'.repeat(26),
    field: 'payload.segments',
    message: en.items.gapFill.errors.tooManyGaps.replace('{{max}}', '25'),
  },
]

for (const limit of limitCases) {
  test(`[web-item-dropdown/R2-S6] A limit the client does not check comes back from the real backend: ${limit.name}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open with the text
    const lesson = await setup(page, playwright, baseURL)
    await lesson.open()
    await pickDropdown(page)
    const sent = recordRequests(page)
    await textArea(page).fill(limit.text)

    // when the teacher presses "Save"
    const [response] = await Promise.all([
      postItem(page),
      saveButton(page).click(),
    ])

    // then the check found no error and one POST was sent, and the answer is the 400
    expect(writes(sent)).toHaveLength(1)
    expect(response.status()).toBe(400)
    const problem = (await response.json()) as {
      code: string
      errors: { field: string; code: string }[]
    }
    expect(problem.code).toBe('VALIDATION_FAILED')
    expect(problem.errors).toEqual([
      expect.objectContaining({ field: limit.field, code: 'TOO_LONG' }),
    ])

    // and the text area shows the message, is marked and focused, the text stays, no row
    const list = await expectMessages(page, 'en', [limit.message])
    await expect(textArea(page)).toBeFocused()
    await expect(textArea(page)).toHaveValue(limit.text)
    const listed = (await (
      await page.request.get(`/api/${lesson.itemsPath}`)
    ).json()) as unknown[]
    expect(listed).toEqual([])
    await expect(page).toHaveURL(/\?item=new$/)

    // and the quote of 101 letters wraps inside its row, with no side scroll (the proof of
    // `overflow-wrap: anywhere` on the field error look)
    if (limit.name === 'an option of 101 letters') {
      const row = list.locator('li').first()
      const measured = await row.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return {
          right: rect.right,
          viewport: document.documentElement.clientWidth,
          clipped: el.scrollWidth - el.clientWidth,
          wrap: getComputedStyle(el.querySelector('span') ?? el).overflowWrap,
          lines: rect.height / parseFloat(getComputedStyle(el).lineHeight),
        }
      })
      expect(measured.right).toBeLessThanOrEqual(measured.viewport)
      expect(measured.clipped).toBeLessThanOrEqual(0)
      if (phone) {
        expect(measured.wrap).toBe('anywhere')
        expect(measured.lines).toBeGreaterThan(2.5)
      }
    }
    await noSideScroll(page)
  })
}

test('[web-item-dropdown/R2-S10] Twenty-five faulty gaps keep the footer and the focused text area reachable', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a stored item edited to 25 gaps of one option
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'dropdown',
    payload: { segments: catSegments },
  })
  await lesson.open(`?item=${item.id}`)
  const sent = recordRequests(page)
  await textArea(page).fill('[a*]'.repeat(25))

  // when the teacher presses "Save"
  await saveButton(page).click()

  // then the list shows 25 messages in order, the banner is added, focus is on the text area
  const list = pane(page).locator('ul', { hasText: 'Gap 1 “[a*]”' })
  await expect(list.locator('li')).toHaveCount(25)
  for (const index of [0, 24]) {
    await expect(list.locator('li').nth(index)).toHaveText(
      en.items.dropdown.errors.tooFewOptions
        .replace('{{number}}', String(index + 1))
        .replace('{{snippet}}', '[a*]')
        .replace('{{min}}', '2'),
    )
  }
  await expect(pane(page).getByRole('alert')).toHaveCount(1)
  await expect(textArea(page)).toBeFocused()
  // and no request was sent
  await settle(page)
  expect(writes(sent)).toEqual([])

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
  // the banner is reachable: scrolled to, it is above the footer and the tab bar
  const banner = pane(page).getByRole('alert')
  await banner.scrollIntoViewIfNeeded()
  expect(await notHidden(banner)).toBe(true)
  // the text area scrolled to is in the window, clear of both
  await textArea(page).scrollIntoViewIfNeeded()
  await expect(textArea(page)).toBeFocused()
  expect(await notHidden(textArea(page))).toBe(true)
  for (const overlap of await overlaps()) expect(overlap).toBeLessThanOrEqual(1)
})

test('[web-item-dropdown/R2-S11] An item stored with an edge space or a no-break space saves unchanged until its text is edited', async ({
  page,
  playwright,
  baseURL,
}) => {
  test.skip(phone, 'a desktop run')
  // given two items stored through the real API with the options `" go"` and U+00A0
  const lesson = await setup(page, playwright, baseURL)
  const stored = [
    {
      options: ['go', ' go'],
      correct: 0,
      message: 'Gap 1 “[go*/go]” lists an option twice. List each option once.',
    },
    {
      options: ['\u00A0', 'go'],
      correct: 1,
      message:
        'Gap 1 “[/go*]” has an empty option. Write the option or remove the extra slash.',
    },
  ].map((item) => ({
    ...item,
    segments: [
      { type: 'text', text: 'Say ' },
      { type: 'gap', options: item.options, correct: item.correct },
      { type: 'text', text: ' now.' },
    ],
  }))
  const ids: (string | number)[] = []
  for (const item of stored) {
    const created = await post(page, lesson.itemsPath, {
      type: 'dropdown',
      payload: { segments: item.segments },
    })
    ids.push(created.id)
  }

  for (const [index, item] of stored.entries()) {
    // when the teacher changes only the Title and presses "Save"
    await lesson.open(`?item=${ids[index]}`)
    const sent = recordRequests(page)
    await titleField(page).fill(`Title ${index + 1}`)
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.request().method() === 'PATCH'),
      saveButton(page).click(),
    ])

    // then the check finds nothing: one PATCH with the stored payload unchanged, 200, "Saved"
    const patches = writes(sent)
    expect(patches).toHaveLength(1)
    expect(patches[0].postDataJSON().payload).toEqual({
      segments: item.segments,
    })
    expect(response.status()).toBe(200)
    await expect(
      pane(page).getByText(en.items.editor.note.saved, { exact: true }),
    ).toBeVisible()
    await expect(pane(page).getByRole('alert')).toHaveCount(0)

    // when a character is typed in the text area and deleted again, and "Save" is pressed
    await textArea(page).focus()
    await textArea(page).press('Control+End')
    await page.keyboard.type('x')
    await page.keyboard.press('Backspace')
    await saveButton(page).click()

    // then the first change made the payload what the text parses to: the check applies,
    // the message is shown and no request is sent
    await expectMessages(page, 'en', [item.message])
    await settle(page)
    expect(writes(sent)).toHaveLength(1)
  }
})
