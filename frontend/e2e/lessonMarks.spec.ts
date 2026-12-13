import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi } from './accounts'
import { settle } from './layout'

// The current-part marker of the lesson tree (web-content-structure R19) against mocked
// answers: its look, its place and the rows that must not move are browser layout.

type Part = { id: string; title: string; position: number }

const theory = (id: string, text: string, position = 1) => ({
  id,
  type: 'theory',
  title: null,
  payload: { text },
  position,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})

const threeParts: Part[] = [
  { id: 'p1', title: 'Vocabulary', position: 1 },
  { id: 'p2', title: 'Dialogues', position: 2 },
  { id: 'p3', title: 'Quiz', position: 3 },
]

// The lesson page of "Greetings" in "English B1": `parts` with two items each, unless
// `items` says otherwise; `lessons` before and after it make the tree longer.
async function mockLesson(
  page: Page,
  {
    parts = threeParts,
    items = (part: Part) => [
      theory(`${part.id}a`, `${part.title}: first text`),
      theory(`${part.id}b`, `${part.title}: second text`, 2),
    ],
    lessons = [
      { id: 'l1', title: 'Greetings', position: 1 },
      { id: 'l2', title: 'At the market', position: 2 },
    ],
    course = 'English B1',
  }: {
    parts?: Part[]
    items?: (part: Part) => unknown[]
    lessons?: { id: string; title: string; position: number }[]
    course?: string
  } = {},
) {
  await page.route('**/api/teacher/courses/c1', (route) =>
    route.fulfill({
      json: {
        id: 'c1',
        title: course,
        instructionLanguage: 'en',
        targetLanguage: null,
      },
    }),
  )
  await page.route('**/api/teacher/courses/c1/lessons', (route) =>
    route.fulfill({ json: lessons }),
  )
  await page.route('**/api/teacher/courses/c1/lessons/*/parts', (route) =>
    route.fulfill({
      json: route.request().url().includes('/lessons/l1/') ? parts : [],
    }),
  )
  await page.route(
    '**/api/teacher/courses/c1/lessons/l1/parts/*/items',
    (route) => {
      const id = /parts\/([^/]+)\/items/.exec(route.request().url())![1]
      const part = parts.find((entry) => entry.id === id)
      return route.fulfill({ json: part ? items(part) : [] })
    },
  )
}

const lessonUrl = '/teacher/courses/c1/lessons/l1'

const inPlace = (page: Page) =>
  page.getByRole('navigation', { name: en.tree.label })

function rowOf(page: Page, part: string, index = 0) {
  return page
    .getByRole('list', { name: `Items in “${part}”` })
    .getByRole('button')
    .nth(index)
}

async function ready(page: Page) {
  await expect(page.getByRole('button', { name: en.parts.add })).toBeVisible()
  await expect(page.getByText(en.ui.loading)).toHaveCount(0)
}

// The computed look of a part link and of its bar (the `::before` of the marked link).
async function lookOf(link: Locator) {
  return link.evaluate((element) => {
    const style = getComputedStyle(element)
    const bar = getComputedStyle(element, '::before')
    const parts = element.closest('ul')!.parentElement!
    const probe = document.createElement('span')
    document.body.append(probe)
    const colour = (token: string) => {
      probe.style.color = `var(${token})`
      return getComputedStyle(probe).color
    }
    const look = {
      weight: style.fontWeight,
      colour: style.color,
      background: style.backgroundColor,
      bar: bar.content === 'none' ? null : bar.borderInlineStartWidth,
      barColour: bar.borderInlineStartColor,
      barStart:
        bar.content === 'none'
          ? null
          : element.getBoundingClientRect().left + parseFloat(bar.left),
      barHeight: bar.content === 'none' ? null : parseFloat(bar.height),
      height: element.getBoundingClientRect().height,
      // The guide line is the border at the start edge of the lesson's part block.
      guideStart: parts.getBoundingClientRect().left,
      guideWidth: parseFloat(getComputedStyle(parts).borderInlineStartWidth),
      text: colour('--color-text'),
      muted: colour('--color-text-muted'),
      accent: colour('--color-accent'),
    }
    probe.remove()
    return look
  })
}

