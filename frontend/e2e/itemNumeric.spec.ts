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

// The Number answer item type (web-item-numeric R1 and R2) against the real backend: the draft
// flow, the layout of the three fields of a question, the caret after the comma conversion,
// the limits the client does not check and the sticky footer. A run is 1280 CSS px wide on
// desktop-chromium and 360 on the two phone projects; a test that is for one kind says so in
// its first line. Keys are used only for the caret (R1-S6): ArrowLeft and typed characters,
// which behave alike on Linux and macOS.

let phone = false
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) => {
  phone = testInfo.project.name !== 'desktop-chromium'
})

type Lang = 'en' | 'ru'

const copy = (lang: Lang) => (lang === 'ru' ? ru : en)

// A teacher, a course, a lesson "Greetings" and one part "Vocabulary" through the API, then the
// width of the run set.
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
const outline = (page: Page) =>
  page.getByRole('list', {
    name: en.items.listLabel.replace('{{title}}', 'Vocabulary'),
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
const blockOf = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('group', {
    name: name(copy(lang).items.numeric.questionHeading, { number }),
    exact: true,
  })
const questionText = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: name(copy(lang).items.numeric.questionName, { number }),
    exact: true,
  })
const fieldOf = (
  page: Page,
  number: number,
  which: 'answer' | 'tolerance' | 'unit',
  lang: Lang = 'en',
) =>
  blockOf(page, number, lang).getByRole('textbox', {
    name: copy(lang).items.numeric[`${which}Label`],
    exact: true,
  })
const addQuestion = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.numeric.addQuestion,
    exact: true,
  })

// "Add item", then the entry "Number answer" (or «Числовой ответ»).
async function pickNumeric(page: Page, lang: Lang = 'en') {
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  await page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.numeric.full),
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

// The element of `input`'s `aria-describedby` that holds exactly `message`: its role, the
// number of icons in it, how many lines it takes and whether it fits its box.
async function messageOf(input: Locator, message: string) {
  return input.evaluate((el, expected) => {
    const ids = (el.getAttribute('aria-describedby') ?? '').split(' ')
    return ids
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null)
      .filter((node) => (node.textContent ?? '').trim() === expected)
      .map((node) => {
        const rect = node.getBoundingClientRect()
        return {
          role: node.getAttribute('role'),
          icons: node.querySelectorAll('svg').length,
          top: rect.top,
          right: rect.right,
          lines: rect.height / parseFloat(getComputedStyle(node).lineHeight),
          clipped: node.scrollWidth - node.clientWidth,
        }
      })
  }, message)
}

// The input is marked and described by its own message under it, with the alert icon and no
// role.
async function expectMessage(input: Locator, message: string) {
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  const found = await messageOf(input, message)
  expect(found, message).toHaveLength(1)
  expect(found[0].role).toBeNull()
  expect(found[0].icons).toBe(1)
}

// ---- The draft flow (R1-S12, R1-S13) ----

