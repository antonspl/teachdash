import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
} from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, tabKey } from './accounts'
import { post } from './itemSetup'
import { settle } from './layout'

// The Ordering item type (web-item-reorder R1, R2, R4) against the real backend: the picker, the
// draft flow, the layout of an entry and of the mode radios, the keys of the mode group and of
// the remove dialog, the limits the client does not check and the sticky footer. A run is
// 1280 CSS px wide on desktop-chromium and 360 on the two phone projects; a test that is for one
// kind says so in its first line. The layout is asserted as a rule read from the DOM and no
// width is fixed; the widths a run measures are attached to the test as annotations.

let phone = false
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) => {
  phone = testInfo.project.name !== 'desktop-chromium'
})

type Lang = 'en' | 'ru'

const copy = (lang: Lang) => (lang === 'ru' ? ru : en)

// A teacher, a course, a lesson "Greetings" and one part "Vocabulary" through the API, then the
// width of the run set. The course of a Russian run teaches no language (`null`), as the other
// item specs have it.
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
const saveButton = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.editor.save,
    exact: true,
  })
const backButton = (page: Page) =>
  page.getByRole('button', { name: 'Back: Greetings' })
const name = (template: string, values: Record<string, number | string>) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{{${key}}}`, String(value)),
    template,
  )
const entryOf = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('group', {
    name: name(copy(lang).items.reorder.entryHeading, { number }),
    exact: true,
  })
const textOf = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: name(copy(lang).items.reorder.textName, { number }),
    exact: true,
  })
const hintOf = (page: Page, number: number, lang: Lang = 'en') =>
  entryOf(page, number, lang).getByRole('textbox', {
    name: copy(lang).items.reorder.hintLabel,
    exact: true,
  })
const chipsOf = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('list', {
    name: name(copy(lang).items.reorder.chipsName, { number }),
    exact: true,
  })
const modeGroup = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('group', {
    name: copy(lang).items.reorder.mode.legend,
    exact: true,
  })
const modeRadio = (
  page: Page,
  mode: 'words' | 'sentences' | 'letters',
  lang: Lang = 'en',
) =>
  modeGroup(page, lang).getByRole('radio', {
    name: copy(lang).items.reorder.mode[mode],
    exact: true,
  })
const wordButton = (
  page: Page,
  which: 'up' | 'down',
  number: number,
  lang: Lang = 'en',
) =>
  pane(page, lang).getByRole('button', {
    name: name(copy(lang).items.move[`${which}For`], {
      title: name(copy(lang).items.reorder.entryHeading, { number }),
    }),
    exact: true,
  })
const removeButton = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: name(copy(lang).items.reorder.removeEntryFor, { number }),
    exact: true,
  })
const addEntry = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.reorder.addEntry,
    exact: true,
  })

// "Add item", then the entry "Ordering" (or «Расстановка по порядку»).
async function pickReorder(page: Page, lang: Lang = 'en') {
  // a pick is ignored while the part's items are still loading: wait for the empty part
  await expect(page.getByText(copy(lang).items.empty)).toBeVisible()
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  const entry = page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.reorder.full),
    })
  await entry.click()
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

// How far the box of `locator` reaches under the footer of the pane and, at 360, the tab bar,
// in CSS px (0 or less: clear of both).
async function overlaps(page: Page, locator: Locator) {
  const covers = [(await pane(page).locator('footer').boundingBox())!]
  if (phone) {
    covers.push(
      (await page
        .getByRole('navigation', { name: en.rail.label })
        .boundingBox())!,
    )
  }
  const box = (await locator.boundingBox())!
  return covers.map(
    (cover) =>
      Math.min(box.y + box.height, cover.y + cover.height) -
      Math.max(box.y, cover.y),
  )
}

// Waits until the page has stopped scrolling (a focus may scroll it smoothly in WebKit).
async function scrollSettled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const before = window.scrollY
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(window.scrollY - before)),
            )
          }),
      ),
    )
    .toBe(0)
}

async function expectClear(page: Page, locator: Locator) {
  await scrollSettled(page)
  expect(await notHidden(locator)).toBe(true)
  for (const overlap of await overlaps(page, locator))
    expect(overlap).toBeLessThanOrEqual(1)
}

// A CSS value of a token as the browser computes it (a colour or a length).
function resolved(page: Page, property: string, value: string) {
  return page.evaluate(
    ([property, token]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(property, token)
      document.body.append(probe)
      const result = getComputedStyle(probe).getPropertyValue(property)
      probe.remove()
      return result
    },
    [property, value],
  )
}

const px = async (page: Page, token: string) =>
  parseFloat(await resolved(page, 'width', `var(${token})`))

// The control is marked and described by its own message (the alert icon, no role).
async function expectMessage(control: Locator, message: string) {
  await expect(control).toHaveAttribute('aria-invalid', 'true')
  const found = await control.evaluate((el, expected) => {
    const ids = (el.getAttribute('aria-describedby') ?? '').split(' ')
    return ids
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null)
      .filter((node) => (node.textContent ?? '').trim() === expected)
      .map((node) => ({
        role: node.getAttribute('role'),
        icons: node.querySelectorAll('svg').length,
        clipped: node.scrollWidth - node.clientWidth,
        right: node.getBoundingClientRect().right,
      }))
  }, message)
  expect(found, message).toHaveLength(1)
  expect(found[0].role).toBeNull()
  expect(found[0].icons).toBe(1)
  return found[0]
}

type Rect = { x: number; y: number; width: number; height: number }
const rectOf = (locator: Locator): Promise<Rect> =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
const right = (r: Rect) => r.x + r.width
const bottom = (r: Rect) => r.y + r.height
const centreY = (r: Rect) => r.y + r.height / 2
const near = (a: number, b: number, by = 1) =>
  expect(Math.abs(a - b), `${a} is within ${by} of ${b}`).toBeLessThanOrEqual(
    by,
  )
const touches = (a: Rect, b: Rect) =>
  a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y

// ---- The row in the outline (R1-S4) ----

const sentences = (lang: Lang) =>
  lang === 'ru'
    ? [
        'Сначала вода закипает при ста градусах Цельсия на уровне моря.',
        'Потом пар поднимается над кастрюлей и наполняет всю кухню теплом.',
      ]
    : [
        'First, the water boils at one hundred degrees Celsius at sea level.',
        'Then the steam rises from the pot and fills the whole kitchen with warmth.',
      ]

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-reorder/R1-S4] The row shows the icon, the short name and the units, wrapped (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given a part with a theory item and a reorder item in the mode sentences
    const lesson = await setup(page, playwright, baseURL, lang, 1280)
    const theory =
      lang === 'ru' ? 'Привет, меня зовут Анна.' : 'Hello, my name is Anna.'
    await post(page, lesson.itemsPath, {
      type: 'theory',
      payload: { text: theory },
    })
    const units = sentences(lang)
    const item = await post(page, lesson.itemsPath, {
      type: 'reorder',
      payload: { mode: 'sentences', entries: [{ units }] },
    })
    const full = units.join(' ')
    const short = copy(lang).items.types.reorder.short

    for (const width of phone ? [360] : [1280, 360]) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open()
      const at = `${lang} at ${width}`
      const row = outline(page, lang).getByRole('button', {
        name: `${short}, ${full}`,
        exact: true,
      })
      await expect(row).toBeVisible()
      await settle(page)

      // when the teacher opens the lesson page, then the row has the muted icon, the short name
      // in the type column without breaking the word, and the whole text wrapped, never clamped
      const read = await row.evaluate((el) => {
        const [icon, type, text] = [...el.querySelectorAll(':scope > span')]
        const lines = (node: Element) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return new Set(
            [...range.getClientRects()].map((r) => Math.round(r.y)),
          ).size
        }
        const textStyle = getComputedStyle(text)
        return {
          svgs: icon.querySelectorAll('svg').length,
          iconColor: getComputedStyle(icon).color,
          type: type.textContent,
          typeLines: lines(type),
          typeOver: type.scrollWidth - type.clientWidth,
          typeWidth: type.getBoundingClientRect().width,
          text: text.textContent,
          textLines: lines(text),
          textOver: text.scrollHeight - text.clientHeight,
          textHeight: text.getBoundingClientRect().height,
          line: parseFloat(textStyle.lineHeight),
          ellipsis: textStyle.textOverflow,
          clamp: textStyle.getPropertyValue('-webkit-line-clamp'),
        }
      })
      expect(read.svgs, at).toBe(1)
      expect(read.iconColor, at).toBe(
        await resolved(page, 'color', 'var(--color-text-muted)'),
      )
      expect(read.type, at).toBe(short)
      expect(read.typeLines, at).toBe(1)
      expect(read.typeOver, at).toBeLessThanOrEqual(0)
      expect(read.typeWidth, at).toBeLessThanOrEqual(
        (await px(page, '--type-label-width')) + 0.5,
      )
      expect(read.text, at).toBe(full)
      expect(read.ellipsis, at).not.toBe('ellipsis')
      expect(['none', '', 'normal'], at).toContain(read.clamp)
      expect(read.textOver, at).toBeLessThanOrEqual(0)
      expect(read.textHeight, at).toBeGreaterThanOrEqual(
        read.textLines * read.line - 1,
      )
      if (width === 360) expect(read.textLines, at).toBeGreaterThan(1)
      // the theory row beside it is not the selected one, and nothing scrolls sideways
      await expect(
        outline(page, lang).getByRole('button', {
          name: new RegExp(theory.slice(0, 10)),
        }),
      ).not.toHaveAttribute('aria-current', /.*/)
      await noSideScroll(page)

      // when the teacher chooses the row, the editor heading is the full name, and where the
      // outline stays beside it the row is marked as selected
      await row.click()
      await expect(
        pane(page, lang).getByRole('heading', {
          level: 2,
          name: copy(lang).items.types.reorder.full,
        }),
      ).toBeVisible()
      await expect(textOf(page, 1, lang)).toHaveValue(units.join('\n'))
      if (width > 360) await expect(row).toHaveAttribute('aria-current', 'true')
      await noSideScroll(page)
      expect(String(item.id)).not.toBe('')
    }
  })
}

// ---- The picker's group (R4-S1) ----

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-reorder/R4-S1] The picker lists "Ordering" after "Matching" in the group "Order and match" (${lang}, browser)`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the lesson page, at 1280 and at 360 CSS px
    const lesson = await setup(page, playwright, baseURL, lang, 1280)
    const t = copy(lang).items

    for (const width of phone ? [360] : [1280, 360]) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open()
      const at = `${lang} at ${width}`
      const sent = recordRequests(page)

      // when the teacher presses "Add item" (a pick is ignored while the items are loading)
      await expect(page.getByText(t.empty)).toBeVisible()
      await page.getByRole('button', { name: t.add }).first().click()
      const picker = page.getByRole('list', { name: t.picker.label })
      await expect(picker).toBeVisible()
      await settle(page)

      // then the group "Order and match" lists "Matching" and then "Ordering", each a native
      // button with its icon, the name in 600 and the muted line
      const group = picker.getByRole('list', { name: t.groups.orderMatch })
      const buttons = group.getByRole('button')
      await expect(buttons).toHaveCount(2)
      for (const [at2, code] of (['matching', 'reorder'] as const).entries()) {
        const entry = buttons.nth(at2)
        await expect(entry, at).toContainText(t.types[code].full)
        await expect(entry, at).toContainText(t.types[code].description)
        await expect(entry.locator('svg'), at).toHaveCount(1)
        await expect(
          entry.getByText(t.types[code].full, { exact: true }),
        ).toHaveCSS('font-weight', '600')
        await expect(
          entry.getByText(t.types[code].description, { exact: true }),
        ).toHaveCSS(
          'color',
          await resolved(page, 'color', 'var(--color-text-muted)'),
        )
        // nothing of the entry is clipped
        const clipped = await entry.evaluate((el) =>
          [el, ...el.querySelectorAll('*')].map((node) => [
            node.scrollWidth - node.clientWidth,
            node.scrollHeight - node.clientHeight,
          ]),
        )
        for (const [across, down] of clipped) {
          expect(across, at).toBeLessThanOrEqual(0)
          expect(down, at).toBeLessThanOrEqual(0)
        }
      }
      // and the other groups hold their entries
      for (const [key, count] of [
        ['material', 1],
        ['gaps', 2],
        ['questions', 4],
      ] as const) {
        await expect(
          picker.getByRole('list', { name: t.groups[key] }).getByRole('button'),
          `${at} ${key}`,
        ).toHaveCount(count)
      }
      // the groups stand in the order of the registry: Order and match last
      const [before, after] = await Promise.all([
        rectOf(picker.getByRole('list', { name: t.groups.questions })),
        rectOf(group),
      ])
      expect(bottom(before), at).toBeLessThanOrEqual(after.y + 1)
      await noSideScroll(page)

      // and a pick of "Ordering" opens the draft and sends nothing
      await buttons.nth(1).click()
      await expect(page).toHaveURL(/\?item=new$/)
      await expect(textOf(page, 1, lang)).toBeVisible()
      await settle(page)
      expect(sent.map((request) => request.url())).toEqual([])
    }
  })
}