// Each part link's top and height, relative to the current lesson's link, so a scroll of the
// pane or the page does not count as a move.
async function rowsIn(container: Locator) {
  return container.evaluate((element) => {
    const lesson = element.querySelector('[aria-current="page"]')!
    const origin = lesson.getBoundingClientRect().top
    const current = lesson.closest('li')!
    return Array.from(current.querySelectorAll(':scope ul a')).map((link) => {
      const box = link.getBoundingClientRect()
      const [title, copy] = Array.from(link.children)
      const titleBox = title.getBoundingClientRect()
      return {
        name: link.textContent,
        top: box.top - origin,
        height: box.height,
        titleTop: titleBox.top - origin,
        titleHeight: titleBox.height,
        copyHeight: copy.getBoundingClientRect().height,
        middle: box.top + box.height / 2 - (titleBox.top + titleBox.height / 2),
      }
    })
  })
}

test('[web-content-structure/R19-S1] Selecting an item marks its part in the text colour, 600 and the bar, and no row moves', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the lesson at 1280 with no item selected
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLesson(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(lessonUrl)
  await ready(page)
  const tree = inPlace(page)
  const before = await rowsIn(tree)

  // when the teacher selects an item of "Dialogues" in the outline
  await rowOf(page, 'Dialogues').click()

  // then "Dialogues" is marked: text colour, 600 and the 3px accent bar over the guide line
  const dialogues = tree.getByRole('link', { name: 'Dialogues' })
  await expect(dialogues).toHaveAttribute('aria-current', 'true')
  const look = await lookOf(dialogues)
  expect(look.weight).toBe('600')
  expect(look.colour).toBe(look.text)
  expect(look.bar).toBe('3px')
  expect(look.barColour).toBe(look.accent)
  expect(look.barHeight).toBeCloseTo(look.height, 0)
  // the bar covers the guide line
  expect(look.barStart!).toBeLessThanOrEqual(look.guideStart)
  expect(look.barStart! + 3).toBeGreaterThanOrEqual(
    look.guideStart + look.guideWidth,
  )
  // and the other part links stay muted and regular, with no bar
  for (const name of ['Vocabulary', 'Quiz']) {
    const other = await lookOf(tree.getByRole('link', { name }))
    expect(other.weight, name).toBe('400')
    expect(other.colour, name).toBe(other.muted)
    expect(other.bar, name).toBeNull()
  }
  await expect(tree.locator('[aria-current="true"]')).toHaveCount(1)
  await expect(tree.getByRole('link', { name: 'Greetings' })).toHaveAttribute(
    'aria-current',
    'page',
  )

  // and the part rows keep their height and place
  await settle(page)
  const after = await rowsIn(tree)
  after.forEach((row, index) => {
    expect(Math.abs(row.top - before[index].top), row.name!).toBeLessThan(1)
    expect(Math.abs(row.height - before[index].height), row.name!).toBeLessThan(
      1,
    )
  })
})