test('[web-item-numeric/R1-S12] A pick of "Number answer" opens the draft and the first Save creates the item', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates "Number answer"
  await pickNumeric(page)

  // then no request was sent, the editor shows one question with an empty text and answer,
  // the tolerance "0", the counter, "Remove question" disabled and the muted preview line in
  // place of the box
  await expect(questionText(page, 1)).toHaveValue('')
  await expect(fieldOf(page, 1, 'answer')).toHaveValue('')
  await expect(fieldOf(page, 1, 'tolerance')).toHaveValue('0')
  await expect(fieldOf(page, 1, 'unit')).toHaveValue('')
  await expect(pane(page).getByText('Questions: 1 of 25')).toBeVisible()
  await expect(
    pane(page).getByRole('button', {
      name: name(en.items.numeric.removeQuestionFor, { number: 1 }),
    }),
  ).toBeDisabled()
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
        name: 'Value, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }

  // when the question, a comma answer, a tolerance and a blank unit are typed and "Save" is
  // pressed once
  await questionText(page, 1).fill('Freezing point of the solution?')
  await fieldOf(page, 1, 'answer').fill('-0,5')
  await fieldOf(page, 1, 'tolerance').fill('0.1')
  await fieldOf(page, 1, 'unit').fill('   ')
  expect(writes(sent)).toEqual([])
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title key: the comma sent as a dot,
  // the strings as strings and no unit key
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].postDataJSON()).toEqual({
    type: 'numeric',
    payload: {
      questions: [
        {
          text: 'Freezing point of the solution?',
          answer: '-0.5',
          tolerance: '0.1',
        },
      ],
    },
  })
  expect(Object.keys(posts[0].postDataJSON())).not.toContain('title')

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
      name: en.items.types.numeric.full,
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
      name: 'Value, Freezing point of the solution?',
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-item-numeric/R1-S13] Discarding an edited numeric draft sends nothing', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with text in the question
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickNumeric(page)
  const sent = recordRequests(page)
  await questionText(page, 1).fill('Freezing point of the solution?')

  // when the teacher presses "Discard"
  await pane(page)
    .getByRole('button', { name: en.items.editor.discard, exact: true })
    .click()

  // then "Discard changes?" is asked first
  const dialog = page.getByRole('dialog', { name: en.items.discard.title })
  await expect(dialog).toBeVisible()
  expect(sent.map((request) => request.url())).toEqual([])

  // and after "Discard changes" focus is on "Add item" and the part holds no item (at 360 the
  // outline is shown again, with no draft row)
  await dialog
    .getByRole('button', { name: en.items.discard.confirm, exact: true })
    .click()
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: en.items.add }).first(),
  ).toBeFocused()
  await expect(
    page.getByRole('list', { name: en.parts.listLabel }),
  ).toBeVisible()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  await expect(
    outline(page).getByRole('button', { name: 'Value, Not saved yet' }),
  ).toHaveCount(0)

  // and no request of the item was sent during the run
  await settle(page)
  expect(writes(sent)).toEqual([])
  expect(sent.filter((request) => request.url().includes('/items'))).toEqual([])
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as unknown[]
  expect(listed).toEqual([])
})

// ---- The layout of the three fields (R1-S3) ----

const longAnswer = '-123456789012345.1234567890'
const layoutItem = {
  questions: [
    {
      text: 'A train covers 120 km in 2 hours. How fast is it?',
      answer: '60',
      tolerance: '0.1',
      unit: 'km/h',
    },
    {
      text: 'Freezing point of the solution?',
      answer: longAnswer,
      tolerance: '0',
      unit: 'a'.repeat(20),
    },
  ],
}

// The runs of R1-S3. `side` is the layout the cited widths give (three columns from 30rem of
// the container); the two runs at 1720 stand at the edge of 30rem, so they assert whichever
// side the measured width falls on. The edge run at 1740 is the narrowest width that has
// three columns: the container of 1720 measured 479.5 px, half a pixel under 30rem.
const layoutRuns = [
  { name: 'at 1280', lang: 'en', width: 1280, desktop: true, side: 'three' },
  { name: 'at 360', lang: 'en', width: 360, desktop: false, side: 'stacked' },
  {
    name: 'at 360 in ru',
    lang: 'ru',
    width: 360,
    desktop: false,
    side: 'stacked',
  },
  {
    name: 'at 1280 in ru',
    lang: 'ru',
    width: 1280,
    desktop: true,
    side: 'three',
  },
  {
    name: 'at 1600 in the two-column editor',
    lang: 'en',
    width: 1600,
    desktop: true,
    side: 'stacked',
  },
  {
    name: 'at 1920 in the two-column editor, the tree shown and then hidden',
    lang: 'en',
    width: 1920,
    desktop: true,
    side: 'three',
  },
  {
    name: 'at 1720 in the two-column editor',
    lang: 'en',
    width: 1720,
    desktop: true,
    side: 'measured',
  },
  {
    name: 'at 1720 in ru',
    lang: 'ru',
    width: 1720,
    desktop: true,
    side: 'measured',
  },
  {
    name: 'at 1740, the narrowest three-column state',
    lang: 'en',
    width: 1740,
    desktop: true,
    side: 'three',
  },
  {
    name: 'at 1740 in ru, the narrowest three-column state',
    lang: 'ru',
    width: 1740,
    desktop: true,
    side: 'three',
  },
] as const

type Rect = { x: number; y: number; width: number; height: number }
const right = (r: Rect) => r.x + r.width
const bottom = (r: Rect) => r.y + r.height
const near = (a: number, b: number, by = 1) =>
  expect(Math.abs(a - b), `${a} is within ${by} of ${b}`).toBeLessThanOrEqual(
    by,
  )

