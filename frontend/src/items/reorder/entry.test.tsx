import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { reorderEntry, type ReorderContent } from './entry'

// The reorder entry, `project`, `outlineText` and the View (web-item-reorder R1-S1 to R1-S3,
// R3-S1 to R3-S9 and R3-S14 to R3-S16, and the component part of R3-S10). The registry position
// of R1-S1 is read over the application's registry in `registered.test.tsx`; the look and the
// layout of R3-S10 to R3-S13 are computed styles, which are in `e2e/itemReorder.spec.ts`.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = reorderEntry.View
const NBSP = '\u00a0'

test.each([
  {
    ui: 'en',
    names: [
      'Order',
      'Ordering',
      'The student puts words, sentences or letters in order.',
    ],
  },
  {
    ui: 'ru',
    names: [
      'Порядок',
      'Расстановка по порядку',
      'Ученик расставляет слова, предложения или буквы по порядку.',
    ],
  },
])(
  '[web-item-reorder/R1-S1] The reorder entry, its names, its draft and no answer parts, UI language $ui',
  async ({ ui, names }) => {
    // given the UI language
    await i18next.changeLanguage(ui)

    // when the entry of the code `reorder` is read
    const entry = reorderEntry

    // then its names are the catalogue's keys and texts, and its icon is tReorder
    expect(entry.code).toBe('reorder')
    expect(entry.names).toEqual({
      short: 'items.types.reorder.short',
      full: 'items.types.reorder.full',
      description: 'items.types.reorder.description',
    })
    expect([
      i18next.t(entry.names.short),
      i18next.t(entry.names.full),
      i18next.t(entry.names.description),
    ]).toEqual(names)
    expect(entry.icon).toBe('tReorder')

    // and the starting payload is null and the draft one has an empty entry, a new object, a
    // new `entries` array and a new `units` array on each call, for either language
    const blank = { mode: 'words', entries: [{ units: [] }] }
    expect(entry.initialPayload('en')).toBeNull()
    expect(entry.initialPayload('ru')).toBeNull()
    expect(entry.draftPayload?.('en')).toEqual(blank)
    expect(entry.draftPayload?.('ru')).toEqual(blank)
    const first = entry.draftPayload?.('en') as {
      entries: { units: string[] }[]
    }
    const second = entry.draftPayload?.('en') as typeof first
    expect(first).not.toBe(second)
    expect(first.entries).not.toBe(second.entries)
    expect(first.entries[0].units).not.toBe(second.entries[0].units)

    // and it has no AnswerResult and no answerBody
    expect(entry.AnswerResult).toBeUndefined()
    expect(entry.answerBody).toBeUndefined()
  },
)

const WORDS = {
  mode: 'words',
  entries: [
    { units: ['I', 'like', 'green', 'apples'], hint: 'Say what Anna likes' },
    { units: ['She', 'reads', 'books'] },
  ],
}
const project = (payload: unknown) =>
  reorderEntry.project(payload as never) as ReorderContent
const outline = (payload: unknown) => reorderEntry.outlineText(payload as never)
const sortedOf = (units: string[]) => [...units].sort()
const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, at) => value === b[at])

test('[web-item-reorder/R1-S2] `project` gives the student shape, one shuffle per set of units, never the stored order', () => {
  // when `project` is called with the payload, twice
  const first = project(WORDS)
  const again = project(WORDS)

  // then the result has the keys `mode` and `entries` only, mode words, two entries, the hint
  // only for the entry that has a non-blank one, and no other key anywhere
  expect(Object.keys(first).sort()).toEqual(['entries', 'mode'])
  expect(first.mode).toBe('words')
  expect(first.entries).toHaveLength(2)
  expect(Object.keys(first.entries[0]).sort()).toEqual(['hint', 'units'])
  expect(first.entries[0].hint).toBe('Say what Anna likes')
  expect(Object.keys(first.entries[1])).toEqual(['units'])
  expect(JSON.stringify(first)).not.toMatch(/answer|correct|order|index/i)

  // and both calls are equal, the units are the stored ones as a multiset, and the order is
  // never the stored one
  expect(again).toEqual(first)
  expect(sortedOf(first.entries[0].units)).toEqual(
    sortedOf(['I', 'like', 'green', 'apples']),
  )
  expect(same(first.entries[0].units, ['I', 'like', 'green', 'apples'])).toBe(
    false,
  )
  expect(same(first.entries[1].units, ['She', 'reads', 'books'])).toBe(false)

  // and the same units in every other stored order, in two letters and with a repeat, are
  // never shown in the stored order either
  const units = ['I', 'like', 'green', 'apples']
  for (const stored of [
    ['apples', 'green', 'like', 'I'],
    sortedOf(units),
    first.entries[0].units,
    ['like', 'I', 'apples', 'green'],
    ['green', 'apples', 'I', 'like'],
  ]) {
    const result = project({ entries: [{ units: stored }] }).entries[0].units
    expect(sortedOf(result)).toEqual(sortedOf(units))
    expect(same(result, stored)).toBe(false)
  }
  for (const stored of [
    ['a', 'b'],
    ['b', 'a'],
  ]) {
    expect(
      same(project({ entries: [{ units: stored }] }).entries[0].units, stored),
    ).toBe(false)
  }
  for (const stored of [
    ['go', 'go', 'went'],
    ['go', 'went', 'go'],
    ['went', 'go', 'go'],
  ]) {
    const result = project({ entries: [{ units: stored }] }).entries[0].units
    expect(sortedOf(result)).toEqual(['go', 'go', 'went'])
    expect(same(result, stored)).toBe(false)
  }
})