test('[web-content-structure/R19-S2] The marker is told apart by its weight and the bar, with no fill', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the marker on "Dialogues"
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLesson(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${lessonUrl}?item=p2a`)
  await ready(page)
  const tree = inPlace(page)
  const dialogues = tree.getByRole('link', { name: 'Dialogues' })
  await expect(dialogues).toHaveAttribute('aria-current', 'true')
  await page.mouse.move(0, 0)

  // when the tree is shown
  const marked = await lookOf(dialogues)
  const other = await lookOf(tree.getByRole('link', { name: 'Quiz' }))

  // then it differs by weight and by the bar (a shape), not only by colour
  expect(marked.weight).toBe('600')
  expect(other.weight).toBe('400')
  expect(marked.bar).toBe('3px')
  expect(other.bar).toBeNull()
  // and the bar is the accent with no fill behind the link
  expect(marked.barColour).toBe(marked.accent)
  expect(marked.background).toBe('rgba(0, 0, 0, 0)')
})

test('[web-content-structure/R19-S15] A selection change neither expands the collapsed lesson nor scrolls the tree', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a tree that scrolls, an item of "Vocabulary" selected and "Greetings" collapsed
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const lessons = Array.from({ length: 40 }, (_, index) => ({
    id: index === 19 ? 'l1' : `m${index + 1}`,
    title: index === 19 ? 'Greetings' : `Lesson number ${index + 1}`,
    position: index + 1,
  }))
  await mockLesson(page, { lessons })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${lessonUrl}?item=p1a`)
  await ready(page)
  const tree = inPlace(page)
  await expect(tree.getByRole('link', { name: 'Vocabulary' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  const chevron = tree.getByRole('button', { name: 'Show parts: Greetings' })
  await chevron.click()
  await expect(chevron).toHaveAttribute('aria-expanded', 'false')
  await tree.evaluate((element) => element.scrollBy(0, 37))
  await settle(page)
  const scrolled = await tree.evaluate((element) => element.scrollTop)
  expect(scrolled).toBeGreaterThan(0)

  // when the teacher selects an item of "Quiz"
  await rowOf(page, 'Quiz').click()
  await expect(rowOf(page, 'Quiz')).toHaveAttribute('aria-current', 'true')
  await settle(page)

  // then "Greetings" stays collapsed, the tree has not scrolled and no part link is shown
  await expect(chevron).toHaveAttribute('aria-expanded', 'false')
  expect(await tree.evaluate((element) => element.scrollTop)).toBe(scrolled)
  await expect(tree.getByRole('link', { name: 'Quiz' })).toHaveCount(0)
  await expect(tree.locator('[aria-current="true"]')).toHaveCount(0)

  // and expanding "Greetings" again shows "Quiz" marked
  await chevron.click()
  await expect(tree.getByRole('link', { name: 'Quiz' })).toHaveAttribute(
    'aria-current',
    'true',
  )
})

test('[web-content-structure/R19-S16] The drawer shows the marker, focus stays on the current lesson, and the in-place tree shows it again', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the lesson page at 1024 CSS px with an item of "Dialogues" selected
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLesson(page)
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.goto(lessonUrl)
  await ready(page)
  await rowOf(page, 'Dialogues').click()
  await expect(rowOf(page, 'Dialogues')).toHaveAttribute('aria-current', 'true')

  // when the teacher presses "Show lessons"
  await page.getByRole('button', { name: en.tree.show }).click()
  const drawer = page.getByRole('dialog', { name: en.tree.label })
  await expect(drawer).toBeVisible()

  // then the drawer's "Dialogues" has aria-current="true" and the bar, focus is on the lesson
  const dialogues = drawer.getByRole('link', { name: 'Dialogues' })
  await expect(dialogues).toHaveAttribute('aria-current', 'true')
  const look = await lookOf(dialogues)
  expect(look.bar).toBe('3px')
  expect(look.weight).toBe('600')
  const lesson = drawer.getByRole('link', { name: 'Greetings' })
  await expect(lesson).toHaveAttribute('aria-current', 'page')
  await expect(lesson).toBeFocused()
  await expect(drawer.locator('[aria-current="true"]')).toHaveCount(1)

  // and at 80rem and wider, after "Hide" and "Show lessons", the in-place tree shows it again
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: en.tree.hide }).click()
  await page.getByRole('button', { name: en.tree.show }).click()
  await expect(
    inPlace(page).getByRole('link', { name: 'Dialogues' }),
  ).toHaveAttribute('aria-current', 'true')
})

test('[web-content-structure/R19-S17] At 360 CSS px there is no tree and no marker, in the editor and in the outline view', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given 360 CSS px with ?item naming an item of "Dialogues"
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockLesson(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto(`${lessonUrl}?item=p2a`)

  // when the editor view is shown
  const back = page.getByRole('button', { name: 'Back: Greetings' })
  await expect(back).toBeVisible()
  await expect(page.getByText('Dialogues: first text')).toBeVisible()

  // then there is no tree, no part link and nothing with aria-current="true"
  await expect(
    page.getByRole('navigation', { name: en.tree.label }),
  ).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Dialogues' })).toHaveCount(0)
  await expect(page.locator('[aria-current="true"]')).toHaveCount(0)

  // and the same in the outline view after the back button
  await back.click()
  await expect(
    page.getByRole('list', { name: en.parts.listLabel }),
  ).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: en.tree.label }),
  ).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Dialogues' })).toHaveCount(0)
  await expect(page.locator('[aria-current="true"]')).toHaveCount(0)
})

