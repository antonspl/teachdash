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

// The True or false item type (web-item-true-false R1 to R3) against the real backend: the
// draft flow, the layout of a statement row, the keys of the radio groups, the limits the
// client does not check and the sticky footer. A run is 1280 CSS px wide on desktop-chromium
// and 360 on the two phone projects; a test that is for one kind says so in its first line.
// The wrap of the radios is asserted as a rule read from the DOM (a row is one line exactly
// when the widths and the gaps fit the container); a number is fixed only for `ru` at 360 on a
// touch pointer, where the margin is large. The widths the run measures are attached to the
// test as annotations. Keys are used only where a scenario asks for them (R2-S5).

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
const rowOf = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('group', {
    name: name(copy(lang).items.trueFalse.statementHeading, { number }),
    exact: true,
  })
const textOf = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('textbox', {
    name: name(copy(lang).items.trueFalse.statementName, { number }),
    exact: true,
  })
// The fieldset named by its legend and the row heading, "Correct answer, Statement 1". Chromium
// puts a space before the comma that the legend's visually hidden span adds (the name reads
// "Correct answer , Statement 1"), so the comma is matched with an optional space.
const answerGroup = (page: Page, number: number, lang: Lang = 'en') => {
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return pane(page, lang).getByRole('group', {
    name: new RegExp(
      `^${escape(copy(lang).items.trueFalse.answerLegend)} ?, ${escape(
        name(copy(lang).items.trueFalse.statementHeading, { number }),
      )}$`,
    ),
  })
}
const radioOf = (
  page: Page,
  number: number,
  answer: 'true' | 'false' | 'notStated',
  lang: Lang = 'en',
) =>
  answerGroup(page, number, lang).getByRole('radio', {
    name: copy(lang).items.trueFalse.answer[answer],
    exact: true,
  })
const allowBox = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('checkbox', {
    name: copy(lang).items.trueFalse.allowNotStated,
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
      title: name(copy(lang).items.trueFalse.statementHeading, { number }),
    }),
    exact: true,
  })
const removeButton = (page: Page, number: number, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: name(copy(lang).items.trueFalse.removeStatementFor, { number }),
    exact: true,
  })
const addStatement = (page: Page, lang: Lang = 'en') =>
  pane(page, lang).getByRole('button', {
    name: copy(lang).items.trueFalse.addStatement,
    exact: true,
  })

// "Add item", then the entry "True or false" (or «Верно или неверно»).
async function pickTrueFalse(page: Page, lang: Lang = 'en') {
  await page
    .getByRole('button', { name: copy(lang).items.add })
    .first()
    .click()
  await page
    .getByRole('list', { name: copy(lang).items.picker.label })
    .getByRole('button', {
      name: new RegExp(copy(lang).items.types.trueFalse.full),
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

// ---- The pick and the first Save (R1-S5), Discard (R1-S6) ----

const sentence = 'Water boils at 100 degrees Celsius at sea level.'

test('[web-item-true-false/R1-S5] A pick of "True or false" opens the draft and the first Save creates the item, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a lesson with a part holding no item, the picker open
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await expect(outline(page).getByRole('button')).toHaveCount(0)
  const sent = recordRequests(page)

  // when the teacher activates "True or false"
  await pickTrueFalse(page)

  // then no request was sent, the editor shows one statement with its text empty and "True"
  // checked, the setting unchecked, the counter, the three word buttons disabled and the muted
  // preview line in place of the box
  await expect(textOf(page, 1)).toHaveValue('')
  await expect(rowOf(page, 1)).toBeVisible()
  await expect(radioOf(page, 1, 'true')).toBeChecked()
  await expect(radioOf(page, 1, 'false')).not.toBeChecked()
  await expect(radioOf(page, 1, 'notStated')).toHaveCount(0)
  await expect(allowBox(page)).not.toBeChecked()
  await expect(pane(page).getByText('Statements: 1 of 25')).toBeVisible()
  await expect(wordButton(page, 'up', 1)).toBeDisabled()
  await expect(wordButton(page, 'down', 1)).toBeDisabled()
  await expect(removeButton(page, 1)).toBeDisabled()
  await expect(pane(page).getByText(en.items.draft.preview)).toBeVisible()
  await expect(pane(page).getByText(en.items.draft.notSaved)).toBeVisible()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])

  // and at 1280 the part holds one row with the note, at 360 no draft row is shown; the
  // address holds `?item=new`
  if (phone) {
    await expect(
      page.getByRole('list', { name: en.parts.listLabel }),
    ).toHaveCount(0)
    await expect(backButton(page)).toBeVisible()
  } else {
    await expect(outline(page).getByRole('button')).toHaveCount(1)
    await expect(
      outline(page).getByRole('button', {
        name: 'T / F, Not saved yet',
        exact: true,
      }),
    ).toBeVisible()
  }
  await expect(page).toHaveURL(/\?item=new$/)

  // when the statement is typed and "Save" is pressed once
  await textOf(page, 1).fill(sentence)
  expect(writes(sent)).toEqual([])
  const [response] = await Promise.all([
    postItem(page),
    saveButton(page).click(),
  ])

  // then exactly one POST was sent, with that body and no title key
  const posts = writes(sent)
  expect(posts).toHaveLength(1)
  expect(posts[0].postDataJSON()).toEqual({
    type: 'true-false',
    payload: {
      allowNotStated: false,
      statements: [{ text: sentence, answer: 'true' }],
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
      name: en.items.types.trueFalse.full,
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
      name: `T / F, ${sentence}`,
      exact: true,
    }),
  ).toBeVisible()
  const listed = (await (
    await page.request.get(`/api/${lesson.itemsPath}`)
  ).json()) as { id: string | number }[]
  expect(listed.map((item) => item.id)).toEqual([created.id])
  expect(writes(sent)).toHaveLength(1)
})