test('[web-item-reorder/R1-S2] `project` leaves out what is not usable, reads the mode, and is total', () => {
  // a hint that is blank or not a text is omitted
  expect(
    project({ entries: [{ units: ['a', 'b'], hint: '  ' }] }).entries,
  ).toEqual([{ units: expect.any(Array) }])
  expect(
    Object.keys(
      project({ entries: [{ units: ['a', 'b'], hint: 5 }] }).entries[0],
    ),
  ).toEqual(['units'])

  // a one-unit entry, an empty one, a null one and one whose units are a text are left out
  expect(
    project({
      entries: [
        { units: ['a'] },
        { units: [] },
        null,
        { units: 'x' },
        { units: ['b', 'c'] },
      ],
    }).entries,
  ).toHaveLength(1)

  // the units that are not texts or are blank are dropped from their entry
  const mixed = project({ entries: [{ units: [null, 5, '  ', 'x', 'y'] }] })
  expect(sortedOf(mixed.entries[0].units)).toEqual(['x', 'y'])
  expect(project({ entries: [{ units: [null, 'x', ' '] }] }).entries).toEqual(
    [],
  )

  // the three modes are kept, any other reads as words
  expect(project({ mode: 'letters', entries: [] }).mode).toBe('letters')
  expect(project({ mode: 'sentences', entries: [] }).mode).toBe('sentences')
  expect(project({ mode: 'paragraphs', entries: [] }).mode).toBe('words')

  // `null`, `{"entries": "x"}` and `{}` give an empty result and never throw
  for (const payload of [null, { entries: 'x' }, {}, 5, 'x', []]) {
    expect(project(payload)).toEqual({ mode: 'words', entries: [] })
  }
})

test('[web-item-reorder/R1-S3] `outlineText` gives the first entry units joined and never throws', () => {
  expect(outline(WORDS)).toBe('I like green apples')
  expect(
    outline({
      mode: 'sentences',
      entries: [{ units: ['First, wash the rice.', 'Then boil it.'] }],
    }),
  ).toBe('First, wash the rice. Then boil it.')
  expect(
    outline({ mode: 'letters', entries: [{ units: ['c', 'a', 't'] }] }),
  ).toBe('cat')
  expect(
    outline({ mode: 'letters', entries: [{ units: ['ch', 'a', 't'] }] }),
  ).toBe('ch a t')
  expect(outline({ mode: 'letters', entries: [{ units: ['é', 'a'] }] })).toBe(
    'éa',
  )
  expect(outline({ mode: 'letters', entries: [{ units: ['é', 'a'] }] })).toBe(
    'éa',
  )
  expect(
    outline({
      mode: 'words',
      entries: [{ units: [] }, { units: ['a', 'b'] }],
    }),
  ).toBe('')
  expect(outline({ entries: [null, { units: ['a', 'b'] }] })).toBe('a b')
  expect(outline({ mode: 'words', entries: [{ units: [5, 'a', 'b'] }] })).toBe(
    'a b',
  )
  expect(outline(null)).toBe('')
  expect(outline({ entries: 'x' })).toBe('')
  // and the text is never clamped
  const long = 'x'.repeat(300)
  expect(outline({ entries: [{ units: [long, 'y'] }] })).toBe(`${long} y`)
})

const ENTRIES = {
  mode: 'words',
  entries: [
    {
      units: ['apples', 'I', 'green', 'like'],
      hint: 'Say what Anna likes',
    },
    { units: ['books', 'She', 'reads'] },
  ],
} as ReorderContent
const ONE = { mode: 'words', entries: [ENTRIES.entries[0]] } as ReorderContent

const show = (content: unknown, lang = 'en') =>
  render(<View content={content as ReorderContent} lang={lang} />)
const lines = () =>
  screen.getAllByRole('list', { name: /^(Your answer|Ваш ответ)$/ })