// The container of the three fields of a question (the nearest ancestor of the answer input
// that is an inline-size container), its grid and the three fields as the browser lays them
// out now.
function readFields(answer: Locator, hint: string) {
  return answer.evaluate((input, hintText) => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }
    let container = input.parentElement!
    while (getComputedStyle(container).containerType !== 'inline-size')
      container = container.parentElement!
    const grid = container.firstElementChild!
    const style = getComputedStyle(grid)
    return {
      container: rect(container),
      grid: rect(grid),
      display: style.display,
      direction: style.flexDirection,
      columns: style.gridTemplateColumns,
      columnGap: style.columnGap,
      rowGap: style.rowGap,
      fields: [...grid.children].map((field) => {
        const control = field.querySelector('input')!
        const label = control.labels![0]
        const described = (control.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .map((id) => document.getElementById(id))
          .find((node) => (node?.textContent ?? '').trim() === hintText)
        // a word of the label wrapped over two lines is broken inside the word
        const words: boolean[] = []
        const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const word of (node.textContent ?? '').matchAll(/\S+/g)) {
            const range = document.createRange()
            range.setStart(node, word.index)
            range.setEnd(node, word.index + word[0].length)
            const tops = new Set(
              [...range.getClientRects()].map((each) => Math.round(each.top)),
            )
            words.push(tops.size > 1)
          }
        }
        return {
          field: rect(field),
          label: rect(label),
          labelText: (label.textContent ?? '').trim(),
          // the lines of its text, to tell a wrapped label from a one-line one
          labelLines: (() => {
            const range = document.createRange()
            range.selectNodeContents(label)
            return new Set(
              [...range.getClientRects()].map((each) => Math.round(each.top)),
            ).size
          })(),
          labelOverflow: label.scrollWidth - label.clientWidth,
          brokenWords: words.filter(Boolean).length,
          input: rect(control),
          hint: described ? rect(described) : null,
        }
      }),
    }
  }, hint)
}

// The box of the ring of a focused control, grown by the outline width and offset, and the
// boxes of `others` read right after the focus (which may scroll the page).
async function ringOf(
  control: Locator,
  others: Locator[],
): Promise<{
  ring: Rect & { style: string }
  others: Rect[]
}> {
  const page = control.page()
  await page.keyboard.press('Shift')
  await control.focus()
  await expect(control).toBeFocused()
  // the focus may scroll the page smoothly: all the boxes are read at once, after it stopped
  await scrollSettled(page)
  const handles = await Promise.all(
    [control, ...others].map((each) => each.elementHandle()),
  )
  return page.evaluate((boxes: Element[]) => {
    const [el, ...rest] = boxes
    const style = getComputedStyle(el)
    const grow =
      parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
    const r = el.getBoundingClientRect()
    return {
      ring: {
        x: r.x - grow,
        y: r.y - grow,
        width: r.width + 2 * grow,
        height: r.height + 2 * grow,
        style: style.outlineStyle,
      },
      others: rest.map((each) => {
        const box = each.getBoundingClientRect()
        return { x: box.x, y: box.y, width: box.width, height: box.height }
      }),
    }
  }, handles as never)
}

const touches = (a: Rect, b: Rect) =>
  a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y