// ---- The pick and the first Save (R1-S5), Discard (R1-S6) ----

const sentence = 'I like green apples'

test('[web-item-reorder/R1-S5] A pick of "Ordering" opens the draft and the first Save creates the item, against the real backend', async ({
  page,
  playwright,
  baseURL,
}, info) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates "Ordering"
  await pickReorder(page)

  // then no request was sent, the editor shows the mode "Words" checked, one entry with its text
  // empty, no chip and the count, the counters, the three word buttons disabled and the muted
  // preview line in place of the box
  await expect(modeRadio(page, 'words')).toBeChecked()
  await expect(modeRadio(page, 'sentences')).not.toBeChecked()
  await expect(modeRadio(page, 'letters')).not.toBeChecked()
  await expect(textOf(page, 1)).toHaveValue('')
  await expect(chipsOf(page, 1)).toHaveCount(0)
  await expect(entryOf(page, 1).getByText('0 of 25 units')).toBeVisible()
  await expect(pane(page).getByText('Entries: 1 of 25')).toBeVisible()
  await expect(
    pane(page).getByText('Units in all entries: 0 of 200'),
  ).toBeVisible()
  await expect(wordButton(page, 'up', 1)).toBeDisabled()
  await expect(wordButton(page, 'down', 1)).toBeDisabled()
  await expect(removeButton(page, 1)).toBeDisabled()
  await expect(pane(page).getByText(en.items.draft.preview)).toBeVisible()
  await expect(pane(page).getByText(en.items.draft.notSaved)).toBeVisible()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])
  // the top of the first text area of a new draft (against the 640 CSS px fold of a phone)
  const top = await textOf(page, 1).evaluate(
    (el) => el.getBoundingClientRect().top + window.scrollY,
  )
  info.annotations.push({
    type: 'measured',
    description: `first text area top ${top}`,
  })

  // and at 1280 the part holds one row with the note, at 360 no draft row is shown; the address
  // holds `?item=new`
  if (phone) {
    await expect(
      page.getByRole('list', { name: en.parts.listLabel }),
    ).toHaveCount(0)
    await expect(backButton(page)).toBeVisible()
  } else {
    await expect(outline(page).getByRole('button')).toHaveCount(1)
    await expect(
      outline(page).getByRole('button', {
        name: 'Order, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }
  await expect(page).toHaveURL(/\?item=new$/)

  // when the text is typed, then the chips read the four words and the count follows
  await textOf(page, 1).fill(sentence)
  await expect(chipsOf(page, 1).getByRole('listitem')).toHaveText([
    'I',
    'like',
    'green',
    'apples',
  ])
  await expect(entryOf(page, 1).getByText('4 of 25 units')).toBeVisible()
  expect(writes(sent)).toEqual([])

  // and "Save" is pressed once
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title and no hint key
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].postDataJSON()).toEqual({
    type: 'reorder',
    payload: {
      mode: 'words',
      entries: [{ units: ['I', 'like', 'green', 'apples'] }],
    },
  })
  expect(Object.keys(posts[0].postDataJSON())).not.toContain('title')
  expect(Object.keys(posts[0].postDataJSON().payload.entries[0])).not.toContain(
    'hint',
  )

  // and the 201 gives the new id in the address, the note, the box with the View and the focus
  // on the heading
  expect(response.status()).toBe(201)
  const created = (await response.json()) as { id: string | number }
  await expect(page).toHaveURL(new RegExp(`\\?item=${created.id}$`))
  await expect(
    pane(page).getByText(en.items.editor.note.saved, { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByRole('heading', {
      level: 2,
      name: en.items.types.reorder.full,
    }),
  ).toBeFocused()
  await expect(
    pane(page).getByRole('heading', { name: en.items.editor.preview.heading }),
  ).toBeVisible()

  // and the part holds exactly one row with the new id (at 360 after the back button)
  if (phone) {
    await expect(backButton(page)).toBeVisible()
    await backButton(page).click()
  }
  await expect(outline(page).getByRole('button')).toHaveCount(1)
  await expect(
    outline(page).getByRole('button', {
      name: `Order, ${sentence}`,
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-item-reorder/R1-S6] Discarding an edited reorder draft sends nothing, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with text in the entry
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickReorder(page)
  const sent = recordRequests(page)
  await textOf(page, 1).fill(sentence)
  await expect(chipsOf(page, 1).getByRole('listitem')).toHaveCount(4)

  // when the teacher presses "Discard"
  await pane(page)
    .getByRole('button', { name: en.items.editor.discard, exact: true })
    .click()

  // then "Discard changes?" is asked first
  const dialog = page.getByRole('dialog', { name: en.items.discard.title })
  await expect(dialog).toBeVisible()
  expect(sent.map((request) => request.url())).toEqual([])

  // and after "Discard changes" focus is on "Add item" and the part holds no item
  await dialog
    .getByRole('button', { name: en.items.discard.confirm, exact: true })
    .click()
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: en.items.add }).first(),
  ).toBeFocused()
  // (at 360 the outline is shown again, with no draft row)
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
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as unknown[]
  expect(listed).toEqual([])
})

// ---- The layout of an entry and of the mode radios (R2-S2) ----

async function ringOf(control: Locator) {
  await control.page().keyboard.press('Shift')
  await control.focus()
  // a focus may scroll the page smoothly: read the ring and its neighbours once it has stopped
  await scrollSettled(control.page())
  return control.evaluate((el) => {
    const style = getComputedStyle(el)
    const width = parseFloat(style.outlineWidth)
    const offset = parseFloat(style.outlineOffset)
    const r = el.getBoundingClientRect()
    return {
      x: r.x - width - offset,
      y: r.y - width - offset,
      width: r.width + 2 * (width + offset),
      height: r.height + 2 * (width + offset),
      outline: width,
      offset,
      style: style.outlineStyle,
    }
  })
}

// The classes of the elements of an entry that a container query or a width media query of the
// page's own style sheets mentions.
function widthRulesOn(scope: Locator) {
  return scope.evaluate((root) => {
    const used = new Set<string>()
    for (const el of [root, ...root.querySelectorAll('*')])
      for (const each of el.classList) used.add(each)
    const found: string[] = []
    const mentions = (rule: CSSRule) =>
      [...used].some((each) => rule.cssText.includes(`.${each}`))
    const walk = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule.constructor.name === 'CSSContainerRule' && mentions(rule))
          found.push(rule.cssText.slice(0, 60))
        if (
          rule.constructor.name === 'CSSMediaRule' &&
          /width/.test((rule as CSSMediaRule).conditionText) &&
          mentions(rule)
        )
          found.push(rule.cssText.slice(0, 60))
        if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules)
          walk((rule as CSSGroupingRule).cssRules)
      }
    }
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules)
      } catch {
        continue
      }
    }
    return found
  })
}