const banks = () =>
  screen.getAllByRole('list', {
    name: /(to choose from|на выбор)$/,
  })
const texts = (list: HTMLElement) =>
  within(list)
    .queryAllByRole('button')
    .map((button) => button.textContent)
const buttonIn = (list: HTMLElement, name: string, nth = 0) =>
  within(list).getAllByRole('button', { name })[nth]
const press = (list: HTMLElement, name: string, nth = 0) =>
  fireEvent.click(buttonIn(list, name, nth))
const status = () => screen.getByRole('status').textContent
const startAgain = (nth = 0) =>
  screen.getAllByRole('button', {
    name: /^(Start again|Начать заново)$/,
  })[nth] as HTMLButtonElement
// Where focus is: the name of its list (or the button's own name) and its text.
const focused = () => {
  const node = document.activeElement as HTMLElement
  return [
    node.closest('ol, ul')?.getAttribute('aria-label') ?? node.tagName,
    node.textContent,
  ]
}

test.each([
  {
    ui: 'en',
    lang: 'en',
    content: ENTRIES,
    instruction:
      'Select the words in the correct order. Select a word in your answer to take it back.',
    answer: 'Your answer',
    bank: 'Words to choose from',
    empty: 'Your answer appears here.',
    start: 'Start again',
    group: ['Exercise 1', 'Exercise 2'],
    first: ['apples', 'I', 'green', 'like'],
  },
  {
    ui: 'ru',
    lang: 'ru',
    content: {
      mode: 'words',
      entries: [
        {
          units: ['яблоки', 'Я', 'зелёные', 'люблю'],
          hint: 'Скажи, что любит Анна',
        },
        { units: ['книги', 'Она', 'читает'] },
      ],
    },
    instruction:
      'Выбирайте слова в правильном порядке. Чтобы вернуть слово, выберите его в своём ответе.',
    answer: 'Ваш ответ',
    bank: 'Слова на выбор',
    empty: 'Здесь появится ваш ответ.',
    start: 'Начать заново',
    group: ['Упражнение 1', 'Упражнение 2'],
    first: ['яблоки', 'Я', 'зелёные', 'люблю'],
  },
])(
  '[web-item-reorder/R3-S1] The view shows per entry an answer line, the hint, the units and "Start again", UI language $ui',
  async ({
    ui,
    lang,
    content,
    instruction,
    answer,
    bank,
    empty,
    start,
    group,
    first,
  }) => {
    // given the content and the UI language
    await i18next.changeLanguage(ui)

    // when the View is shown with no answer, onAnswer, disabled or errors prop
    const { container } = show(content, lang)

    // then the static instruction is a plain muted line, not a live region
    const line = screen.getByText(instruction)
    expect(line.tagName).toBe('P')
    expect(line.closest('[role="status"], [aria-live]')).toBeNull()

    // and two groups named Exercise 1 and 2 follow, each with a caption
    const groups = screen.getAllByRole('group')
    expect(groups.map((g) => g.firstElementChild!.textContent)).toEqual(group)
    expect(screen.getByRole('group', { name: group[0] })).toBe(groups[0])

    // and in each group, in this DOM order: the caption, the answer line with its empty text,
    // the hint, the bank and "Start again"
    const hint = (content as ReorderContent).entries[0].hint!
    expect(groups[0].textContent).toBe(
      `${group[0]}${empty}${hint}${first.join('')}${start}`,
    )
    expect(
      within(groups[0]).getByRole('list', { name: answer }).children,
    ).toHaveLength(0)
    expect(texts(within(groups[0]).getByRole('list', { name: bank }))).toEqual(
      first,
    )
    expect(
      (
        within(groups[0]).getByRole('button', {
          name: start,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(groups[1].textContent).not.toContain(hint)

    // and the hint carries the content language, every unit is a native button of type
    // `button` with no `aria-pressed`, and the DOM holds no data-* attribute
    expect(screen.getByText(hint).getAttribute('lang')).toBe(lang)
    for (const button of within(groups[0]).getAllByRole('button')) {
      expect(button.getAttribute('type')).toBe('button')
      expect(button.hasAttribute('aria-pressed')).toBe(false)
    }
    for (const element of Array.from(container.querySelectorAll('*'))) {
      expect(
        element.getAttributeNames().filter((name) => name.startsWith('data-')),
      ).toEqual([])
    }
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(status()).toBe('')
  },
)

test('[web-item-reorder/R3-S1] One entry shows no group and no caption', () => {
  // given one entry, when the View is shown
  show(ONE)

  // then no group stands, and the lists are there
  expect(screen.queryAllByRole('group')).toHaveLength(0)
  expect(screen.queryByText('Exercise 1')).toBeNull()
  expect(texts(banks()[0])).toEqual(['apples', 'I', 'green', 'like'])
})

test('[web-item-reorder/R3-S1] The units and the hint are shown as characters, never as markup', () => {
  // given units that look like markup and a hint that does
  const { container } = show({
    mode: 'words',
    entries: [
      {
        units: ['<b>x</b>', '**a**', '$$a$$', '[l](u)'],
        hint: '<b>h</b> **x**',
      },
    ],
  })

  // then the buttons hold the characters, the hint too, and no element is made from them
  expect(texts(banks()[0]).sort()).toEqual(
    ['<b>x</b>', '**a**', '$$a$$', '[l](u)'].sort(),
  )
  expect(screen.getByText('<b>h</b> **x**')).toBeTruthy()
  expect(container.querySelector('b, strong, a, .katex, em, code')).toBeNull()
})

test('[web-item-reorder/R3-S1] Equal units are two separate buttons', () => {
  // given the units go, went, go
  show({ mode: 'words', entries: [{ units: ['go', 'went', 'go'] }] })

  // then two buttons are named "go", at the first and the third place of the list
  const items = within(banks()[0]).getAllByRole('listitem')
  expect(items.map((item) => item.textContent)).toEqual(['go', 'went', 'go'])
  expect(
    within(banks()[0]).getAllByRole('button', { name: 'go' }),
  ).toHaveLength(2)
})

test('[web-item-reorder/R3-S2] A press on a unit appends it to the line, in the order of the presses', () => {
  // given the first entry
  show(ENTRIES)
  const [line] = lines()
  const [bank] = banks()
  const requests = vi.spyOn(globalThis, 'fetch')

  // when "green" is pressed
  press(bank, 'green')

  // then it left the bank and stands alone in the line, the empty text is gone and
  // "Start again" is enabled
  expect(texts(bank)).toEqual(['apples', 'I', 'like'])
  expect(texts(line)).toEqual(['green'])
  expect(
    within(screen.getAllByRole('group')[0]).queryByText(
      'Your answer appears here.',
    ),
  ).toBeNull()
  expect(startAgain().disabled).toBe(false)

  // and after "I" the line reads green, I and the bank apples, like
  press(bank, 'I')
  expect(texts(line)).toEqual(['green', 'I'])
  expect(texts(bank)).toEqual(['apples', 'like'])

  // and the hint and the other entry are unchanged, and no request is sent
  expect(screen.getByText('Say what Anna likes')).toBeTruthy()
  expect(texts(banks()[1])).toEqual(['books', 'She', 'reads'])
  expect(requests).not.toHaveBeenCalled()
})

test.each([{ ui: 'en' }, { ui: 'ru' }])(
  '[web-item-reorder/R3-S3] After a pick focus goes to the unit that took its place, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const units = ['apples', 'I', 'green', 'like']
    const content = { mode: 'words', entries: [{ units }] }
    const cases = [
      { press: 'I', focus: 'green' },
      { press: 'apples', focus: 'I' },
      { press: 'like', focus: 'green' },
    ]
    for (const one of cases) {
      // given a fresh copy
      cleanup()
      show(content, ui)

      // when a unit is pressed
      press(banks()[0], one.press)

      // then focus is on the unit that took its place, in the bank, never on the body
      expect(focused()).toEqual([
        i18next.t('items.reorder.view.bankName.words'),
        one.focus,
      ])
      expect(document.activeElement).not.toBe(document.body)
    }
  },
)

test.each([{ ui: 'en' }, { ui: 'ru' }])(
  '[web-item-reorder/R3-S4] After the last unit of the bank is placed focus goes to the last unit of the line, UI language $ui',
  async ({ ui }) => {
    // given "apples", "I" and "green" placed, only "like" in the bank
    await i18next.changeLanguage(ui)
    show(
      { mode: 'words', entries: [{ units: ['apples', 'I', 'green', 'like'] }] },
      ui,
    )
    for (const name of ['apples', 'I', 'green']) press(banks()[0], name)

    // when "like" is pressed
    press(banks()[0], 'like')

    // then the bank is empty, the line reads in the order of the presses, "Start again" is
    // enabled and focus is on "like" in the line
    expect(texts(banks()[0])).toEqual([])
    expect(texts(lines()[0])).toEqual(['apples', 'I', 'green', 'like'])
    expect(startAgain().disabled).toBe(false)
    expect(focused()).toEqual([
      i18next.t('items.reorder.view.answerName'),
      'like',
    ])

    // and the status ends with the all-placed sentence
    expect(status()).toMatch(
      ui === 'en' ? /All words are placed\.$/ : /Все слова выбраны\.$/,
    )

    // and one more press on the focused unit takes it back instead of reaching "Start again"
    fireEvent.click(document.activeElement!)
    expect(texts(lines()[0])).toEqual(['apples', 'I', 'green'])
    expect(startAgain().disabled).toBe(false)
  },
)

test.each([{ ui: 'en' }, { ui: 'ru' }])(
  '[web-item-reorder/R3-S5] A press on a unit of the line takes it back, and focus goes to the unit that took its place, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const placedOrder = ['I', 'green', 'like', 'apples']
    const content = {
      mode: 'words',
      entries: [{ units: ['apples', 'I', 'green', 'like'] }],
    }
    const cases = [
      {
        press: 'green',
        line: ['I', 'like', 'apples'],
        focus: 'like',
        status: ['Taken back. 3 of 4 placed.', 'Возвращено. Выбрано 3 из 4.'],
      },
      { press: 'I', line: ['green', 'like', 'apples'], focus: 'green' },
      { press: 'apples', line: ['I', 'green', 'like'], focus: 'like' },
    ]
    for (const one of cases) {
      // given all four placed in the order I, green, like, apples
      cleanup()
      show(content, ui)
      for (const name of placedOrder) press(banks()[0], name)

      // when a unit of the line is pressed
      press(lines()[0], one.press)

      // then the line lost it, and focus is on the unit that took its place in the line
      expect(texts(lines()[0])).toEqual(one.line)
      expect(texts(banks()[0])).toEqual([one.press])
      expect(focused()).toEqual([
        i18next.t('items.reorder.view.answerName'),
        one.focus,
      ])
      if (one.status) expect(status()).toBe(one.status[ui === 'en' ? 0 : 1])
    }
  },
)

test.each([{ ui: 'en' }, { ui: 'ru' }])(
  '[web-item-reorder/R3-S6] Taking back the only unit of the line puts focus on the unit that returned to the bank, UI language $ui',
  async ({ ui }) => {
    // given "green" placed alone
    await i18next.changeLanguage(ui)
    show(
      { mode: 'words', entries: [{ units: ['apples', 'I', 'green', 'like'] }] },
      ui,
    )
    press(banks()[0], 'green')

    // when "green" is pressed in the line
    press(lines()[0], 'green')

    // then the line is empty again, the bank is in the received order, "Start again" is
    // disabled again and focus is on "green" in the bank
    expect(texts(lines()[0])).toEqual([])
    expect(
      screen.getByText(i18next.t('items.reorder.view.answerEmpty')),
    ).toBeTruthy()
    expect(texts(banks()[0])).toEqual(['apples', 'I', 'green', 'like'])
    expect(startAgain().disabled).toBe(true)
    expect(status()).toBe(
      ui === 'en'
        ? 'Taken back. 0 of 4 placed.'
        : 'Возвращено. Выбрано 0 из 4.',
    )
    expect(focused()).toEqual([
      i18next.t('items.reorder.view.bankName.words'),
      'green',
    ])
  },
)

test('[web-item-reorder/R3-S7] A taken-back unit returns to its own slot, and equal units are told apart by slot', () => {
  // given the units go, went, go
  show({ mode: 'words', entries: [{ units: ['go', 'went', 'go'] }] })

  // when the third "go" is pressed, then the first "go"
  press(banks()[0], 'go', 1)
  press(banks()[0], 'go', 0)

  // then the line reads go, go and the bank went
  expect(texts(lines()[0])).toEqual(['go', 'go'])
  expect(texts(banks()[0])).toEqual(['went'])
  const [slotThree, slotOne] = within(lines()[0]).getAllByRole('button')

  // and when the first unit of the line (slot 3) is taken back, the bank reads went, go (the
  // unit of slot 3 stands after "went") and focus is on the remaining unit of the line, slot 1
  fireEvent.click(slotThree)
  expect(texts(banks()[0])).toEqual(['went', 'go'])
  expect(texts(lines()[0])).toEqual(['go'])
  expect(document.activeElement).toBe(slotOne)

  // and when the remaining one is taken back, the bank reads go, went, go and focus is on the
  // first button of the bank, the unit of slot 1 that has just returned
  fireEvent.click(slotOne)
  expect(texts(banks()[0])).toEqual(['go', 'went', 'go'])
  expect(document.activeElement).toBe(
    within(banks()[0]).getAllByRole('button')[0],
  )
})

test.each([{ ui: 'en' }, { ui: 'ru' }])(
  '[web-item-reorder/R3-S8] "Start again" clears the line, and focus goes to the first unit of the bank, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const content = {
      mode: 'words',
      entries: [{ units: ['apples', 'I', 'green', 'like'] }],
    }
    for (const placed of [
      ['green', 'I'],
      ['apples', 'I', 'green', 'like'],
    ]) {
      // given some units placed, in a further run all of them
      cleanup()
      show(content, ui)
      for (const name of placed) press(banks()[0], name)

      // when "Start again" is pressed
      fireEvent.click(startAgain())

      // then the line is empty, the bank is back in the received order, the status says it and
      // focus is on the first bank unit, never on the disabled "Start again"
      expect(texts(lines()[0])).toEqual([])
      expect(texts(banks()[0])).toEqual(['apples', 'I', 'green', 'like'])
      expect(status()).toBe(
        ui === 'en'
          ? 'Started again. 0 of 4 placed.'
          : 'Начато заново. Выбрано 0 из 4.',
      )
      expect(focused()).toEqual([
        i18next.t('items.reorder.view.bankName.words'),
        'apples',
      ])
      expect(startAgain().disabled).toBe(true)
    }
  },
)