test('[web-content-structure/R19-S18] In Russian a 200-letter part title is marked, wraps, is never cut, and keeps its row height', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given the UI in Russian, «Лексика» and a 200-letter Cyrillic title without spaces
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  const longTitle = 'Я'.repeat(200)
  const parts: Part[] = [
    { id: 'p1', title: 'Лексика', position: 1 },
    { id: 'p2', title: longTitle, position: 2 },
    { id: 'p3', title: 'Тест', position: 3 },
  ]
  await mockLesson(page, {
    parts,
    course: 'Русский язык',
    lessons: [
      { id: 'l1', title: 'Приветствия', position: 1 },
      { id: 'l2', title: 'На рынке', position: 2 },
    ],
    items: (part) => [theory(`${part.id}a`, 'Текст')],
  })
  await chooseLanguage(page, 'ru')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(lessonUrl)
  await expect(page.getByRole('button', { name: ru.parts.add })).toBeVisible()
  const tree = page.getByRole('navigation', { name: ru.tree.label })
  await expect(tree.getByRole('link', { name: 'Тест' })).toBeVisible()
  await settle(page)
  const before = await rowsIn(tree)

  // when an item of the long-titled part is selected
  await page
    .getByRole('list', { name: `Элементы части «${longTitle}»` })
    .getByRole('button')
    .first()
    .click()

  // then its link is marked with the bar, wraps and is never cut
  const long = tree.getByRole('link', { name: longTitle })
  await expect(long).toHaveAttribute('aria-current', 'true')
  expect((await lookOf(long)).bar).toBe('3px')
  expect(await long.evaluate((node) => node.textContent)).toBe(longTitle)
  expect(
    await long.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true)
  expect((await long.boundingBox())!.height).toBeGreaterThan(100)
  // and the tree has no horizontal scroll
  expect(
    await tree.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true)
  // and «Лексика» is not marked, and no text in the tree is English
  await expect(tree.getByRole('link', { name: 'Лексика' })).not.toHaveAttribute(
    'aria-current',
    /.*/,
  )
  expect(await tree.innerText()).not.toMatch(/[A-Za-z]/)
  // and the long row is as tall marked as unmarked, and the rows below it do not move
  await settle(page)
  const after = await rowsIn(tree)
  after.forEach((row, index) => {
    expect(Math.abs(row.top - before[index].top), String(index)).toBeLessThan(1)
    expect(
      Math.abs(row.height - before[index].height),
      String(index),
    ).toBeLessThan(1)
  })
})

// 17 titles of 18 to 34 characters, words with spaces: some need one more line in 600.
const phrase = 'Short dialogues at the market and in the shop'
const stepped: Part[] = Array.from({ length: 17 }, (_, index) => {
  const length = 18 + index
  let title = phrase.slice(0, length)
  if (title.endsWith(' ')) title = `${title.slice(0, -1)}s`
  return { id: `s${index + 1}`, title, position: index + 1 }
})

for (const where of ['in place', 'drawer'] as const) {
  test(`[web-content-structure/R19-S19] Titles near the wrap point keep the rows still (${where})`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    // given 17 parts with titles stepped from 18 to 34 characters, one item each
    await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
    await mockLesson(page, {
      parts: stepped,
      items: (part) => [theory(`${part.id}a`, `Text of ${part.title}`)],
    })
    const width = where === 'in place' ? 1280 : 1024
    await page.setViewportSize({ width, height: 800 })
    await page.goto(lessonUrl)
    await ready(page)
    const drawer = page.getByRole('dialog', { name: en.tree.label })
    const tree = where === 'in place' ? inPlace(page) : drawer

    async function measure() {
      if (where === 'drawer') {
        await page.getByRole('button', { name: en.tree.show }).click()
        await expect(drawer).toBeVisible()
      }
      await settle(page)
      const rows = await rowsIn(tree)
      if (where === 'drawer') {
        await page.keyboard.press('Escape')
        await expect(drawer).toHaveCount(0)
      }
      return rows
    }

    // with no item selected
    const before = await measure()
    expect(before.map((row) => row.name)).toEqual(
      stepped.map((part) => part.title),
    )
    // the stepped titles cross the wrap point: some keep an empty reserved line unmarked
    expect(
      before.some((row) => row.copyHeight > row.titleHeight + 1),
      'a title whose 600 form needs one more line',
    ).toBe(true)
    // and a single-line title is centred in its row
    for (const row of before.filter(
      (entry) => Math.abs(entry.copyHeight - entry.titleHeight) < 1,
    )) {
      if (row.copyHeight < row.height - 1) {
        expect(Math.abs(row.middle), row.name!).toBeLessThan(1)
      }
    }

    // when the teacher selects the item of each part in turn
    for (const [index, part] of stepped.entries()) {
      await rowOf(page, part.title).click()
      await expect(rowOf(page, part.title)).toHaveAttribute(
        'aria-current',
        'true',
      )
      const rows = await measure()

      // then every part link keeps its height and top edge, and the marked title's first
      // line stays where it was
      rows.forEach((row, at) => {
        const label = `${part.title} selected, row ${at}`
        expect(Math.abs(row.top - before[at].top), label).toBeLessThan(1)
        expect(Math.abs(row.height - before[at].height), label).toBeLessThan(1)
      })
      expect(
        Math.abs(rows[index].titleTop - before[index].titleTop),
        part.title,
      ).toBeLessThan(1)
    }
  })
}