const hundred = (lang: Lang) => (lang === 'ru' ? 'я' : 'a').repeat(100)
const layoutPayload = (lang: Lang) => ({
  mode: 'words',
  entries: [
    { units: [lang === 'ru' ? 'Привет' : 'Hi', hundred(lang)] },
    {
      units:
        lang === 'ru'
          ? [
              'Я',
              'люблю',
              'зелёные',
              'яблоки',
              'и',
              'свежие',
              'красные',
              'груши',
            ]
          : ['I', 'like', 'green', 'apples', 'and', 'fresh', 'red', 'pears'],
    },
  ],
})

const layoutWidths = () => (phone ? [360] : [1280, 1440, 1600, 1920])

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-reorder/R2-S2] An entry is stacked at every width, the mode radios are stacked, and nothing touches or overflows (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }, info) => {
    // given an item in the mode words with two entries, one holding a word of 100 letters
    const lesson = await setup(
      page,
      playwright,
      baseURL,
      lang,
      layoutWidths()[0],
    )
    const item = await post(page, lesson.itemsPath, {
      type: 'reorder',
      payload: layoutPayload(lang),
    })
    const coarse = await page.evaluate(
      () => window.matchMedia('(pointer: coarse)').matches,
    )
    expect(coarse, 'the phone projects have a touch pointer').toBe(phone)

    for (const width of layoutWidths()) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open(`?item=${item.id}`)
      await expect(textOf(page, 2, lang)).toBeVisible()
      await expect(chipsOf(page, 2, lang).getByRole('listitem')).toHaveCount(8)
      await settle(page)
      const at = `${lang} at ${width}`

      const space = {
        inline: await px(page, '--space-inline'),
        group: await px(page, '--space-group'),
        button: await px(page, '--space-button-gap'),
        section: await px(page, '--space-section'),
        border: await px(page, '--border-width'),
        strong: await px(page, '--border-width-strong'),
        focusOffset: await px(page, '--focus-offset'),
        icon: await px(page, '--icon-size'),
        action: await px(page, '--row-action-size'),
        control: await px(page, '--control-height'),
      }

      // the mode radios: one column in every run, the left edges equal, each radio's top below
      // the bottom of the one before it by at least `--space-inline`, the native box inset like
      // text, and the instruction wrapping inside the column
      const modes = modeGroup(page, lang)
      const radios = modes.getByRole('radio')
      await expect(radios).toHaveCount(3)
      const labels = radios.locator('xpath=..')
      const legend = modes.locator('legend')
      const [legendBox, ...labelBoxes] = await Promise.all([
        rectOf(legend),
        ...[0, 1, 2].map((each) => rectOf(labels.nth(each))),
      ])
      const inputBoxes = await Promise.all(
        [0, 1, 2].map((each) => rectOf(radios.nth(each))),
      )
      const column = await rectOf(textOf(page, 1, lang))
      info.annotations.push({
        type: 'measured',
        description: `${at}: form column ${column.width}, radios ${labelBoxes.map((each) => each.width.toFixed(1)).join(' / ')}, in one row ${(labelBoxes.reduce((sum, each) => sum + each.width, 0) + 2 * space.inline).toFixed(1)}`,
      })
      for (let each = 1; each < 3; each++) {
        near(labelBoxes[each].x, labelBoxes[0].x, 0.5)
        expect(
          labelBoxes[each].y - bottom(labelBoxes[each - 1]),
          `${at}: radio ${each} is a gap below radio ${each - 1}`,
        ).toBeGreaterThanOrEqual(space.inline - 1)
      }
      const inset = (space.action - space.icon) / 2
      near(inputBoxes[0].x - legendBox.x, inset, 0.5)
      near(inputBoxes[0].width, space.icon, 0.5)
      near(legendBox.x, column.x, 0.5)
      expect(labelBoxes[0].y).toBeGreaterThanOrEqual(bottom(legendBox) - 1)
      for (const label of labelBoxes)
        expect(label.height).toBeGreaterThanOrEqual(space.action - 0.5)
      for (let a = 0; a < 3; a++)
        for (let b = a + 1; b < 3; b++)
          expect(touches(labelBoxes[a], labelBoxes[b])).toBe(false)
      const instruction = pane(page, lang).getByText(
        copy(lang).items.reorder.mode.hint.words.replace(
          '{{max, number}}',
          '100',
        ),
        { exact: true },
      )
      const instructionBox = await rectOf(instruction)
      expect(right(instructionBox), at).toBeLessThanOrEqual(right(column) + 0.5)
      expect(
        await instruction.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(0)
      // the ring of each radio is complete, stays inside its own label and touches no other
      for (let each = 0; each < 3; each++) {
        const ring = await ringOf(radios.nth(each))
        expect(ring.style).not.toBe('none')
        expect(ring.outline).toBeCloseTo(space.strong, 1)
        expect(ring.offset).toBeCloseTo(space.focusOffset, 1)
        expect(ring.x).toBeGreaterThanOrEqual(0)
        expect(ring.x + ring.width).toBeLessThanOrEqual(width)
        const own = await rectOf(labels.nth(each))
        expect(ring.x).toBeGreaterThanOrEqual(own.x - 0.5)
        expect(ring.x + ring.width).toBeLessThanOrEqual(right(own) + 0.5)
        expect(ring.y).toBeGreaterThanOrEqual(own.y - 0.5)
        expect(ring.y + ring.height).toBeLessThanOrEqual(bottom(own) + 0.5)
        for (let other = 0; other < 3; other++) {
          if (other === each) continue
          expect(touches(ring, await rectOf(labels.nth(other)))).toBe(false)
        }
      }

      for (const number of [1, 2]) {
        const block = entryOf(page, number, lang)
        const area = textOf(page, number, lang)
        const hint = hintOf(page, number, lang)
        const chips = chipsOf(page, number, lang)

        // no container query and no width media query reaches the entry
        expect(await widthRulesOn(block), at).toEqual([])

        // one stacked block: head, text area, units (chips and count), hint field, each
        // `--space-group` under the one before, left edges equal, the text area and the hint
        // input as wide as the block, the chips and the count at most as wide
        const parts = block.locator(':scope > *')
        await expect(parts).toHaveCount(4)
        const [blockBox, headBox, areaWrap, unitsBox, hintWrap] =
          await Promise.all([
            rectOf(block),
            rectOf(parts.nth(0)),
            rectOf(parts.nth(1)),
            rectOf(parts.nth(2)),
            rectOf(parts.nth(3)),
          ])
        const areaBox = await rectOf(area)
        const hintBox = await rectOf(hint)
        near(areaBox.width, blockBox.width)
        near(hintBox.width, blockBox.width)
        for (const box of [headBox, areaWrap, unitsBox, hintWrap])
          near(box.x, blockBox.x, 0.5)
        near(areaBox.x, blockBox.x, 0.5)
        near(hintBox.x, blockBox.x, 0.5)
        near(areaWrap.y - bottom(headBox), space.group, 1.5)
        near(unitsBox.y - bottom(areaWrap), space.group, 1.5)
        near(hintWrap.y - bottom(unitsBox), space.group, 1.5)
        const chipsBox = await rectOf(chips)
        const countBox = await rectOf(parts.nth(2).locator(':scope > p'))
        expect(chipsBox.width).toBeLessThanOrEqual(blockBox.width + 0.5)
        expect(countBox.width).toBeLessThanOrEqual(blockBox.width + 0.5)
        near(chipsBox.x, blockBox.x, 0.5)
        near(countBox.x, blockBox.x, 0.5)

        // the chips: one wrapping row, `--space-inline` between chips on a line and between
        // lines, every chip's right edge inside the list's box; no count of lines is asserted
        const gaps = await chips.evaluate((el) => ({
          column: parseFloat(getComputedStyle(el).columnGap),
          row: parseFloat(getComputedStyle(el).rowGap),
        }))
        expect(gaps.column).toBeCloseTo(space.inline, 1)
        expect(gaps.row).toBeCloseTo(space.inline, 1)
        const items = chips.getByRole('listitem')
        const chipBoxes = await Promise.all(
          Array.from({ length: await items.count() }, (_, each) =>
            rectOf(items.nth(each)),
          ),
        )
        for (const [each, box] of chipBoxes.entries()) {
          expect(right(box), `${at} chip ${each}`).toBeLessThanOrEqual(
            right(chipsBox) + 0.5,
          )
          expect(box.x).toBeGreaterThanOrEqual(chipsBox.x - 0.5)
          if (each === 0) continue
          const before = chipBoxes[each - 1]
          if (Math.abs(before.y - box.y) < 1) {
            near(box.x - right(before), space.inline, 0.5)
          } else {
            expect(box.y).toBeGreaterThanOrEqual(
              bottom(before) + space.inline - 1,
            )
          }
        }
        if (number === 1) {
          // the word of 100 letters wraps inside its own chip
          const long = items.nth(1)
          await expect(long).toHaveCSS('overflow-wrap', 'anywhere')
          expect(
            await long.evaluate((el) => el.scrollWidth - el.clientWidth),
          ).toBeLessThanOrEqual(0)
          expect(chipBoxes[1].width).toBeLessThanOrEqual(chipsBox.width + 0.5)
          await expect(long).toHaveText(hundred(lang))
        }

        // the head: the heading and the three word buttons; it wraps under the heading by the
        // same rule, and the buttons are a control high and apart
        const heading = block.getByRole('heading', { level: 3 })
        const head = parts.nth(0)
        const buttons = head.getByRole('button')
        await expect(buttons).toHaveCount(3)
        const headingBox = await rectOf(heading)
        const actionsBox = await rectOf(buttons.first().locator('xpath=..'))
        const headGap = await head.evaluate((el) => ({
          column: parseFloat(getComputedStyle(el).columnGap),
          row: parseFloat(getComputedStyle(el).rowGap),
        }))
        const headNeeds = headingBox.width + headGap.column + actionsBox.width
        if (Math.abs(headNeeds - headBox.width) > 1) {
          expect(
            actionsBox.y >= bottom(headingBox) - 1,
            `${at} entry ${number}: the head wraps by the rule`,
          ).toBe(headNeeds > headBox.width)
        }
        if (actionsBox.y >= bottom(headingBox) - 1)
          expect(actionsBox.y - bottom(headingBox)).toBeGreaterThanOrEqual(
            headGap.row - 1,
          )
        const buttonBoxes = await Promise.all(
          [0, 1, 2].map((each) => rectOf(buttons.nth(each))),
        )
        for (const [each, box] of buttonBoxes.entries()) {
          expect(box.height).toBeGreaterThanOrEqual(
            (coarse ? space.control : space.action) - 0.5,
          )
          expect(bottom(box)).toBeLessThanOrEqual(areaBox.y - 1)
          if (each === 0) continue
          const before = buttonBoxes[each - 1]
          if (Math.abs(centreY(before) - centreY(box)) < 2)
            near(box.x - right(before), space.button)
          else
            expect(box.y - bottom(before)).toBeGreaterThanOrEqual(
              space.inline - 1,
            )
        }

        // the focus ring of a button, of the text area and of the hint input is complete and
        // touches no neighbour; a focus may scroll the page, so the neighbours are read again
        // after each focus
        const live = async () => ({
          buttons: await Promise.all(
            [0, 1, 2].map((each) => rectOf(buttons.nth(each))),
          ),
          area: await rectOf(area),
          chips: await rectOf(chips),
        })
        for (const each of [0, 1, 2]) {
          // a disabled button takes no focus: "Up" of the first and "Down" of the last entry
          if (await buttons.nth(each).isDisabled()) continue
          const ring = await ringOf(buttons.nth(each))
          const near = await live()
          expect(ring.style).not.toBe('none')
          expect(ring.outline).toBeCloseTo(space.strong, 1)
          expect(ring.offset).toBeCloseTo(space.focusOffset, 1)
          expect(ring.x).toBeGreaterThanOrEqual(0)
          expect(ring.x + ring.width).toBeLessThanOrEqual(width)
          expect(ring.x).toBeLessThanOrEqual(near.buttons[each].x)
          expect(
            touches(ring, near.area),
            `${at}: a button ring and the text`,
          ).toBe(false)
          for (const [other, otherBox] of near.buttons.entries()) {
            if (other !== each) expect(touches(ring, otherBox)).toBe(false)
          }
        }
        const areaRing = await ringOf(area)
        const afterArea = await live()
        expect(areaRing.style).not.toBe('none')
        expect(areaRing.outline).toBeCloseTo(space.strong, 1)
        expect(areaRing.offset).toBeCloseTo(space.focusOffset, 1)
        expect(areaRing.x).toBeGreaterThanOrEqual(0)
        expect(areaRing.x + areaRing.width).toBeLessThanOrEqual(width)
        for (const box of afterArea.buttons)
          expect(touches(areaRing, box)).toBe(false)
        expect(touches(areaRing, afterArea.chips)).toBe(false)
        const hintRing = await ringOf(hint)
        const afterHint = await live()
        expect(touches(hintRing, afterHint.area)).toBe(false)
        expect(touches(hintRing, afterHint.chips)).toBe(false)

        // the 100-letter word wraps inside the text area
        if (number === 1) {
          expect(
            await area.evaluate((el) => el.scrollWidth - el.clientWidth),
          ).toBeLessThanOrEqual(0)
        }
      }

      // entries are told apart by a `--color-divider` top edge and `--space-section` of
      // padding, the first has none
      const first = entryOf(page, 1, lang).locator('xpath=..')
      const second = entryOf(page, 2, lang).locator('xpath=..')
      await expect(first).toHaveCSS('border-top-width', '0px')
      await expect(second).toHaveCSS('border-top-width', `${space.border}px`)
      await expect(second).toHaveCSS(
        'border-top-color',
        await resolved(page, 'border-top-color', 'var(--color-divider)'),
      )
      await expect(second).toHaveCSS('padding-top', `${space.section}px`)

      await noSideScroll(page)
    }
  })
}