test.each([
  {
    ui: 'en',
    steps: [
      'Exercise 1: Placed at position 1 of 4.',
      'Exercise 1: Taken back. 0 of 4 placed.',
      'Exercise 1: Placed at position 4 of 4. All words are placed.',
      'Exercise 1: Started again. 0 of 4 placed.',
      'Exercise 2: Placed at position 1 of 3.',
    ],
    one: ['Placed at position 1 of 4.', 'Taken back. 0 of 4 placed.'],
  },
  {
    ui: 'ru',
    steps: [
      'Упражнение 1: Выбрано: позиция 1 из 4.',
      'Упражнение 1: Возвращено. Выбрано 0 из 4.',
      'Упражнение 1: Выбрано: позиция 4 из 4. Все слова выбраны.',
      'Упражнение 1: Начато заново. Выбрано 0 из 4.',
      'Упражнение 2: Выбрано: позиция 1 из 3.',
    ],
    one: ['Выбрано: позиция 1 из 4.', 'Возвращено. Выбрано 0 из 4.'],
  },
])(
  '[web-item-reorder/R3-S9] One polite status says each action once, with the exercise number when there are several, UI language $ui',
  async ({ ui, steps, one }) => {
    await i18next.changeLanguage(ui)
    // given two entries, and the status empty at mount
    const content = {
      mode: 'words',
      entries: [
        { units: ['apples', 'I', 'green', 'like'] },
        { units: ['books', 'She', 'reads'] },
      ],
    }
    const { container } = show(content, ui)
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(status()).toBe('')

    // when "green" is placed in exercise 1, taken back, all four placed, "Start again", and
    // "books" placed in exercise 2
    const [line1] = lines()
    press(banks()[0], 'green')
    expect(status()).toBe(steps[0])
    press(line1, 'green')
    expect(status()).toBe(steps[1])
    for (const name of ['apples', 'I', 'green', 'like']) press(banks()[0], name)
    expect(status()).toBe(steps[2])
    fireEvent.click(startAgain(0))
    expect(status()).toBe(steps[3])
    press(banks()[1], 'books')
    expect(status()).toBe(steps[4])

    // then no text holds a unit's text
    for (const text of steps) expect(text).not.toMatch(/books|green/)

    // and with one entry the same texts carry no exercise prefix
    cleanup()
    show({ mode: 'words', entries: [content.entries[0]] }, ui)
    press(banks()[0], 'green')
    expect(status()).toBe(one[0])
    press(lines()[0], 'green')
    expect(status()).toBe(one[1])
  },
)