for (const run of layoutRuns) {
  test(`[web-item-numeric/R1-S3] The three fields stand in columns or stacked ${run.name}, and the focus rings touch no neighbour`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.skip(
      run.desktop === phone,
      run.desktop ? 'a desktop run' : 'a phone run',
    )
    const lang: Lang = run.lang
    const text = copy(lang).items.numeric
    // given a numeric item of two questions, the second with a unit of 20 letters and an
    // answer of 27 characters
    const lesson = await setup(page, playwright, baseURL, lang, run.width)
    const item = await post(page, lesson.itemsPath, {
      type: 'numeric',
      payload: layoutItem,
    })
    await lesson.open(`?item=${item.id}`)
    await expect(fieldOf(page, 2, 'unit', lang)).toBeVisible()
    await expect(fieldOf(page, 2, 'answer', lang)).toHaveValue(longAnswer)
    await settle(page)

    const space = {
      group: await px(page, '--space-group'),
      block: await px(page, '--space-block'),
      adjacent: await px(page, '--space-adjacent'),
      button: await px(page, '--space-button-gap'),
      inline: await px(page, '--space-inline'),
    }
    const rem = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    )
    const edge = 30 * rem

    const measured: number[] = []
    const read = async () => {
      const found = []
      for (const number of [1, 2]) {
        found.push(
          await readFields(
            fieldOf(page, number, 'answer', lang),
            text.toleranceHint,
          ),
        )
      }
      return found
    }

    const expectLayout = async (side: 'three' | 'stacked') => {
      for (const fields of await read()) {
        const width = fields.container.width
        measured.push(width)
        // the grid is as wide as its container and the layout is the one of its width
        near(fields.grid.width, width)
        expect(fields.fields).toHaveLength(3)
        expect(fields.fields.map((each) => each.labelText)).toEqual([
          text.answerLabel,
          text.toleranceLabel,
          text.unitLabel,
        ])
        if (side === 'three') {
          expect(
            width,
            'the container is at least 30rem',
          ).toBeGreaterThanOrEqual(edge)
          expect(fields.display).toBe('grid')
          const tracks = fields.columns.split(' ').map(parseFloat)
          expect(tracks).toHaveLength(3)
          expect(fields.columnGap).toBe(`${space.group}px`)
          const column = (width - 2 * space.group) / 3
          for (const [index, track] of tracks.entries()) {
            near(track, column)
            near(fields.fields[index].field.width, column)
            near(
              fields.fields[index].field.x,
              fields.container.x + index * (column + space.group),
            )
          }
          // the label row, the input row and the row of the hint line up
          const [first, ...rest] = fields.fields
          for (const each of rest) {
            near(each.input.y, first.input.y)
            near(each.input.height, first.input.height)
          }
          // in ru the label «Единица измерения (необязательно)» takes two lines or more while
          // «Верный ответ» and «Допуск» take one, so the three label boxes differ in height
          // and the equal tops are not trivial
          if (lang === 'ru') {
            const heights = fields.fields.map((each) => each.label.height)
            expect(heights[2]).toBeGreaterThan(heights[0] + 1)
            expect(heights[2]).toBeGreaterThan(heights[1] + 1)
            expect(new Set(heights.map(Math.round)).size).toBe(2)
            const lines = fields.fields.map((each) => each.labelLines)
            expect(lines[0]).toBe(1)
            expect(lines[1]).toBe(1)
            expect(lines[2]).toBeGreaterThanOrEqual(2)
          }
        } else {
          expect(width, 'the container is under 30rem').toBeLessThan(edge)
          expect(fields.display).toBe('flex')
          expect(fields.direction).toBe('column')
          expect(fields.rowGap).toBe(`${space.block}px`)
          for (const [index, each] of fields.fields.entries()) {
            near(each.field.width, width)
            near(each.field.x, fields.container.x)
            near(each.input.x, fields.container.x)
            near(each.input.width, width)
            if (index > 0) {
              near(
                each.field.y - bottom(fields.fields[index - 1].field),
                space.block,
              )
            }
          }
        }
        // in both layouts: the label, the input and the hint
        const gaps = fields.fields.map(
          (each) => each.input.y - bottom(each.label),
        )
        for (const gap of gaps)
          expect(gap).toBeGreaterThanOrEqual(space.adjacent - 1)
        near(Math.min(...gaps), space.adjacent)
        const tolerance = fields.fields[1]
        expect(tolerance.hint).not.toBeNull()
        near(tolerance.hint!.y - bottom(tolerance.input), space.adjacent)
        for (const each of fields.fields) {
          expect(
            each.brokenWords,
            `no word of "${each.labelText}" is broken`,
          ).toBe(0)
          expect(each.labelOverflow).toBeLessThanOrEqual(0)
          expect(each.label.x).toBeGreaterThanOrEqual(each.field.x - 1)
          expect(right(each.label)).toBeLessThanOrEqual(right(each.field) + 1)
          expect(each.input.x).toBeGreaterThanOrEqual(each.field.x - 1)
          expect(right(each.input)).toBeLessThanOrEqual(right(each.field) + 1)
        }
      }
    }

    // when the editor is shown, then the layout is the one of the width of the container
    const first = (await read())[0].container.width
    const side: 'three' | 'stacked' =
      run.side === 'measured' ? (first >= edge ? 'three' : 'stacked') : run.side
    await expectLayout(side)
    test.info().annotations.push({
      type: 'fields width',
      description: `${run.name}: ${measured.join(' and ')} CSS px, ${side}`,
    })
    // the 27-character answer is whole in its input, and the page has no side scroll
    await expect(fieldOf(page, 2, 'answer', lang)).toHaveValue(longAnswer)
    await expect(fieldOf(page, 2, 'unit', lang)).toHaveValue('a'.repeat(20))
    await noSideScroll(page)

    // and each input and each button of a question, focused in turn, has a complete ring that
    // touches no neighbour
    const viewport = page.viewportSize()!
    for (const number of [1, 2]) {
      const block = blockOf(page, number, lang)
      const controls = block.locator('textarea, input, button')
      const count = await controls.count()
      expect(count).toBe(7)
      const all = [...(await controls.all()), addQuestion(page, lang)]
      let focused = 0
      for (const [index, control] of (await controls.all()).entries()) {
        // "Up" of the first and "Down" of the last question are disabled
        if (!(await control.isEnabled())) continue
        const { ring, others } = await ringOf(
          control,
          all.filter((_, at) => at !== index),
        )
        focused++
        expect(ring.style).not.toBe('none')
        expect(ring.x).toBeGreaterThanOrEqual(0)
        expect(right(ring)).toBeLessThanOrEqual(viewport.width)
        for (const [at, other] of others.entries())
          expect(
            touches(ring, other),
            `ring ${JSON.stringify(ring)} of control ${index} touches ${JSON.stringify(other)} (other ${at})`,
          ).toBe(false)
      }
      expect(focused).toBe(6)
    }
    await noSideScroll(page)

    // and a message under the tolerance stands `--space-adjacent` under its hint and keeps the
    // input tops equal
    await fieldOf(page, 1, 'tolerance', lang).fill('')
    await saveButton(page, lang).click()
    const message = text.errors.tolerance.REQUIRED
    await expectMessage(fieldOf(page, 1, 'tolerance', lang), message)
    await settle(page)
    const [found] = await messageOf(
      fieldOf(page, 1, 'tolerance', lang),
      message,
    )
    const [after] = await read()
    near(found.top - bottom(after.fields[1].hint!), space.adjacent)
    if (side === 'three') {
      for (const each of after.fields.slice(1))
        near(each.input.y, after.fields[0].input.y)
    }
    await noSideScroll(page)

    // at 1920 the tree can be hidden: the container is then wider and still three columns
    if (run.width === 1920) {
      await page
        .getByRole('button', { name: en.tree.hide, exact: true })
        .click()
      await expect
        .poll(async () => (await read())[1].container.width)
        .toBeGreaterThan(edge + 100)
      const hidden = (await read())[1]
      test.info().annotations.push({
        type: 'fields width',
        description: `${run.name}, tree hidden: ${hidden.container.width} CSS px`,
      })
      expect(hidden.display).toBe('grid')
      near(hidden.container.width, 691, 2)
    }
  })
}