// ---- The keys (R2-S18, R2-S20) ----

test('[web-item-reorder/R2-S18] The mode radios change by key, and focus stays on the checked radio', async ({
  page,
  playwright,
  baseURL,
  browserName,
}) => {
  test.skip(phone, 'a desktop run: the keys')
  test.skip(
    browserName === 'webkit',
    'Tab and Shift+Tab into a radio group differ in WebKit',
  )
  // given the item of R2-S13
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'reorder',
    payload: {
      mode: 'words',
      entries: [
        { units: ['I', 'like', 'green', 'apples'] },
        { units: ['cat', 'dog'] },
      ],
    },
  })
  await lesson.open(`?item=${item.id}`)
  await expect(modeRadio(page, 'words')).toBeChecked()
  const tab = tabKey(browserName)
  const sent = recordRequests(page)
  await page.evaluate(() => {
    const w = window as unknown as { changes: string[] }
    w.changes = []
    document.addEventListener(
      'change',
      (event) => {
        const input = event.target as HTMLInputElement
        if (input.type === 'radio')
          w.changes.push(input.labels?.[0]?.textContent ?? '')
      },
      true,
    )
  })
  const changes = () =>
    page.evaluate(() => (window as unknown as { changes: string[] }).changes)
  const status = pane(page)
    .getByRole('group', { name: en.items.reorder.label, exact: true })
    .getByRole('status')

  // when the teacher presses Tab from the Title field to the mode group
  await pane(page)
    .getByRole('textbox', { name: en.items.editor.titleLabel })
    .focus()
  await page.keyboard.press(tab)

  // then the group is one Tab stop: the checked radio, "Words"
  await expect(modeRadio(page, 'words')).toBeFocused()

  // and the first ArrowDown checks "Sentences", the second "Letters", each change once and the
  // focus on the radio just checked
  await page.keyboard.press('ArrowDown')
  await expect(modeRadio(page, 'sentences')).toBeChecked()
  await expect(modeRadio(page, 'sentences')).toBeFocused()
  expect(await changes()).toEqual([en.items.reorder.mode.sentences])
  await expect(status).toHaveText('')
  await page.keyboard.press('ArrowDown')
  await expect(modeRadio(page, 'letters')).toBeChecked()
  await expect(modeRadio(page, 'letters')).toBeFocused()
  expect(await changes()).toEqual([
    en.items.reorder.mode.sentences,
    en.items.reorder.mode.letters,
  ])
  // the status reads "Entry 1 does not fit this mode." once, after the change to Letters only
  await expect(status).toHaveText('Entry 1 does not fit this mode.')
  await expect(
    pane(page).getByText('Entry 1 does not fit this mode.'),
  ).toHaveCount(2) // the visible line and the status region

  // and ArrowUp checks "Sentences" again
  await page.keyboard.press('ArrowUp')
  await expect(modeRadio(page, 'sentences')).toBeChecked()
  await expect(modeRadio(page, 'sentences')).toBeFocused()
  expect(await changes()).toHaveLength(3)

  // and Tab leaves the group to "Down: Entry 1" ("Up: Entry 1" is disabled)
  await expect(wordButton(page, 'up', 1)).toBeDisabled()
  await page.keyboard.press(tab)
  await expect(wordButton(page, 'down', 1)).toBeFocused()

  // and Space on a focused unchecked radio checks it as a click does
  await modeRadio(page, 'letters').focus()
  await expect(modeRadio(page, 'letters')).not.toBeChecked()
  await page.keyboard.press('Space')
  await expect(modeRadio(page, 'letters')).toBeChecked()
  await expect(modeRadio(page, 'letters')).toBeFocused()
  expect((await changes()).at(-1)).toBe(en.items.reorder.mode.letters)
  expect(await changes()).toHaveLength(4)
  expect(writes(sent)).toEqual([])
})