test('[web-item-reorder/R3-S10] Letters show the line joined without spaces, and the nouns follow the mode', async () => {
  // given a letters content t, c, a
  const { unmount } = show({
    mode: 'letters',
    entries: [{ units: ['t', 'c', 'a'] }],
  })

  // when "c", "a", "t" are pressed
  for (const name of ['c', 'a', 't']) press(banks()[0], name)

  // then the line reads "cat" as one string, and the nouns are the letters'
  expect(lines()[0].textContent).toBe('cat')
  expect(
    screen.getByText(
      'Select the letters in the correct order. Select a letter in your answer to take it back.',
    ),
  ).toBeTruthy()
  expect(
    screen.getByRole('list', { name: 'Letters to choose from' }),
  ).toBeTruthy()
  expect(status()).toMatch(/All letters are placed\.$/)
  unmount()

  // and a unit of two letters makes "chat"
  show({ mode: 'letters', entries: [{ units: ['a', 'ch', 't'] }] })
  for (const name of ['ch', 'a', 't']) press(banks()[0], name)
  expect(lines()[0].textContent).toBe('chat')
  cleanup()

  // and in words the line text has a space between the units
  show({ mode: 'words', entries: [{ units: ['a', 'b', 'c'] }] })
  for (const name of ['c', 'a']) press(banks()[0], name)
  expect(lines()[0].textContent).toBe('c a')
  cleanup()

  // and sentences name sentences
  show({ mode: 'sentences', entries: [{ units: ['One.', 'Two.'] }] })
  press(banks()[0], 'Two.')
  press(banks()[0], 'One.')
  expect(
    screen.getByText(
      'Select the sentences in the correct order. Select a sentence in your answer to take it back.',
    ),
  ).toBeTruthy()
  expect(
    screen.getByRole('list', { name: 'Sentences to choose from' }),
  ).toBeTruthy()
  expect(status()).toMatch(/All sentences are placed\.$/)
  cleanup()

  // and the Russian letters run
  await i18next.changeLanguage('ru')
  show({ mode: 'letters', entries: [{ units: ['т', 'к', 'о'] }] }, 'ru')
  for (const name of ['к', 'о', 'т']) press(banks()[0], name)
  expect(lines()[0].textContent).toBe('кот')
  expect(screen.getByRole('list', { name: 'Буквы на выбор' })).toBeTruthy()
  expect(status()).toMatch(/Все буквы выбраны\.$/)
})