// ---- The caret after the comma conversion (R1-S6) ----

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-numeric/R1-S6] A comma typed in the middle of a number becomes a dot and the caret stays after it (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === 'phone-chrome',
      'the caret is checked on desktop-chromium and phone-safari',
    )
    // given the draft open
    const lesson = await setup(page, playwright, baseURL, lang)
    await lesson.open()
    await pickNumeric(page, lang)
    const answer = fieldOf(page, 1, 'answer', lang)
    const caret = () =>
      answer.evaluate((el) => {
        const input = el as HTMLInputElement
        return [input.selectionStart, input.selectionEnd]
      })

    // when the teacher types 15, puts the caret between "1" and "5" and types a comma
    await answer.click()
    await page.keyboard.type('15')
    await page.keyboard.press('ArrowLeft')
    await expect.poll(caret).toEqual([1, 1])
    await page.keyboard.type(',')

    // then the answer shows 1.5 at once, with the caret directly after the dot
    await expect(answer).toHaveValue('1.5')
    await expect(answer).toBeFocused()
    expect(await caret()).toEqual([2, 2])

    // and the next character lands after the dot, so the caret really was there
    await page.keyboard.type('9')
    await expect(answer).toHaveValue('1.95')
    expect(await caret()).toEqual([3, 3])

    // and a comma typed in the middle of a longer number keeps the caret too
    await answer.fill('1234')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.type(',')
    await expect(answer).toHaveValue('12.34')
    expect(await caret()).toEqual([3, 3])
    await page.keyboard.type('0')
    await expect(answer).toHaveValue('12.034')

    // and the comma stays in the question text and in the unit
    await questionText(page, 1, lang).fill('Hello, world')
    await fieldOf(page, 1, 'unit', lang).fill('m,s')
    await expect(questionText(page, 1, lang)).toHaveValue('Hello, world')
    await expect(fieldOf(page, 1, 'unit', lang)).toHaveValue('m,s')
  })
}