test('[web-item-reorder/R2-S20] "Remove entry" asks first, and each way out of the dialog puts focus on a named control', async ({
  page,
  playwright,
  baseURL,
  browserName,
}) => {
  test.skip(phone, 'a desktop run: the keys')
  test.skip(browserName === 'webkit', 'the dialog keys differ in WebKit')
  // given a saved item with the entries A, B, C and D
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'reorder',
    payload: {
      mode: 'words',
      entries: ['A', 'B', 'C', 'D'].map((letter) => ({
        units: [`${letter}1`, `${letter}2`],
        hint: `Hint ${letter}`,
      })),
    },
  })
  await lesson.open(`?item=${item.id}`)
  await expect(textOf(page, 4)).toHaveValue('D1 D2')
  const sent = recordRequests(page)
  const dialog = page.getByRole('dialog', {
    name: name(en.items.reorder.removeDialog.title, { number: 2 }),
  })
  const opener = removeButton(page, 2)
  const same = async () => {
    for (const [at, letter] of ['A', 'B', 'C', 'D'].entries()) {
      await expect(textOf(page, at + 1)).toHaveValue(`${letter}1 ${letter}2`)
      await expect(hintOf(page, at + 1)).toHaveValue(`Hint ${letter}`)
    }
    await expect(
      pane(page).getByRole('heading', { level: 3, name: /^Entry \d$/ }),
    ).toHaveCount(4)
    await expect(
      pane(page).getByText(en.items.editor.note.unsaved, { exact: true }),
    ).toHaveCount(0)
  }

  // when the teacher presses "Remove entry 2"
  await opener.click()

  // then the modal dialog opens with the text, "Keep entry" first and focused, then the danger
  // "Remove entry"; nothing is removed and no request is sent
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByText(name(en.items.reorder.removeDialog.body, { number: 2 })),
  ).toBeVisible()
  await expect(dialog.getByText('This cannot be undone.')).toHaveCount(0)
  const keep = dialog.getByRole('button', {
    name: en.items.reorder.removeDialog.cancel,
    exact: true,
  })
  const confirm = dialog.getByRole('button', {
    name: en.items.reorder.removeDialog.confirm,
    exact: true,
  })
  await expect(keep).toBeFocused()
  const order = await dialog
    .getByRole('button')
    .evaluateAll((all) => all.map((el) => el.textContent ?? ''))
  expect(order.indexOf(en.items.reorder.removeDialog.cancel)).toBeLessThan(
    order.indexOf(en.items.reorder.removeDialog.confirm),
  )
  await page.keyboard.press(tabKey(browserName))
  await expect(confirm).toBeFocused()
  // the dialog's confirm is the only danger look; the entry's own button stays a muted word
  expect(
    await confirm.evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toBe(
    await opener.evaluate((el) => getComputedStyle(el).backgroundColor),
  )
  expect(await opener.evaluate((el) => getComputedStyle(el).color)).toBe(
    await wordButton(page, 'up', 2).evaluate(
      (el) => getComputedStyle(el).color,
    ),
  )
  await same()

  // and "Keep entry" closes it with the entry unchanged and focus back on "Remove entry 2"
  await keep.click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
  await same()

  // and Escape closes it the same way
  await opener.click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
  await same()

  // and the dialog's close button closes it the same way
  await opener.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: en.ui.closeDialog }).click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
  await same()
  expect(sent.map((request) => request.url())).toEqual([])
})