test('[web-item-reorder/R3-S14] The picks are kept by slot while the units of their entry are unchanged', () => {
  // given "green" placed in exercise 1 and "books" in exercise 2
  const { rerender } = show(ENTRIES)
  press(banks()[0], 'green')
  press(banks()[1], 'books')
  const again = (content: unknown) =>
    rerender(<View content={content as ReorderContent} lang="en" />)
  const entries = ENTRIES.entries

  // when the hint of the first entry changes, both picks stay
  again({
    mode: 'words',
    entries: [{ ...entries[0], hint: 'Another hint' }, entries[1]],
  })
  expect(texts(lines()[0])).toEqual(['green'])
  expect(texts(lines()[1])).toEqual(['books'])

  // and re-rendering with an equal content changes nothing
  again({
    mode: 'words',
    entries: [{ ...entries[0], hint: 'Another hint' }, entries[1]],
  })
  expect(texts(lines()[0])).toEqual(['green'])

  // and when the units of exercise 2 change, exercise 1 keeps its pick and 2 is empty
  again({
    mode: 'words',
    entries: [
      { ...entries[0], hint: 'Another hint' },
      { units: ['books', 'She', 'writes'] },
    ],
  })
  expect(texts(lines()[0])).toEqual(['green'])
  expect(texts(lines()[1])).toEqual([])
  press(banks()[1], 'books')
  expect(texts(lines()[1])).toEqual(['books'])

  // and when one unit of exercise 1 changes its line is empty and the pick of 2 stays
  again({
    mode: 'words',
    entries: [
      { units: ['apples', 'I', 'greens', 'like'] },
      { units: ['books', 'She', 'writes'] },
    ],
  })
  expect(texts(lines()[0])).toEqual([])
  expect(texts(lines()[1])).toEqual(['books'])

  // and the same units in another order drop that entry's picks too
  press(banks()[0], 'I')
  expect(texts(lines()[0])).toEqual(['I'])
  again({
    mode: 'words',
    entries: [
      { units: ['I', 'apples', 'greens', 'like'] },
      { units: ['books', 'She', 'writes'] },
    ],
  })
  expect(texts(lines()[0])).toEqual([])
  expect(texts(lines()[1])).toEqual(['books'])
})