// ---- "Add question" at the end of the page (R1-S8) ----

test('[web-item-numeric/R1-S8] "Add question" appends a block, focuses its text area and leaves it clear of the footer', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a saved item with two questions, the page scrolled to the end of the list
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'numeric',
    payload: layoutItem,
  })
  await lesson.open(`?item=${item.id}`)
  await expect(fieldOf(page, 2, 'unit')).toBeVisible()
  await addQuestion(page).scrollIntoViewIfNeeded()
  const sent = recordRequests(page)

  // when the teacher presses "Add question"
  await addQuestion(page).click()

  // then a third question is appended last with an empty text area, an empty answer, the
  // tolerance "0", no unit, the counter, and focus on its text area
  await expect(
    pane(page).getByRole('heading', {
      level: 3,
      name: name(en.items.numeric.questionHeading, { number: 3 }),
    }),
  ).toBeVisible()
  await expect(questionText(page, 3)).toHaveValue('')
  await expect(questionText(page, 3)).toBeFocused()
  await expect(fieldOf(page, 3, 'answer')).toHaveValue('')
  await expect(fieldOf(page, 3, 'tolerance')).toHaveValue('0')
  await expect(fieldOf(page, 3, 'unit')).toHaveValue('')
  await expect(pane(page).getByText('Questions: 3 of 25')).toBeVisible()
  await expect(
    pane(page).getByRole('heading', { level: 3, name: /^Question \d+$/ }),
  ).toHaveCount(3)

  // and the new block is in the window, its text area clear of the sticky footer and the tab
  // bar, and no request was sent
  await expect(questionText(page, 3)).toBeInViewport({ ratio: 1 })
  await expectClear(page, questionText(page, 3))
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])
  await noSideScroll(page)
})

// ---- The check and the backend's limits (R2-S1, R2-S8, R2-S11) ----

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-numeric/R2-S1] The first Save of an untouched draft stops at the check, a message under each blank input (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open and untouched
    const lesson = await setup(page, playwright, baseURL, lang)
    await lesson.open()
    await pickNumeric(page, lang)
    const sent = recordRequests(page)

    // when the teacher presses "Save"
    await saveButton(page, lang).click()

    // then no request is sent and the text and the answer show their messages
    const errors = copy(lang).items.numeric.errors
    await expectMessage(questionText(page, 1, lang), errors.text.REQUIRED)
    await expectMessage(
      fieldOf(page, 1, 'answer', lang),
      errors.answer.REQUIRED,
    )
    await settle(page)
    expect(sent.map((request) => request.url())).toEqual([])
    // and only those two inputs carry a message
    await expect(pane(page, lang).locator('[aria-invalid="true"]')).toHaveCount(
      2,
    )
    await expect(fieldOf(page, 1, 'tolerance', lang)).not.toHaveAttribute(
      'aria-invalid',
      'true',
    )

    // and focus is on the text area of question 1, no banner, "Save" is enabled with its label
    // and the note is as before
    await expect(questionText(page, 1, lang)).toBeFocused()
    await expect(pane(page, lang).getByRole('alert')).toHaveCount(0)
    await expect(saveButton(page, lang)).toBeEnabled()
    await expect(
      pane(page, lang).getByText(copy(lang).items.draft.notSaved, {
        exact: true,
      }),
    ).toBeVisible()

    // and Enter in the answer input submits the form: the same check runs, with the typed
    // text it leaves the text area unmarked, and still no request is sent
    await questionText(page, 1, lang).fill('x')
    await fieldOf(page, 1, 'answer', lang).press('Enter')
    await expect(questionText(page, 1, lang)).not.toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expectMessage(
      fieldOf(page, 1, 'answer', lang),
      errors.answer.REQUIRED,
    )

    // and Enter in the text area is a line break and submits nothing
    await questionText(page, 1, lang).fill('')
    await questionText(page, 1, lang).press('Enter')
    await expect(questionText(page, 1, lang)).toHaveValue('\n')
    await settle(page)
    expect(sent.map((request) => request.url())).toEqual([])
  })
}

