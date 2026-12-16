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

// The Matching item type (web-item-matching R1 and R2) against the real backend: the draft
// flow, the layout of the rows, the limits the client does not check, the sticky footer. A run
// is 1280 CSS px wide on desktop-chromium and 360 on the two phone projects; a test that is
// for one kind says so in its first line. No key is pressed except Enter in a text input
// (R2-S1), whose default action is the same on every platform.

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
const side = (
  page: Page,
  number: number,
  which: 'left' | 'right',
  lang: Lang = 'en',
) =>
  pane(page, lang).getByRole('textbox', {
    name: copy(lang).items.matching[`${which}Name`].replace(
      '{{number}}',
      String(number),
    ),
    exact: true,
  })
const removeButtons = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: new RegExp(`^${copy(lang).items.matching.remove}`),
  })
const addButton = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.matching.add,
    exact: true,
  })
// The ordered list of the rows.
const rowsOf = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).locator('ol > li')

// "Add item", then the entry "Matching" (or «Соответствие»).
async function pickMatching(page: Page, lang: Lang = 'en') {
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  await page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.matching.full),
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
// in CSS px (0 or less: clear of both), and whether it is inside the window.
async function coverage(page: Page, locator: Locator) {
  const footer = pane(page).locator('footer')
  const covers = [(await footer.boundingBox())!]
  if (phone) {
    covers.push(
      (await page
        .getByRole('navigation', { name: en.rail.label })
        .boundingBox())!,
    )
  }
  const box = (await locator.boundingBox())!
  const viewport = page.viewportSize()!
  return {
    overlaps: covers.map(
      (cover) =>
        Math.min(box.y + box.height, cover.y + cover.height) -
        Math.max(box.y, cover.y),
    ),
    inWindow: box.y >= 0 && box.y + box.height <= viewport.height,
  }
}

// A CSS value of a token as the browser computes it (a colour or a length).
function resolved(page: Page, property: string, value: string) {
  return page.evaluate(
    ([name, token]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(name, token)
      document.body.append(probe)
      const result = getComputedStyle(probe).getPropertyValue(name)
      probe.remove()
      return result
    },
    [property, value],
  )
}

// The messages under one input: the elements its `aria-describedby` names that hold text, each
// with the alert icon and with no role.
async function expectMessage(input: Locator, message: string) {
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  const found = await input.evaluate((el, expected) => {
    const ids = (el.getAttribute('aria-describedby') ?? '').split(' ')
    return ids
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null)
      .filter((node) => (node.textContent ?? '').trim() === expected)
      .map((node) => ({
        role: node.getAttribute('role'),
        icons: node.querySelectorAll('svg').length,
        wrap: getComputedStyle(node).overflowWrap,
      }))
  }, message)
  expect(found, message).toHaveLength(1)
  expect(found[0].role).toBeNull()
  expect(found[0].icons).toBe(1)
}

async function fillPairs(page: Page, pairs: string[][], lang: Lang = 'en') {
  for (const [index, [left, right]] of pairs.entries()) {
    await side(page, index + 1, 'left', lang).fill(left)
    await side(page, index + 1, 'right', lang).fill(right)
  }
}