test('[web-item-reorder/R3-S14] The controlled props are ignored', () => {
  // given the View with `answer`, `onAnswer`, `disabled` and `errors`
  const onAnswer = vi.fn()
  render(
    <View
      content={ONE}
      lang="en"
      answer={{ anything: true }}
      onAnswer={onAnswer}
      disabled
      errors={{ 0: ['REQUIRED'] }}
    />,
  )

  // when a unit is pressed
  press(banks()[0], 'green')

  // then the press changes the picks, `onAnswer` is not called, the buttons are enabled and
  // nothing is marked
  expect(texts(lines()[0])).toEqual(['green'])
  expect(onAnswer).not.toHaveBeenCalled()
  for (const button of screen.getAllByRole('button')) {
    expect(button.hasAttribute('disabled') && button !== startAgain()).toBe(
      false,
    )
  }
  expect(document.querySelector('[aria-invalid]')).toBeNull()
})

test('[web-item-reorder/R3-S14] A change of the units drops the picks and keeps the status text, which a new place then repeats with a no-break space', () => {
  // given "green" placed in exercise 1, the status of the first place
  const { rerender } = show(ENTRIES)
  press(banks()[0], 'green')
  const text = 'Exercise 1: Placed at position 1 of 4.'
  expect(status()).toBe(text)

  // when the text of a unit of exercise 1 changes
  rerender(
    <View
      content={
        {
          mode: 'words',
          entries: [
            { units: ['apples', 'I', 'greens', 'like'] },
            ENTRIES.entries[1],
          ],
        } as ReorderContent
      }
      lang="en"
    />,
  )

  // then the picks of exercise 1 are dropped and the status keeps its text
  expect(texts(lines()[0])).toEqual([])
  expect(status()).toBe(text)

  // and placing a unit again at position 1 writes the equal text with one no-break space
  press(banks()[0], 'greens')
  expect(status()).toBe(`${text}${NBSP}`)
})