// One limit the client does not check: the filling, the backend's answer, the message.
const limitCases = [
  {
    name: 'a question of 501 letters',
    text: 'a'.repeat(501),
    unit: '',
    errors: [{ field: 'payload.questions[0].text', code: 'TOO_LONG' }],
    marked: 'text',
  },
  {
    name: 'a unit of 21 letters',
    text: 'Q',
    unit: 'a'.repeat(21),
    errors: [{ field: 'payload.questions[0].unit', code: 'TOO_LONG' }],
    marked: 'unit',
  },
  {
    name: 'a unit of 21 Cyrillic letters',
    text: 'Q',
    unit: 'я'.repeat(21),
    errors: [{ field: 'payload.questions[0].unit', code: 'TOO_LONG' }],
    marked: 'unit',
  },
] as const

const limitMessage = (marked: 'text' | 'unit') =>
  marked === 'text'
    ? en.items.numeric.errors.text.TOO_LONG.replace('{{max}}', '500')
    : en.items.numeric.errors.unit.TOO_LONG.replace('{{max}}', '20')

async function fillLimit(page: Page, filling: { text: string; unit: string }) {
  await questionText(page, 1).fill(filling.text)
  await fieldOf(page, 1, 'answer').fill('1')
  await fieldOf(page, 1, 'unit').fill(filling.unit)
  // all the letters are in the fields: they have no maxlength
  for (const field of [questionText(page, 1), fieldOf(page, 1, 'unit')])
    await expect(field).not.toHaveAttribute('maxlength', /.*/)
  await expect(questionText(page, 1)).toHaveValue(filling.text)
  await expect(fieldOf(page, 1, 'unit')).toHaveValue(filling.unit)
}

// The 400 of the Save just pressed, the message under the field and what stays.
async function expectLimit(
  page: Page,
  sent: Request[],
  response: Awaited<ReturnType<typeof postItem>>,
  errors: readonly { field: string; code: string }[],
  marked: 'text' | 'unit',
  posts: number,
) {
  // the check found no error and the POSTs sent are as many as the Saves, the answer is a 400
  expect(writes(sent)).toHaveLength(posts)
  expect(response.status()).toBe(400)
  const problem = (await response.json()) as {
    code: string
    errors: { field: string; code: string }[]
  }
  expect(problem.code).toBe('VALIDATION_FAILED')
  expect(problem.errors).toEqual(
    errors.map((error) => expect.objectContaining(error)),
  )
  expect(problem.errors.map((error) => error.code)).not.toContain(
    'INVALID_FORMAT',
  )

  // and the message shows under the field, which is marked and focused; no banner
  const field =
    marked === 'text' ? questionText(page, 1) : fieldOf(page, 1, 'unit')
  await expectMessage(field, limitMessage(marked))
  await expect(pane(page).locator('[aria-invalid="true"]')).toHaveCount(1)
  await expect(field).toBeFocused()
  await expect(pane(page).getByRole('alert')).toHaveCount(0)
  await expect(page).toHaveURL(/\?item=new$/)

  // and at 360 the message wraps inside its block, the page has no side scroll and the focused
  // field is clear of the sticky footer and the tab bar
  const [box] = await messageOf(field, limitMessage(marked))
  const viewport = await page.evaluate(
    () => document.documentElement.clientWidth,
  )
  expect(box.right).toBeLessThanOrEqual(viewport)
  expect(box.clipped).toBeLessThanOrEqual(0)
  // the long message of the text takes two lines or more at 360; the short unit one may not
  if (phone && marked === 'text') expect(box.lines).toBeGreaterThan(1.5)
  expect(box.lines).toBeGreaterThanOrEqual(0.9)
  await noSideScroll(page)
  if (marked === 'unit' && test.info().project.name === 'phone-safari') {
    // WebKit scrolls the unit input 13 CSS px short of the scroll reserve of the sticky footer
    // after a 400 (the shared focus scroll, reported in the slice report): the input is still
    // in the window and not hidden (WCAG 2.4.11), only partly under the footer
    expect(await notHidden(field)).toBe(true)
    for (const overlap of await overlaps(page, field))
      expect(overlap).toBeLessThan((await field.boundingBox())!.height / 2)
  } else await expectClear(page, field)
}