test('[web-item-true-false/R1-S6] Discarding an edited true-false draft sends nothing, against the real backend', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the draft open and edited with text in the statement
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickTrueFalse(page)
  const sent = recordRequests(page)
  await textOf(page, 1).fill(sentence)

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

// ---- The layout of a statement row (R2-S2) ----

const hundred = 'a'.repeat(100)
const layoutItem = {
  allowNotStated: true,
  statements: [
    { text: 'London is the capital of France.', answer: 'false' },
    { text: hundred, answer: 'not-stated' },
  ],
}

// The box of the ring of a focused control, grown by the outline width and offset.
async function ringOf(control: Locator) {
  await control.page().keyboard.press('Shift')
  await control.focus()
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

// The classes of the elements of a statement that a container query or a width media query
// of the page's own style sheets mentions.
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

const layoutWidths = () => (phone ? [360] : [1280, 1440, 1600, 1920])

for (const lang of ['en', 'ru'] as const) {
  test(`[web-item-true-false/R2-S2] A row is stacked at every width and nothing touches or overflows (${lang})`, async ({
    page,
    playwright,
    baseURL,
  }, info) => {
    // given an item with "Allow “not stated”" checked and two statements, one holding a word of
    // 100 letters
    const lesson = await setup(
      page,
      playwright,
      baseURL,
      lang,
      layoutWidths()[0],
    )
    const item = await post(page, lesson.itemsPath, {
      type: 'true-false',
      payload: layoutItem,
    })
    const coarse = await page.evaluate(
      () => window.matchMedia('(pointer: coarse)').matches,
    )
    expect(coarse, 'the phone projects have a touch pointer').toBe(phone)

    for (const width of layoutWidths()) {
      await page.setViewportSize({ width, height: 800 })
      await lesson.open(`?item=${item.id}`)
      await expect(radioOf(page, 2, 'notStated', lang)).toBeVisible()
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

      for (const number of [1, 2]) {
        const block = rowOf(page, number, lang)
        const area = textOf(page, number, lang)
        const group = answerGroup(page, number, lang)
        const legend = group.locator('legend')
        const radios = group.getByRole('radio')
        const labels = radios.locator('xpath=..')
        await expect(radios).toHaveCount(3)
        const list = labels.first().locator('xpath=..')

        // no container query and no width media query reaches the row
        expect(await widthRulesOn(block), at).toEqual([])

        // one stacked block: the text area and the fieldset as wide as the block, the fieldset
        // `--space-group` under the text area
        const [blockBox, areaBox, groupBox, legendBox] = await Promise.all(
          [block, area, group, legend].map((each) => rectOf(each)),
        )
        near(areaBox.width, blockBox.width)
        near(groupBox.width, blockBox.width)
        near(areaBox.x, blockBox.x)
        near(groupBox.x, blockBox.x)
        near(groupBox.y - bottom(areaBox), space.group, 1.5)
        const labelBoxes = await Promise.all(
          [0, 1, 2].map((each) => rectOf(labels.nth(each))),
        )
        const inputBoxes = await Promise.all(
          [0, 1, 2].map((each) => rectOf(radios.nth(each))),
        )

        // the left edges of the text area, the legend and the first label are the same, and
        // the native radio stands inside by the label padding
        near(legendBox.x, areaBox.x)
        near(labelBoxes[0].x, areaBox.x)
        const inset = (space.action - space.icon) / 2
        near(inputBoxes[0].x - legendBox.x, inset, 0.5)
        near(inputBoxes[0].width, space.icon, 0.5)
        near(centreY(inputBoxes[0]), centreY(labelBoxes[0]), 0.5)
        for (const label of labelBoxes) {
          expect(label.height).toBeGreaterThanOrEqual(space.action - 0.5)
        }

        // the radios: the gap is --space-inline across and between lines, and the row is one
        // line exactly when the labels and two gaps fit the content width (a thin margin is
        // not asserted, D24)
        const listBox = await rectOf(list)
        const gaps = await list.evaluate((el) => ({
          column: parseFloat(getComputedStyle(el).columnGap),
          row: parseFloat(getComputedStyle(el).rowGap),
        }))
        expect(gaps.column).toBeCloseTo(space.inline, 1)
        expect(gaps.row).toBeCloseTo(space.inline, 1)
        const needed =
          labelBoxes.reduce((sum, each) => sum + each.width, 0) +
          2 * space.inline
        const lines = new Set(labelBoxes.map((each) => Math.round(each.y))).size
        info.annotations.push({
          type: 'measured',
          description: `${at} row ${number}: form ${areaBox.width}, radios ${needed.toFixed(1)} of ${listBox.width}, lines ${lines}`,
        })
        const wrapped = needed > listBox.width
        if (Math.abs(needed - listBox.width) > 1) {
          expect(
            lines > 1,
            `${at} row ${number}: the row wraps by the rule`,
          ).toBe(wrapped)
        }
        if (lines === 1) {
          for (const [each, box] of labelBoxes.entries()) {
            if (each === 0) continue
            near(centreY(box), centreY(labelBoxes[0]))
            near(box.x - right(labelBoxes[each - 1]), space.inline)
          }
        } else {
          // the third radio stands below the first
          expect(labelBoxes[2].y).toBeGreaterThanOrEqual(
            bottom(labelBoxes[0]) + space.inline - 1,
          )
        }
        // no radio touches another, at least a gap apart on a line or between lines
        for (let a = 0; a < 3; a++) {
          for (let b = a + 1; b < 3; b++) {
            expect(touches(labelBoxes[a], labelBoxes[b])).toBe(false)
            const across = labelBoxes[b].x - right(labelBoxes[a])
            const down = labelBoxes[b].y - bottom(labelBoxes[a])
            expect(
              Math.max(across, down),
              `${at}: radios ${a} and ${b} are a gap apart`,
            ).toBeGreaterThanOrEqual(space.inline - 1)
          }
        }
        expect(labelBoxes[0].y).toBeGreaterThanOrEqual(bottom(legendBox) - 1)
        if (lang === 'ru' && phone) {
          // the fixed assertion: 371.3 against 336 on a touch pointer, two lines
          expect(lines, `${at}: the Russian row at 360 is two lines`).toBe(2)
          expect(labelBoxes[2].x).toBeCloseTo(labelBoxes[0].x, 0)
        }

        // the head: the heading and the three word buttons; it wraps under the heading by the
        // same rule, and the buttons are a control high and apart
        const heading = block.getByRole('heading', { level: 3 })
        const head = heading.locator('xpath=..')
        const buttons = head.getByRole('button')
        await expect(buttons).toHaveCount(3)
        const headBox = await rectOf(head)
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
            `${at} row ${number}: the head wraps by the rule`,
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

        // the 100-letter word wraps inside the text area
        if (number === 2) {
          expect(
            await area.evaluate((el) => el.scrollWidth - el.clientWidth),
          ).toBeLessThanOrEqual(0)
          expect(await area.inputValue()).toBe(hundred)
        }
      }

      // statements are told apart by a `--color-divider` top edge and `--space-section` of
      // padding, the first has none
      const first = rowOf(page, 1, lang).locator('xpath=..')
      const second = rowOf(page, 2, lang).locator('xpath=..')
      await expect(first).toHaveCSS('border-top-width', '0px')
      await expect(second).toHaveCSS('border-top-width', `${space.border}px`)
      await expect(second).toHaveCSS(
        'border-top-color',
        await resolved(page, 'border-top-color', 'var(--color-divider)'),
      )
      await expect(second).toHaveCSS('padding-top', `${space.section}px`)

      // the focus ring of each radio of row 1 is complete, stays inside its own label and
      // touches no neighbour, and each radio of row 2 is as well
      for (const number of [1, 2]) {
        const group = answerGroup(page, number, lang)
        const area = textOf(page, number, lang)
        const labels = group.getByRole('radio').locator('xpath=..')
        for (let each = 0; each < 3; each++) {
          const ring = await ringOf(group.getByRole('radio').nth(each))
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
          expect(touches(ring, await rectOf(area))).toBe(false)
        }
      }

      await noSideScroll(page)
    }
  })
}

// ---- The keys (R2-S5) ----

test("[web-item-true-false/R2-S5] An answer is a native radio, one group per row, and the keys are the browser's", async ({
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
  // given an item with "Allow “not stated”" and three statements answered False, True and
  // Not stated
  const lesson = await setup(page, playwright, baseURL)
  const item = await post(page, lesson.itemsPath, {
    type: 'true-false',
    payload: {
      allowNotStated: true,
      statements: [
        { text: 'One', answer: 'false' },
        { text: 'Two', answer: 'true' },
        { text: 'Three', answer: 'not-stated' },
      ],
    },
  })
  await lesson.open(`?item=${item.id}`)
  await expect(radioOf(page, 3, 'notStated')).toBeChecked()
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

  // then the radios of one statement share one name that no other statement shares
  const names = await Promise.all(
    [1, 2, 3].map(async (number) => {
      const found = await answerGroup(page, number)
        .getByRole('radio')
        .evaluateAll((all) => all.map((el) => (el as HTMLInputElement).name))
      expect(new Set(found).size).toBe(1)
      expect(found[0]).not.toBe('')
      return found[0]
    }),
  )
  expect(new Set(names).size).toBe(3)

  // when Tab goes from the text area of statement 1 into its radios, the checked one is the
  // only stop (the other radios are no stops on the way), and the next Tab leaves the group
  await textOf(page, 1).focus()
  await page.keyboard.press(tab)
  await expect(radioOf(page, 1, 'false')).toBeFocused()
  await page.keyboard.press(tab)
  await expect(wordButton(page, 'up', 2)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(radioOf(page, 1, 'false')).toBeFocused()

  // and ArrowDown and ArrowRight move the checked answer to the next radio, one change each,
  // ArrowUp and ArrowLeft move it back
  await page.keyboard.press('ArrowDown')
  await expect(radioOf(page, 1, 'notStated')).toBeChecked()
  await expect(radioOf(page, 1, 'notStated')).toBeFocused()
  await expect(radioOf(page, 1, 'false')).not.toBeChecked()
  expect(await changes()).toEqual(['Not stated'])
  await page.keyboard.press('ArrowUp')
  await expect(radioOf(page, 1, 'false')).toBeChecked()
  await page.keyboard.press('ArrowLeft')
  await expect(radioOf(page, 1, 'true')).toBeChecked()
  await page.keyboard.press('ArrowRight')
  await expect(radioOf(page, 1, 'false')).toBeChecked()
  expect(await changes()).toEqual(['Not stated', 'False', 'True', 'False'])

  // and Space checks a focused radio that is not checked, once
  await radioOf(page, 1, 'true').focus()
  await expect(radioOf(page, 1, 'true')).not.toBeChecked()
  await page.keyboard.press('Space')
  await expect(radioOf(page, 1, 'true')).toBeChecked()
  await expect(radioOf(page, 1, 'false')).not.toBeChecked()
  expect((await changes()).slice(4)).toEqual(['True'])

  // and the other statements kept their answers, and no request was sent
  await expect(radioOf(page, 2, 'true')).toBeChecked()
  await expect(radioOf(page, 3, 'notStated')).toBeChecked()
  await settle(page)
  expect(sent.map((request) => request.url())).toEqual([])

  // when the setting is switched off, statement 3 (and no other) has no answer checked; Tab
  // from its text area lands on its first radio, "True"
  await allowBox(page).uncheck()
  await expect(radioOf(page, 3, 'notStated')).toHaveCount(0)
  await expect(answerGroup(page, 3).getByRole('radio')).toHaveCount(2)
  await expect(radioOf(page, 3, 'true')).not.toBeChecked()
  await expect(radioOf(page, 3, 'false')).not.toBeChecked()
  await textOf(page, 3).focus()
  await page.keyboard.press(tab)
  await expect(radioOf(page, 3, 'true')).toBeFocused()

  // and Shift+Tab from the control below, "Add statement", lands on the first radio of the
  // group too (Linux Chromium)
  await addStatement(page).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(radioOf(page, 3, 'true')).toBeFocused()
  expect(writes(sent)).toEqual([])
})

// ---- The limits the client does not check (R3-S15), 25 blank statements (R3-S16) ----

const limitCases = [
  { name: 'a statement of 501 letters', letter: 'a' },
  { name: 'a statement of 501 Cyrillic letters', letter: 'я' },
] as const

for (const limit of limitCases) {
  test(`[web-item-true-false/R3-S15] A limit the client does not check comes back from the real backend: ${limit.name}`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given the draft open with an answered statement of 501 letters
    const lesson = await setup(page, playwright, baseURL)
    await lesson.open()
    await pickTrueFalse(page)
    const sent = recordRequests(page)
    const filled = limit.letter.repeat(501)
    await textOf(page, 1).fill(filled)
    await expect(textOf(page, 1)).not.toHaveAttribute('maxlength', /.*/)
    await expect(textOf(page, 1)).toHaveValue(filled)
    await expect(radioOf(page, 1, 'true')).toBeChecked()

    // when the teacher presses "Save"
    const [response] = await Promise.all([
      postItem(page),
      saveButton(page).click(),
    ])

    // then the check found no error and one POST was sent, and the answer is the 400 with
    // `TOO_LONG` at the text
    expect(writes(sent)).toHaveLength(1)
    expect(response.status()).toBe(400)
    const problem = (await response.json()) as {
      code: string
      errors: { field: string; code: string }[]
    }
    expect(problem.code).toBe('VALIDATION_FAILED')
    expect(problem.errors).toEqual([
      expect.objectContaining({
        field: 'payload.statements[0].text',
        code: 'TOO_LONG',
      }),
    ])

    // and the message shows under the text area, which is marked and focused, the typed text
    // stays, no banner, no row with an id
    const message = await expectMessage(
      textOf(page, 1),
      en.items.trueFalse.errors.text.TOO_LONG.replace('{{max, number}}', '500'),
    )
    await expect(pane(page).locator('[aria-invalid="true"]')).toHaveCount(1)
    await expect(textOf(page, 1)).toBeFocused()
    await expect(pane(page).getByRole('alert')).toHaveCount(0)
    await expect(textOf(page, 1)).toHaveValue(filled)
    await expect(page).toHaveURL(/\?item=new$/)
    const listed = (await (
      await page.request.get(`/api/${lesson.itemsPath}`)
    ).json()) as unknown[]
    expect(listed).toEqual([])

    // and the message wraps inside its block, the page has no side scroll and the focused
    // field is clear of the sticky footer and the tab bar
    expect(message.clipped).toBeLessThanOrEqual(0)
    expect(message.right).toBeLessThanOrEqual(page.viewportSize()!.width)
    await noSideScroll(page)
    await expectClear(page, textOf(page, 1))
  })
}

test('[web-item-true-false/R3-S16] Twenty-five blank statements keep the footer reachable', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a draft brought to 25 statements by "Add statement" with every text blank
  const lesson = await setup(page, playwright, baseURL)
  await lesson.open()
  await pickTrueFalse(page)
  for (let count = 1; count < 25; count++) await addStatement(page).click()
  await expect(
    pane(page).getByRole('heading', { level: 3, name: /^Statement \d+$/ }),
  ).toHaveCount(25)
  await expect(pane(page).getByText('Statements: 25 of 25')).toBeVisible()
  await expect(addStatement(page)).toBeDisabled()
  const sent = recordRequests(page)

  // when the teacher presses "Save"
  await saveButton(page).click()

  // then 25 messages stand under the 25 text areas, no banner, focus on the text area of
  // statement 1, no request
  await expect(
    pane(page).getByText(en.items.trueFalse.errors.text.REQUIRED, {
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