test.each([{ ui: 'en' }, { ui: 'ru' }])(
  '[web-item-reorder/R3-S15] Several entries are independent exercises with their own lines, focus and "Start again", UI language $ui',
  async ({ ui }) => {
    // given the two entries
    await i18next.changeLanguage(ui)
    show(
      {
        mode: 'words',
        entries: [
          { units: ['apples', 'I', 'green', 'like'] },
          { units: ['books', 'She', 'reads'] },
        ],
      },
      ui,
    )
    expect(startAgain(0).disabled).toBe(true)
    expect(startAgain(1).disabled).toBe(true)

    // when all three units of exercise 2 are placed
    for (const name of ['books', 'She', 'reads']) press(banks()[1], name)

    // then focus is on the last unit of exercise 2's line, exercise 1 is unchanged and its
    // "Start again" is still disabled while the one of exercise 2 is enabled
    expect(focused()).toEqual([
      i18next.t('items.reorder.view.answerName'),
      'reads',
    ])
    expect(lines()[1].contains(document.activeElement)).toBe(true)
    expect(texts(banks()[0])).toEqual(['apples', 'I', 'green', 'like'])
    expect(startAgain(0).disabled).toBe(true)
    expect(startAgain(1).disabled).toBe(false)

    // and a press in exercise 1 moves focus within exercise 1, and its "Start again" clears
    // its own line only
    press(banks()[0], 'green')
    expect(banks()[0].contains(document.activeElement)).toBe(true)
    expect(startAgain(0).disabled).toBe(false)
    fireEvent.click(startAgain(0))
    expect(texts(lines()[0])).toEqual([])
    expect(texts(lines()[1])).toEqual(['books', 'She', 'reads'])
  },
)

test('[web-item-reorder/R3-S16] Content with no usable entry shows the muted line, and a corrupt shape never throws', () => {
  // the first three show the muted line and no group, list or button
  for (const content of [{ mode: 'words', entries: [] }, {}, null]) {
    const { container, unmount } = show(content)
    expect(
      screen.getByText('The text appears here as students will see it.'),
    ).toBeTruthy()
    expect(
      container.querySelectorAll('ol, ul, button, [role="group"]'),
    ).toHaveLength(0)
    unmount()
  }

  // an entry with one unit between two good ones, a text as `units`, null entries and blank or
  // non-text units show only the entries with at least 2 usable units, captioned in order
  const good = { units: ['a', 'b'] }
  const other = { units: ['c', 'd'] }
  show({ mode: 'words', entries: [good, { units: ['x'] }, other] })
  expect(
    screen.getAllByRole('group').map((g) => g.firstElementChild!.textContent),
  ).toEqual(['Exercise 1', 'Exercise 2'])
  cleanup()
  show({ mode: 'words', entries: [{ units: 'x' }, null, other] })
  expect(screen.queryAllByRole('group')).toHaveLength(0)
  expect(texts(banks()[0])).toEqual(['c', 'd'])
  cleanup()
  show({ mode: 'words', entries: [{ units: [null, 5, ' ', 'x', 'y'] }, good] })
  expect(texts(banks()[0])).toEqual(['x', 'y'])
  expect(texts(banks()[1])).toEqual(['a', 'b'])
  cleanup()

  // and an unknown mode reads as words
  show({ mode: 'paragraphs', entries: [{ units: ['a', 'b'] }] })
  expect(
    screen.getByRole('list', { name: 'Words to choose from' }),
  ).toBeTruthy()
})

test('[web-item-reorder/R3-S10] A tile holds one unit whole: a combining mark, an emoji and a surrogate pair stay in one button', () => {
  // given letters whose units are a decomposed e with its accent, a ZWJ emoji and an astral letter
  const units = [
    'e\u0301',
    '\u{1F469}\u200D\u{1F469}\u200D\u{1F467}',
    '\u{1D54F}',
  ]
  show({ mode: 'letters', entries: [{ units }] })

  // then each is one button with its text whole, and a press moves it whole to the line
  expect(texts(banks()[0]).sort()).toEqual([...units].sort())
  fireEvent.click(within(banks()[0]).getAllByRole('button')[0])
  expect(lines()[0].textContent!.length).toBeGreaterThan(0)
  expect(units).toContain(lines()[0].textContent)
})