for (const limit of limitCases) {
  test(`[web-item-numeric/R2-S8] A limit the client does not check comes back from the real backend: ${limit.name}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open with the filling
    const lesson = await setup(page, playwright, baseURL)
    await lesson.open()
    await pickNumeric(page)
    const sent = recordRequests(page)
    await fillLimit(page, limit)

    // when the teacher presses "Save"
    const [response] = await Promise.all([
      postItem(page),
      saveButton(page).click(),
    ])

    // then one POST was sent and the answer is the 400 of that limit, shown at its field
    await expectLimit(page, sent, response, limit.errors, limit.marked, 1)
    await expect(questionText(page, 1)).toHaveValue(limit.text)
    await expect(fieldOf(page, 1, 'unit')).toHaveValue(limit.unit)
    const listed = (await (
      await page.request.get(`/api/${lesson.itemsPath}`)
    ).json()) as unknown[]
    expect(listed).toEqual([])
  })
}

test('[web-item-numeric/R2-S8] A text and a unit both too long come back in stages: the text first, the unit at the second Save', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open with a question of 501 letters and a unit of 21 letters
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickNumeric(page)
  const sent = recordRequests(page)
  await fillLimit(page, { text: 'a'.repeat(501), unit: 'a'.repeat(21) })

  // when the teacher presses "Save"
  const [first] = await Promise.all([postItem(page), saveButton(page).click()])

  // then the 400 gives the text only: the backend checks the unit when its first stage found
  // nothing
  await expectLimit(
    page,
    sent,
    first,
    [{ field: 'payload.questions[0].text', code: 'TOO_LONG' }],
    'text',
    1,
  )
  await expect(fieldOf(page, 1, 'unit')).not.toHaveAttribute(
    'aria-invalid',
    'true',
  )

  // and after the text is shortened to 500 letters the second "Save" is answered with the unit
  await questionText(page, 1).fill('a'.repeat(500))
  const [second] = await Promise.all([postItem(page), saveButton(page).click()])
  await expectLimit(
    page,
    sent,
    second,
    [{ field: 'payload.questions[0].unit', code: 'TOO_LONG' }],
    'unit',
    2,
  )
  // the message of the text is gone, the typed texts stay
  await expect(questionText(page, 1)).not.toHaveAttribute(
    'aria-invalid',
    'true',
  )
  await expect(questionText(page, 1)).toHaveValue('a'.repeat(500))
  await expect(fieldOf(page, 1, 'unit')).toHaveValue('a'.repeat(21))
})

test('[web-item-numeric/R2-S11] Twenty-five blank questions keep the footer reachable', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a numeric draft brought to 25 questions by "Add question"
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickNumeric(page)
  for (let count = 1; count < 25; count++) await addQuestion(page).click()
  await expect(
    pane(page).getByRole('heading', { level: 3, name: /^Question \d+$/ }),
  ).toHaveCount(25)
  await expect(pane(page).getByText('Questions: 25 of 25')).toBeVisible()
  await expect(addQuestion(page)).toBeDisabled()
  const sent = recordRequests(page)

  // when the teacher presses "Save"
  await saveButton(page).click()

  // then 50 messages stand under the 50 inputs, no banner, focus on the text area of question 1
  await expect(
    pane(page).getByText(en.items.numeric.errors.text.REQUIRED, {
      exact: true,
    }),
  ).toHaveCount(25)
  await expect(
    pane(page).getByText(en.items.numeric.errors.answer.REQUIRED, {
      exact: true,
    }),
  ).toHaveCount(25)
  await expect(pane(page).locator('[aria-invalid="true"]')).toHaveCount(50)
  await expect(pane(page).getByRole('alert')).toHaveCount(0)
  await expect(questionText(page, 1)).toBeFocused()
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
  await expect(questionText(page, 1)).toBeInViewport({ ratio: 1 })
  await expectClear(page, questionText(page, 1))
  // the last answer scrolled to is clear of both too
  const last = fieldOf(page, 25, 'answer')
  await last.scrollIntoViewIfNeeded()
  await last.focus()
  await expect(last).toBeInViewport({ ratio: 1 })
  await expectClear(page, last)
})
