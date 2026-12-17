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

// The Written answer item type (web-item-free-text) against the real backend: the pick that
// creates the item at once, the layout of the two limit fields either side of 30rem of their
// container, and the real `TOO_LONG` of the prompt. A run is 1280 CSS px wide on
// desktop-chromium and 360 on the two phone projects; a test that is for one kind says so in
// its first line. The layout is asserted by relations (columns or stacked, equal tops, gaps
// from the tokens) with a tolerance of one pixel; the only exact widths are the widths of the
// form column the scenario cites, which come from the layout and not from a font.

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
const task = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.freeText.promptLabel,
    exact: true,
  })
const limit = (page: Page, which: 'min' | 'max', lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.freeText[`${which}Label`],
    exact: true,
  })
const previewOf = (page: Page, lang: Lang = 'en') =>
  pane(page, lang)
    .getByRole('heading', { name: copy(lang).items.editor.preview.heading })
    .locator('xpath=../..')

// A template of the bundle with its `{{name, number}}` placeholders filled.
const fill = (template: string, values: Record<string, string>) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{{${key}, number}}`, value),
    template,
  )
// 10,000 as the language writes it (a no-break space groups the Russian one).
const tenThousand = (lang: Lang) => (lang === 'ru' ? '10 000' : '10,000')
const limitHint = (which: 'min' | 'max', lang: Lang = 'en') =>
  fill(copy(lang).items.freeText[`${which}Hint`], {
    min: '1',
    max: tenThousand(lang),
  })
const limitMessage = (lang: Lang = 'en') =>
  fill(copy(lang).items.freeText.errors.limit.INVALID_FORMAT, {
    min: '1',
    max: tenThousand(lang),
  })

// "Add item", then the entry "Written answer".
async function pickFreeText(page: Page) {
  await page.getByRole('button', { name: en.items.add }).first().click()
  await page
    .getByRole('list', { name: en.items.picker.label })
    .getByRole('button', {
      name: new RegExp(en.items.types.freeText.full),
    })
    .click()
}

// Every request of the API sent from now on.
function recordRequests(page: Page) {
  const sent: Request[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/')) sent.push(request)
  })
  return sent
}

const writes = (sent: Request[], method: string) =>
  sent.filter((request) => request.method() === method)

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

// The element of `control`'s `aria-describedby` that holds exactly `message`: its role, the
// number of icons in it, where it stands and whether it fits its box.
function messageOf(control: Locator, message: string) {
  return control.evaluate((el, expected) => {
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
          clipped: node.scrollWidth - node.clientWidth,
        }
      })
  }, message)
}

// The control is marked and described by its own message with the alert icon and no role.
async function expectMessage(control: Locator, message: string) {
  await expect(control).toHaveAttribute('aria-invalid', 'true')
  const found = await messageOf(control, message)
  expect(found, message).toHaveLength(1)
  expect(found[0].role).toBeNull()
  expect(found[0].icons).toBe(1)
  return found[0]
}

type Rect = { x: number; y: number; width: number; height: number }
const right = (r: Rect) => r.x + r.width
const bottom = (r: Rect) => r.y + r.height
const near = (a: number, b: number, by = 1) =>
  expect(Math.abs(a - b), `${a} is within ${by} of ${b}`).toBeLessThanOrEqual(
    by,
  )
const rectOf = (locator: Locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })

// ---- The pick and the first edit (R1-S6) ----

test('[web-item-free-text/R1-S6] A pick of "Written answer" creates the item at once, and the first edit saves it', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)
  const entries = await page.evaluate(() => history.length)

  // when the teacher activates the entry "Written answer"
  const [created] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith('/items'),
    ),
    pickFreeText(page),
  ])

  // then exactly one POST was sent, with the placeholder prompt and no title
  expect(created.status()).toBe(201)
  await expect(page).toHaveURL(/\?item=[\w-]+$/)
  await settle(page)
  expect(writes(sent, 'POST')).toHaveLength(1)
  expect(writes(sent, 'POST')[0].postDataJSON()).toEqual({
    type: 'free-text',
    payload: { prompt: en.items.placeholder['free-text'] },
  })
  // the panel closes
  await expect(
    page.getByRole('list', { name: en.items.picker.label }),
  ).toHaveCount(0)
  // the head of the item, the empty Title, the placeholder in the Task, both limits empty and
  // the note "Saved", focus on the Title
  const title = pane(page).getByRole('textbox', {
    name: en.items.editor.titleLabel,
  })
  await expect(title).toHaveValue('')
  await expect(title).toBeFocused()
  await expect(task(page)).toHaveValue(en.items.placeholder['free-text'])
  await expect(limit(page, 'min')).toHaveValue('')
  await expect(limit(page, 'max')).toHaveValue('')
  await expect(pane(page).locator('footer p')).toHaveText(
    en.items.editor.note.saved,
  )
  // `?item=` replaces the history entry at 1280 and adds one at 360
  expect(await page.evaluate(() => history.length)).toBe(
    entries + (phone ? 1 : 0),
  )
  // the part holds one row "Text, <prompt>" (at 360 the editor view replaces the outline: the
  // row is read from the outline and the row opens the item again)
  const rows = outline(page).getByRole('button')
  const back = page.getByRole('button', { name: 'Back: Greetings' })
  if (phone) await back.click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toHaveAccessibleName(
    `${en.items.types.freeText.short}, ${en.items.placeholder['free-text']}`,
  )
  if (phone) await rows.first().click()
  // and the preview box shows the View with the placeholder prompt and the counter
  const view = previewOf(page)
  await expect(view).toContainText(en.items.placeholder['free-text'])
  await expect(view).toContainText(
    fill(en.items.freeText.counter.none_other, { count: '0' }),
  )

  // when the prompt is replaced, 50 and 500 are typed and "Save" is pressed once
  await task(page).fill('Describe your room.')
  await limit(page, 'min').fill('50')
  await limit(page, 'max').fill('500')
  const [saved] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'PATCH'),
    saveButton(page).click(),
  ])

  // then exactly one PATCH is sent, with the limits as JSON numbers
  expect(saved.status()).toBe(200)
  await settle(page)
  expect(writes(sent, 'PATCH')).toHaveLength(1)
  expect(writes(sent, 'PATCH')[0].postDataJSON()).toEqual({
    version: 1,
    title: null,
    payload: { prompt: 'Describe your room.', minLength: 50, maxLength: 500 },
  })
  await expect(pane(page).locator('footer p')).toHaveText(
    en.items.editor.note.saved,
  )
  if (phone) await back.click()
  await expect(rows.first()).toHaveAccessibleName(
    `${en.items.types.freeText.short}, Describe your room.`,
  )
})

// ---- The prompt that is too long (R2-S7) ----

for (const count of [20_001, 20_000]) {
  test(`[web-item-free-text/R2-S7] A prompt of ${count.toLocaleString('en-US')} letters ${count > 20_000 ? 'comes back TOO_LONG from' : 'is accepted by'} the real backend`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the item created by a pick, open
    const lesson = await setup(page, playwright, baseURL)
    await lesson.open()
    await pickFreeText(page)
    await expect(page).toHaveURL(/\?item=[\w-]+$/)
    await expect(task(page)).toHaveValue(en.items.placeholder['free-text'])
    const sent = recordRequests(page)

    // when the prompt is pasted whole and "Save" is pressed
    await task(page).fill('a'.repeat(count))
    // the text area has no `maxlength`: every letter is in the field
    expect(await task(page).getAttribute('maxlength')).toBeNull()
    await expect(task(page)).toHaveValue('a'.repeat(count))
    const [response] = await Promise.all([
      page.waitForResponse((each) => each.request().method() === 'PATCH'),
      saveButton(page).click(),
    ])
    await settle(page)

    // then the client's check finds nothing, so one PATCH went out
    expect(writes(sent, 'PATCH')).toHaveLength(1)
    const message = fill(en.items.freeText.errors.prompt.TOO_LONG, {
      max: '20,000',
    })
    if (count > 20_000) {
      // the real answer is 400 VALIDATION_FAILED, the message stands under the marked and
      // focused text area, the typed text stays and no banner is shown
      expect(response.status()).toBe(400)
      const body = (await response.json()) as {
        code?: string
        errors?: { field?: string; code?: string }[]
      }
      expect(body.code).toBe('VALIDATION_FAILED')
      expect(
        (body.errors ?? []).map((error) => [error.field, error.code]),
      ).toContainEqual(['payload.prompt', 'TOO_LONG'])
      await expectMessage(task(page), message)
      await expect(task(page)).toBeFocused()
      await expect(task(page)).toHaveValue('a'.repeat(count))
      await expect(pane(page).getByRole('alert')).toHaveCount(0)
      if (phone) {
        // the message wraps inside its block and the page has no side scroll
        const [found] = await messageOf(task(page), message)
        expect(found.clipped).toBeLessThanOrEqual(0)
        expect(found.right).toBeLessThanOrEqual(page.viewportSize()!.width + 1)
        await noSideScroll(page)
        await expectClear(page, task(page))
      }
    } else {
      // 20,000 letters are accepted
      expect(response.status()).toBe(200)
      await expect(pane(page).locator('footer p')).toHaveText(
        en.items.editor.note.saved,
      )
      await expect(task(page)).not.toHaveAttribute('aria-invalid', 'true')
      await expect(pane(page).getByText(message)).toHaveCount(0)
      await expect(pane(page).getByRole('alert')).toHaveCount(0)
      if (phone) await noSideScroll(page)
    }
  })
}

// ---- The layout of the limit fields (R1-S3) ----

// The runs of R1-S3. `side` is the layout the measured container widths give (two columns from
// 30rem of the container, 480 px): 336 at 360, 551 at 1280, 640 at 1440, 419.5 at 1600 and
// 579.5 at 1920, all with the tree shown on the wide runs. `width` is the cited width.
const layoutRuns = [
  {
    name: 'at 1280',
    lang: 'en',
    viewport: 1280,
    desktop: true,
    side: 'two',
    width: 551,
  },
  {
    name: 'at 360',
    lang: 'en',
    viewport: 360,
    desktop: false,
    side: 'stacked',
    width: 336,
  },
  {
    name: 'at 360 in ru',
    lang: 'ru',
    viewport: 360,
    desktop: false,
    side: 'stacked',
    width: 336,
  },
  {
    name: 'at 1280 in ru',
    lang: 'ru',
    viewport: 1280,
    desktop: true,
    side: 'two',
    width: 551,
  },
  {
    name: 'at 1440, the one-column editor',
    lang: 'en',
    viewport: 1440,
    desktop: true,
    side: 'two',
    width: 640,
  },
  {
    name: 'at 1600 in the two-column editor',
    lang: 'en',
    viewport: 1600,
    desktop: true,
    side: 'stacked',
    width: 419.5,
  },
  {
    name: 'at 1920 in the two-column editor',
    lang: 'en',
    viewport: 1920,
    desktop: true,
    side: 'two',
    width: 579.5,
  },
] as const

// The container of the two limit fields (the nearest ancestor of the minimum input that is an
// inline-size container), its grid and the two fields as the browser lays them out now.
function readFields(minimum: Locator, hints: string[]) {
  return minimum.evaluate((input, hintTexts) => {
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
      fields: [...grid.children].map((field, at) => {
        const control = field.querySelector('input')!
        const label = control.labels![0]
        const described = (control.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .map((id) => document.getElementById(id))
          .find((node) => (node?.textContent ?? '').trim() === hintTexts[at])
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
          labelOverflow: label.scrollWidth - label.clientWidth,
          brokenWords: words.filter(Boolean).length,
          input: rect(control),
          hint: described ? rect(described) : null,
        }
      }),
    }
  }, hints)
}

// The box of the ring of a focused control, grown by the outline width and offset, and the
// boxes of `others` read right after the focus (which may scroll the page).
async function ringOf(
  control: Locator,
  others: Locator[],
): Promise<{ ring: Rect & { style: string }; others: Rect[] }> {
  const page = control.page()
  await page.keyboard.press('Shift')
  await control.focus()
  await expect(control).toBeFocused()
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
  test(`[web-item-free-text/R1-S3] The limit fields stand in two columns or stacked ${run.name}, and the focus rings touch no neighbour`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.skip(
      run.desktop === phone,
      run.desktop ? 'a desktop run' : 'a phone run',
    )
    const lang: Lang = run.lang
    const text = copy(lang).items.freeText
    // given a Written answer item with both limits filled
    const lesson = await setup(page, playwright, baseURL, lang, run.viewport)
    const item = await post(page, lesson.itemsPath, {
      type: 'free-text',
      payload: {
        prompt: 'Describe your room.',
        minLength: 50,
        maxLength: 500,
      },
    })
    await lesson.open(`?item=${item.id}`)
    await expect(limit(page, 'max', lang)).toHaveValue('500')
    await settle(page)

    const space = {
      group: await px(page, '--space-group'),
      block: await px(page, '--space-block'),
      adjacent: await px(page, '--space-adjacent'),
    }
    const rem = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    )
    const edge = 30 * rem
    const hints = [limitHint('min', lang), limitHint('max', lang)]
    const read = () => readFields(limit(page, 'min', lang), hints)

    const fields = await read()
    const width = fields.container.width
    test.info().annotations.push({
      type: 'fields width',
      description: `${run.name}: ${width} CSS px, ${run.side}`,
    })
    // the container is as wide as the form column cited, and the grid as the container
    near(width, run.width)
    near(fields.grid.width, width)
    expect(fields.fields).toHaveLength(2)
    expect(fields.fields.map((each) => each.labelText)).toEqual([
      text.minLabel,
      text.maxLabel,
    ])

    if (run.side === 'two') {
      expect(width, 'the container is at least 30rem').toBeGreaterThanOrEqual(
        edge,
      )
      expect(fields.display).toBe('grid')
      const tracks = fields.columns.split(' ').map(parseFloat)
      expect(tracks).toHaveLength(2)
      expect(fields.columnGap).toBe(`${space.group}px`)
      const column = (width - space.group) / 2
      for (const [index, track] of tracks.entries()) {
        near(track, column)
        near(fields.fields[index].field.width, column)
        near(
          fields.fields[index].field.x,
          fields.container.x + index * (column + space.group),
        )
      }
      // the label row, the input row and the row of the hint line up, whatever a label's lines
      const [first, second] = fields.fields
      near(second.input.y, first.input.y)
      near(second.input.height, first.input.height)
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
    // in both layouts each label stands `--space-adjacent` over its input and the hint
    // `--space-adjacent` under it, and no word of a label is broken or cut
    for (const each of fields.fields) {
      near(each.input.y - bottom(each.label), space.adjacent)
      expect(each.hint).not.toBeNull()
      near(each.hint!.y - bottom(each.input), space.adjacent)
      expect(each.brokenWords, `no word of "${each.labelText}" is broken`).toBe(
        0,
      )
      expect(each.labelOverflow).toBeLessThanOrEqual(0)
      expect(each.label.x).toBeGreaterThanOrEqual(each.field.x - 1)
      expect(right(each.label)).toBeLessThanOrEqual(right(each.field) + 1)
      expect(each.input.x).toBeGreaterThanOrEqual(each.field.x - 1)
      expect(right(each.input)).toBeLessThanOrEqual(right(each.field) + 1)
    }
    // the Task text area is as wide as the form column and `--space-block` over the fields
    const area = await rectOf(task(page, lang))
    near(area.width, width)
    near(area.x, fields.container.x)
    near(fields.container.y - bottom(area), space.block)
    await noSideScroll(page)

    // each control focused in turn has a complete ring that touches no neighbour
    const controls = [
      task(page, lang),
      limit(page, 'min', lang),
      limit(page, 'max', lang),
    ]
    const viewport = page.viewportSize()!
    for (const [index, control] of controls.entries()) {
      const { ring, others } = await ringOf(
        control,
        controls.filter((_, at) => at !== index),
      )
      expect(ring.style).not.toBe('none')
      expect(ring.x).toBeGreaterThanOrEqual(0)
      expect(right(ring)).toBeLessThanOrEqual(viewport.width)
      for (const [at, other] of others.entries())
        expect(
          touches(ring, other),
          `ring ${JSON.stringify(ring)} of control ${index} touches ${JSON.stringify(other)} (other ${at})`,
        ).toBe(false)
    }
    await noSideScroll(page)

    // a message under a hint stands `--space-adjacent` under it and keeps the input tops equal
    if (lang === 'en') {
      await limit(page, 'min', lang).fill('0')
      await saveButton(page, lang).click()
      await expectMessage(limit(page, 'min', lang), limitMessage())
      await settle(page)
      const after = await read()
      const [found] = await messageOf(limit(page, 'min', lang), limitMessage())
      near(found.top - bottom(after.fields[0].hint!), space.adjacent)
      expect(found.clipped).toBeLessThanOrEqual(0)
      if (run.side === 'two')
        near(after.fields[1].input.y, after.fields[0].input.y)
      await noSideScroll(page)
    }
  })
}