test('[web-item-matching/R1-S10] A pick of "Matching" opens the draft and the first Save creates the item', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates "Matching"
  await pickMatching(page)

  // then no request was sent, the editor shows two empty rows, the counter, both "Remove pair"
  // buttons disabled and the muted preview line in place of the box
  await expect(rowsOf(page)).toHaveCount(2)
  await expect(side(page, 1, 'left')).toHaveValue('')
  await expect(side(page, 2, 'right')).toHaveValue('')
  await expect(pane(page).getByText('Pairs: 2 of 25')).toBeVisible()
  await expect(removeButtons(page)).toHaveCount(2)
  for (const remove of await removeButtons(page).all())
    await expect(remove).toBeDisabled()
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
        name: 'Match, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }

  // when the pairs are typed (a trailing space in the left of pair 2) and "Save" is pressed once
  await fillPairs(page, [
    ['go', 'идти'],
    ['walk ', 'ходить'],
  ])
  expect(writes(sent)).toEqual([])
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title key, the trailing space kept
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].postDataJSON()).toEqual({
    type: 'matching',
    payload: {
      pairs: [
        { left: 'go', right: 'идти' },
        { left: 'walk ', right: 'ходить' },
      ],
    },
  })
  expect(Object.keys(posts[0].postDataJSON())).not.toContain('title')

  // and the 201 gives the new id in the address, the note, the box with the two lists and the
  // focus on the heading
  expect(response.status()).toBe(201)
  const created = (await response.json()) as { id: string | number }
  await expect(page).toHaveURL(new RegExp(`\\?item=${created.id}$`))
  await expect(
    pane(page).getByText(en.items.editor.note.saved, { exact: true }),
  ).toBeVisible()
  await expect(
    pane(page).getByRole('heading', {
      level: 2,
      name: en.items.types.matching.full,
    }),
  ).toBeFocused()
  await expect(
    pane(page).getByRole('heading', { name: en.items.editor.preview.heading }),
  ).toBeVisible()
  for (const text of ['go', 'walk ', 'идти', 'ходить']) {
    await expect(
      pane(page).getByRole('button', { name: text.trim(), exact: true }),
    ).toBeVisible()
  }

  // and the part holds exactly one row with the new id (at 360 after the back button)
  if (phone) {
    await expect(backButton(page)).toBeVisible()
    await backButton(page).click()
  }
  await expect(outline(page).getByRole('button')).toHaveCount(1)
  await expect(
    outline(page).getByRole('button', {
      name: 'Match, go - идти',
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-item-matching/R1-S11] Discarding an edited matching draft sends nothing', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with `go` in the left text of pair 1
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickMatching(page)
  const sent = recordRequests(page)
  await side(page, 1, 'left').fill('go')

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

const threePairs = [
  { left: 'apple', right: 'яблоко' },
  { left: 'dog', right: 'собака' },
  { left: 'house', right: 'дом' },
]

// The three runs of R1-S3 that one project can make: 1280 single column on desktop (wide),
// 360 in en and in ru on a phone (stacked), and 1600 on desktop (the narrow form column of the two-column editor).
const layoutRuns = [
  { name: 'wide at 1280', lang: 'en', width: 1280, wide: true, desktop: true },
  {
    name: 'stacked at 360',
    lang: 'en',
    width: 360,
    wide: false,
    desktop: false,
  },
  {
    name: 'stacked at 360 in ru',
    lang: 'ru',
    width: 360,
    wide: false,
    desktop: false,
  },
  {
    name: 'stacked in the form column of the two-column editor at 1600',
    lang: 'en',
    width: 1600,
    wide: false,
    desktop: true,
  },
] as const

for (const run of layoutRuns) {
  test(`[web-item-matching/R1-S3] The rows are ${run.name}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.skip(
      run.desktop === phone,
      run.desktop ? 'a desktop run' : 'a phone run',
    )
    const lang: Lang = run.lang
    const text = copy(lang).items.matching
    // given a matching item with three pairs open in the editor
    const lesson = await setup(page, playwright, baseURL, lang, run.width)
    const item = await post(page, lesson.itemsPath, {
      type: 'matching',
      payload: { pairs: threePairs },
    })
    await lesson.open(`?item=${item.id}`)
    await expect(rowsOf(page, lang)).toHaveCount(3)
    await settle(page)

    const headings = [text.leftHeading, text.rightHeading].map((heading) =>
      pane(page, lang).getByText(heading, { exact: true }),
    )
    const rows = rowsOf(page, lang)
    const list = rows.first().locator('xpath=ancestor::ol/../..')
    const listWidth = (await list.boundingBox())!.width
    const threshold = 30 * 16

    // the accessible names stay (R1-S2)
    for (const number of [1, 2, 3]) {
      await expect(side(page, number, 'left', lang)).toHaveValue(
        threePairs[number - 1].left,
      )
      await expect(side(page, number, 'right', lang)).toHaveValue(
        threePairs[number - 1].right,
      )
    }

    // every control is at least a control high (touch), the icon button by its own size with a
    // mouse, and the buttons do not touch each other or the inputs
    const controlHeight = parseFloat(
      await resolved(page, 'height', 'var(--control-height)'),
    )
    const actionSize = parseFloat(
      await resolved(page, 'height', 'var(--row-action-size)'),
    )
    const coarse = await page.evaluate(
      () => window.matchMedia('(pointer: coarse)').matches,
    )

    if (run.wide) {
      // the list is as wide as the threshold, the heading row stands above the rows
      expect(listWidth).toBeGreaterThanOrEqual(threshold)
      for (const heading of headings) await expect(heading).toBeVisible()
      expect(
        await headings[0].evaluate((el) =>
          el.parentElement!.getAttribute('aria-hidden'),
        ),
      ).toBe('true')
      const grid = rows.first().locator('xpath=ancestor::ol/..')
      await expect(grid).toHaveCSS('display', 'grid')
      await expect(rows.first().locator('xpath=..')).toHaveCSS(
        'display',
        'grid',
      )
      const headBox = (await headings[0].boundingBox())!
      const firstBox = (await rows.first().boundingBox())!
      expect(headBox.y + headBox.height).toBeLessThanOrEqual(firstBox.y + 1)
      const columns = (
        await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns)
      ).split(' ')
      expect(columns).toHaveLength(3)
      // each row is one line of the two inputs in equal columns and the three actions
      let previousBottom = 0
      for (const number of [1, 2, 3]) {
        const left = (await side(page, number, 'left', lang).boundingBox())!
        const right = (await side(page, number, 'right', lang).boundingBox())!
        const row = rows.nth(number - 1)
        const [up, down, remove] = await Promise.all(
          [0, 1, 2].map(
            async (at) =>
              (await row.getByRole('button').nth(at).boundingBox())!,
          ),
        )
        expect(Math.abs(left.width - right.width)).toBeLessThanOrEqual(1)
        expect(left.width).toBeGreaterThanOrEqual(120)
        expect(Math.abs(left.y - right.y)).toBeLessThanOrEqual(1)
        expect(right.x).toBeGreaterThan(left.x + left.width)
        expect(up.x).toBeGreaterThan(right.x + right.width)
        // the actions are aligned with the top of the inputs, on one line
        expect(Math.abs(up.y - left.y)).toBeLessThanOrEqual(4)
        expect(Math.abs(down.y - up.y)).toBeLessThanOrEqual(1)
        expect(up.x + up.width).toBeLessThan(down.x)
        expect(down.x + down.width).toBeLessThan(remove.x)
        expect(left.y).toBeGreaterThan(previousBottom)
        previousBottom = left.y + left.height
        expect(up.height).toBeGreaterThanOrEqual(controlHeight - 0.5)
        expect(down.height).toBeGreaterThanOrEqual(controlHeight - 0.5)
        expect(remove.height).toBeGreaterThanOrEqual(
          (coarse ? controlHeight : actionSize) - 0.5,
        )
        // the inputs show no label of their own
        const label = (await row.locator('label').first().boundingBox())!
        expect(label.width).toBeLessThanOrEqual(1)
        expect(label.height).toBeLessThanOrEqual(1)
      }
    } else {
      // narrower than the threshold although at 1600 the screen is wide
      expect(listWidth).toBeLessThan(threshold)
      for (const heading of headings) await expect(heading).toBeHidden()
      const grid = rows.first().locator('xpath=ancestor::ol/..')
      await expect(grid).not.toHaveCSS('display', 'grid')
      const dividerColour = await resolved(
        page,
        'border-top-color',
        'var(--color-divider)',
      )
      const group = await resolved(page, 'padding-top', 'var(--space-group)')
      let previousBottom = 0
      for (const number of [1, 2, 3]) {
        const row = rows.nth(number - 1)
        const rowBox = (await row.boundingBox())!
        const labels = row.locator('label')
        await expect(labels).toHaveCount(2)
        await expect(labels.nth(0)).toHaveText(
          text.leftName.replace('{{number}}', String(number)),
        )
        const left = (await side(page, number, 'left', lang).boundingBox())!
        const right = (await side(page, number, 'right', lang).boundingBox())!
        for (const [at, input] of [left, right].entries()) {
          const label = (await labels.nth(at).boundingBox())!
          expect(label.width).toBeGreaterThan(1)
          // the label is above its input
          expect(label.y + label.height).toBeLessThanOrEqual(input.y + 1)
          expect(label.y).toBeGreaterThanOrEqual(rowBox.y - 1)
        }
        expect(right.y).toBeGreaterThan(left.y + left.height)
        const [up, down, remove] = await Promise.all(
          [0, 1, 2].map(
            async (at) =>
              (await row.getByRole('button').nth(at).boundingBox())!,
          ),
        )
        // the three actions on one line under the inputs, from the left edge
        expect(up.y).toBeGreaterThan(right.y + right.height)
        expect(Math.abs(down.y - up.y)).toBeLessThanOrEqual(1)
        expect(
          Math.abs(remove.y + remove.height / 2 - (up.y + up.height / 2)),
        ).toBeLessThanOrEqual(2)
        expect(up.x).toBeLessThanOrEqual(left.x + 1)
        expect(up.x + up.width).toBeLessThan(down.x)
        expect(down.x + down.width).toBeLessThan(remove.x)
        expect(up.height).toBeGreaterThanOrEqual(controlHeight - 0.5)
        expect(down.height).toBeGreaterThanOrEqual(controlHeight - 0.5)
        expect(remove.height).toBeGreaterThanOrEqual(
          (coarse ? controlHeight : actionSize) - 0.5,
        )
        // the inputs and the buttons do not touch, the rows are separated by a divider rule
        expect(left.y).toBeGreaterThan(previousBottom)
        previousBottom = up.y + up.height
        if (number > 1) {
          await expect(row).toHaveCSS('border-top-color', dividerColour)
          await expect(row).toHaveCSS('border-top-width', '1px')
          await expect(row).toHaveCSS('padding-top', group)
        } else {
          await expect(row).toHaveCSS('border-top-width', '0px')
        }
      }
    }

    // the focus ring of each control is complete: it lies inside the window and inside every
    // ancestor that clips
    for (const control of [
      side(page, 2, 'left', lang),
      side(page, 2, 'right', lang),
      ...(await rows.nth(1).getByRole('button').all()),
    ]) {
      await control.focus()
      const ring = await control.evaluate((el) => {
        const style = getComputedStyle(el)
        const grow =
          parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
        const box = el.getBoundingClientRect()
        const outer = {
          left: box.left - grow,
          right: box.right + grow,
          top: box.top - grow,
          bottom: box.bottom + grow,
        }
        const clips: string[] = []
        for (let up = el.parentElement; up; up = up.parentElement) {
          const { overflowX, overflowY } = getComputedStyle(up)
          if (overflowX === 'visible' && overflowY === 'visible') continue
          const edge = up.getBoundingClientRect()
          // a scroll container does not clip the ring, it scrolls
          if (overflowX === 'auto' || overflowY === 'auto') continue
          if (
            outer.left < edge.left - 0.5 ||
            outer.right > edge.right + 0.5 ||
            outer.top < edge.top - 0.5 ||
            outer.bottom > edge.bottom + 0.5
          ) {
            clips.push(up.tagName)
          }
        }
        return {
          style: style.outlineStyle,
          width: parseFloat(style.outlineWidth),
          inside:
            outer.left >= 0 &&
            outer.right <= document.documentElement.clientWidth,
          clips,
        }
      })
      expect(ring.style).not.toBe('none')
      expect(ring.width).toBeGreaterThan(0)
      expect(ring.inside).toBe(true)
      expect(ring.clips).toEqual([])
    }

    await noSideScroll(page)
  })
}

test('[web-item-matching/R1-S6] "Add pair" scrolls the new row into view clear of the sticky footer', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a saved item with two pairs open, the page scrolled to the end of the list
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'matching',
    payload: { pairs: threePairs.slice(0, 2) },
  })
  await lesson.open(`?item=${item.id}`)
  await expect(rowsOf(page)).toHaveCount(2)
  await addButton(page).scrollIntoViewIfNeeded()
  const sent = recordRequests(page)

  // when the teacher presses "Add pair"
  await addButton(page).click()

  // then a third row is appended last with two empty inputs, the counter reads 3 of 25, focus
  // is on the new row's left input
  await expect(rowsOf(page)).toHaveCount(3)
  await expect(side(page, 3, 'left')).toHaveValue('')
  await expect(side(page, 3, 'right')).toHaveValue('')
  await expect(rowsOf(page).nth(2)).toContainText('Pair 3, left item')
  await expect(pane(page).getByText('Pairs: 3 of 25')).toBeVisible()
  await expect(side(page, 3, 'left')).toBeFocused()

  // and the new row is in the window and its left input is clear of the sticky footer and the
  // tab bar
  await expect(side(page, 3, 'left')).toBeInViewport({ ratio: 1 })
  expect(await notHidden(side(page, 3, 'left'))).toBe(true)
  const { overlaps, inWindow } = await coverage(page, side(page, 3, 'left'))
  expect(inWindow).toBe(true)
  for (const overlap of overlaps) expect(overlap).toBeLessThanOrEqual(0)

  // and no request was sent
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])
  await noSideScroll(page)
})

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-matching/R2-S1] The first Save of an untouched draft stops at the check, a message under each blank input (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open and untouched
    const lesson = await setup(page, playwright, baseURL, lang)
    await lesson.open()
    await pickMatching(page, lang)
    const sent = recordRequests(page)

    // when the teacher presses "Save"
    await saveButton(page, lang).click()

    // then no request is sent and each of the four inputs shows its message
    const text = copy(lang).items.matching.errors
    await expectMessage(side(page, 1, 'left', lang), text.left.REQUIRED)
    await expectMessage(side(page, 2, 'left', lang), text.left.REQUIRED)
    await expectMessage(side(page, 1, 'right', lang), text.right.REQUIRED)
    await expectMessage(side(page, 2, 'right', lang), text.right.REQUIRED)
    await settle(page)
    expect(sent.filter((request) => request.method() !== 'GET')).toEqual([])
    expect(sent.map((request) => request.url())).toEqual([])

    // and focus is on the left input of pair 1, no banner, "Save" is enabled with its label and
    // the note is as before
    await expect(side(page, 1, 'left', lang)).toBeFocused()
    await expect(pane(page, lang).getByRole('alert')).toHaveCount(0)
    await expect(saveButton(page, lang)).toBeEnabled()
    await expect(
      pane(page, lang).getByText(copy(lang).items.draft.notSaved, {
        exact: true,
      }),
    ).toBeVisible()
    await expect(rowsOf(page, lang)).toHaveCount(2)

    // and Enter in an input submits the form: the same check runs, with the typed text it
    // leaves that input unmarked, and still no request is sent
    await side(page, 1, 'left', lang).fill('a')
    await side(page, 1, 'left', lang).press('Enter')
    await expect(side(page, 1, 'left', lang)).not.toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expect(side(page, 2, 'right', lang)).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expectMessage(side(page, 1, 'right', lang), text.right.REQUIRED)
    await settle(page)
    expect(sent.map((request) => request.url())).toEqual([])
  })
}

// One limit the client does not check: the pairs, the backend's answer, the message.
const limitCases = [
  {
    name: 'a left of 101 letters',
    pairs: [
      ['a'.repeat(101), 'x'],
      ['b', 'y'],
    ],
    errors: [{ field: 'payload.pairs[0].left', code: 'TOO_LONG' }],
    marked: [[1, 'left']],
    side: 'left',
  },
  {
    name: 'two equal lefts of 101 letters',
    pairs: [
      ['a'.repeat(101), 'x'],
      ['a'.repeat(101), 'y'],
    ],
    errors: [
      { field: 'payload.pairs[0].left', code: 'TOO_LONG' },
      { field: 'payload.pairs[1].left', code: 'TOO_LONG' },
    ],
    marked: [
      [1, 'left'],
      [2, 'left'],
    ],
    side: 'left',
  },
  {
    name: 'a right of 101 Cyrillic letters',
    pairs: [
      ['a', 'я'.repeat(101)],
      ['b', 'y'],
    ],
    errors: [{ field: 'payload.pairs[0].right', code: 'TOO_LONG' }],
    marked: [[1, 'right']],
    side: 'right',
  },
] as const

for (const limit of limitCases) {
  test(`[web-item-matching/R2-S6] A limit the client does not check comes back from the real backend: ${limit.name}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open with the pairs
    const lesson = await setup(page, playwright, baseURL)
    await lesson.open()
    await pickMatching(page)
    const sent = recordRequests(page)
    await fillPairs(
      page,
      limit.pairs.map((pair) => [...pair]),
    )
    // all 101 letters are in the input: it has no maxlength
    const long = limit.side === 'left' ? limit.pairs[0][0] : limit.pairs[0][1]
    await expect(side(page, 1, limit.side)).toHaveValue(long)
    await expect(side(page, 1, limit.side)).not.toHaveAttribute(
      'maxlength',
      /.*/,
    )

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
    expect(problem.errors).toEqual(
      limit.errors.map((error) => expect.objectContaining(error)),
    )
    expect(problem.errors.map((error) => error.code)).not.toContain(
      'INVALID_FORMAT',
    )

    // and the message shows under the input of its row, which is marked and focused; the
    // typed text stays, no banner, no row with an id
    const message =
      limit.side === 'left'
        ? en.items.matching.errors.left.TOO_LONG
        : en.items.matching.errors.right.TOO_LONG
    for (const [number, which] of limit.marked) {
      await expectMessage(
        side(page, number, which),
        message.replace('{{max}}', '100'),
      )
    }
    await expect(
      side(page, limit.marked[0][0], limit.marked[0][1]),
    ).toBeFocused()
    await expect(pane(page).getByRole('alert')).toHaveCount(0)
    for (const [index, pair] of limit.pairs.entries()) {
      await expect(side(page, index + 1, 'left')).toHaveValue(pair[0])
      await expect(side(page, index + 1, 'right')).toHaveValue(pair[1])
    }
    await expect(page).toHaveURL(/\?item=new$/)
    const listed = (await (
      await page.request.get(`/api/${lesson.itemsPath}`)
    ).json()) as unknown[]
    expect(listed).toEqual([])

    // and at 360 the message wraps inside its row, the page has no side scroll and the focused
    // input is clear of the sticky footer and the tab bar
    const focused = side(page, limit.marked[0][0], limit.marked[0][1])
    const messageBox = await focused.evaluate((el) => {
      const id = el.getAttribute('aria-describedby')!.split(' ')[0]
      const node = document.getElementById(id)!
      const rect = node.getBoundingClientRect()
      return {
        right: rect.right,
        viewport: document.documentElement.clientWidth,
        clipped: node.scrollWidth - node.clientWidth,
        lines: rect.height / parseFloat(getComputedStyle(node).lineHeight),
      }
    })
    expect(messageBox.right).toBeLessThanOrEqual(messageBox.viewport)
    expect(messageBox.clipped).toBeLessThanOrEqual(0)
    if (phone) expect(messageBox.lines).toBeGreaterThan(1.5)
    await noSideScroll(page)
    expect(await notHidden(focused)).toBe(true)
    for (const overlap of (await coverage(page, focused)).overlaps)
      expect(overlap).toBeLessThanOrEqual(1)
  })
}

test('[web-item-matching/R2-S10] Twenty-five blank pairs keep the footer reachable', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a matching draft brought to 25 empty pairs by "Add pair"
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickMatching(page)
  for (let count = 2; count < 25; count++) await addButton(page).click()
  await expect(rowsOf(page)).toHaveCount(25)
  await expect(pane(page).getByText('Pairs: 25 of 25')).toBeVisible()
  await expect(addButton(page)).toBeDisabled()
  const sent = recordRequests(page)

  // when the teacher presses "Save"
  await saveButton(page).click()

  // then 50 messages stand under the 50 inputs, no banner, focus on the left input of pair 1
  await expect(
    pane(page).getByText(en.items.matching.errors.left.REQUIRED, {
      exact: true,
    }),
  ).toHaveCount(25)
  await expect(
    pane(page).getByText(en.items.matching.errors.right.REQUIRED, {
      exact: true,
    }),
  ).toHaveCount(25)
  await expect(pane(page).locator('input[aria-invalid="true"]')).toHaveCount(50)
  await expect(pane(page).getByRole('alert')).toHaveCount(0)
  await expect(side(page, 1, 'left')).toBeFocused()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])

  // and the page has no side scroll, the footer keeps its place in the window and the focused
  // input is clear of it and of the tab bar
  await noSideScroll(page)
  await expect(saveButton(page)).toBeInViewport({ ratio: 1 })
  expect(await notHidden(saveButton(page))).toBe(true)
  const footer = (await pane(page).locator('footer').boundingBox())!
  const viewport = page.viewportSize()!
  expect(footer.y).toBeGreaterThanOrEqual(0)
  expect(footer.y + footer.height).toBeLessThanOrEqual(viewport.height)
  const first = side(page, 1, 'left')
  await expect(first).toBeInViewport({ ratio: 1 })
  expect(await notHidden(first)).toBe(true)
  for (const overlap of (await coverage(page, first)).overlaps)
    expect(overlap).toBeLessThanOrEqual(0)
  // the last input scrolled to is clear of both too
  const last = side(page, 25, 'right')
  await last.scrollIntoViewIfNeeded()
  expect(await notHidden(last)).toBe(true)
  await last.focus()
  await expect(last).toBeInViewport({ ratio: 1 })
  for (const overlap of (await coverage(page, last)).overlaps)
    expect(overlap).toBeLessThanOrEqual(0)
})