// ---- The limits the client does not check, and the sticky footer (R2-S33, R2-S34) ----

for (const [label, letter] of [
  ['latin', 'h'],
  ['cyrillic', 'я'],
] as const) {
  test(`[web-item-reorder/R2-S33] A limit the client does not check comes back from the real backend (${label})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open with the text and a hint of 101 letters
    const lesson = await setup(page, playwright, baseURL)
    await lesson.open()
    await pickReorder(page)
    await textOf(page, 1).fill(sentence)
    const longHint = letter.repeat(101)
    await hintOf(page, 1).fill(longHint)
    await expect(hintOf(page, 1)).not.toHaveAttribute('maxlength')
    await expect(hintOf(page, 1)).toHaveValue(longHint)
    const sent = recordRequests(page)

    // when the teacher presses "Save"
    const [response] = await Promise.all([
      postItem(page),
      saveButton(page).click(),
    ])

    // then the check found no error: one POST was sent, answered 400 VALIDATION_FAILED
    expect(response.status()).toBe(400)
    expect(writes(sent)).toHaveLength(1)
    const body = JSON.stringify(await response.json())
    expect(body).toContain('VALIDATION_FAILED')
    expect(body).toContain('TOO_LONG')

    // and the message shows under the hint input, which is marked and focused, the typed text
    // and the hint stay, and no footer banner is shown
    const found = await expectMessage(
      hintOf(page, 1),
      en.items.reorder.errors.hint.TOO_LONG.replace('{{max, number}}', '100'),
    )
    await expect(hintOf(page, 1)).toBeFocused()
    await expect(hintOf(page, 1)).toHaveValue(longHint)
    await expect(textOf(page, 1)).toHaveValue(sentence)
    await expect(pane(page).getByRole('alert')).toHaveCount(0)
    await expect(page).toHaveURL(/\?item=new$/)

    // and the page has no side scroll, the message wraps inside its block, and the focused
    // field is clear of the footer and of the tab bar
    await noSideScroll(page)
    expect(found.clipped).toBeLessThanOrEqual(0)
    expect(found.right).toBeLessThanOrEqual(page.viewportSize()!.width)
    await expectClear(page, hintOf(page, 1))
  })
}

test('[web-item-reorder/R2-S34] Twenty-five blank entries keep the footer reachable', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a draft brought to 25 entries by "Add entry" with every text blank
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickReorder(page)
  for (let count = 1; count < 25; count++) await addEntry(page).click()
  await expect(
    pane(page).getByRole('heading', { level: 3, name: /^Entry \d+$/ }),
  ).toHaveCount(25)
  await expect(pane(page).getByText('Entries: 25 of 25')).toBeVisible()
  await expect(addEntry(page)).toBeDisabled()
  const sent = recordRequests(page)

  // when the teacher presses "Save"
  await saveButton(page).click()

  // then 25 messages stand under the 25 text areas, no banner, focus on the text area of entry
  // 1, no request
  await expect(
    pane(page).getByText(en.items.reorder.errors.units.REQUIRED, {
      exact: true,
    }),
  ).toHaveCount(25)
  await expect(pane(page).locator('[aria-invalid="true"]')).toHaveCount(25)
  await expect(pane(page).getByRole('alert')).toHaveCount(0)
  await expect(textOf(page, 1)).toBeFocused()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])

  // and the page has no side scroll, the footer keeps its place in the window and the focused
  // field is clear of it and of the tab bar
  await noSideScroll(page)
  await expect(saveButton(page)).toBeInViewport({ ratio: 1 })
  expect(await notHidden(saveButton(page))).toBe(true)
  const footer = (await pane(page).locator('footer').boundingBox())!
  const viewport = page.viewportSize()!
  expect(footer.y).toBeGreaterThanOrEqual(0)
  expect(footer.y + footer.height).toBeLessThanOrEqual(viewport.height)
  await expect(textOf(page, 1)).toBeInViewport({ ratio: 1 })
  await expectClear(page, textOf(page, 1))
  // the last text area scrolled to is clear of both too
  const last = textOf(page, 25)
  await last.scrollIntoViewIfNeeded()
  await last.focus()
  await expect(last).toBeInViewport({ ratio: 1 })
  await expectClear(page, last)
})

test('[web-item-reorder/R2-S34] 200 units in eight entries are accepted by the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a draft in the mode letters with eight entries of 25 letters "a" to "y"
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickReorder(page)
  await modeRadio(page, 'letters').check()
  for (let count = 1; count < 8; count++) await addEntry(page).click()
  const letters = 'abcdefghijklmnopqrstuvwxy'
  for (let number = 1; number <= 8; number++)
    await textOf(page, number).fill(letters)
  await expect(
    pane(page).getByText('Units in all entries: 200 of 200'),
  ).toBeVisible()
  const sent = recordRequests(page)

  // when the teacher presses "Save"
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then one POST is sent and answered 201, the counter reads 200 of 200 and the saved item
  // shows eight entries of 25 chips with the count "25 of 25 units"
  expect(response.status()).toBe(201)
  expect(writes(sent)).toHaveLength(1)
  const created = (await response.json()) as { id: string | number }
  await expect(page).toHaveURL(new RegExp(`\\?item=${created.id}$`))
  await expect(
    pane(page).getByText('Units in all entries: 200 of 200'),
  ).toBeVisible()
  await expect(
    pane(page).getByText(en.items.editor.note.saved, { exact: true }),
  ).toBeVisible()
  for (let number = 1; number <= 8; number++) {
    await expect(chipsOf(page, number).getByRole('listitem')).toHaveCount(25)
    await expect(
      entryOf(page, number).getByText('25 of 25 units'),
    ).toBeVisible()
  }
  expect(posts200(writes(sent)[0])).toBe(200)
})

// The number of units in a POST's body.
function posts200(request: Request) {
  const body = request.postDataJSON() as {
    payload: { entries: { units: string[] }[] }
  }
  return body.payload.entries.reduce(
    (sum, entry) => sum + entry.units.length,
    0,
  )
}
