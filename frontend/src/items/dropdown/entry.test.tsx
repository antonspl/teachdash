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
import { ITEM_TYPES } from '../registry'
import { dropdownEntry, type DropdownContent } from './entry'

// The dropdown entry (web-item-dropdown R1-S1, R3-S1 to R3-S3, R4-S3) over a test registry:
// the entry is registered in `ITEM_TYPES` only in group 4 of the tasks. The computed sizes of
// R3-S4 and R3-S5 are in `e2e/itemDropdown.spec.ts`.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = dropdownEntry.View
const registry = [...ITEM_TYPES, dropdownEntry]

const stored = {
  segments: [
    { type: 'text', text: 'The cat ' },
    { type: 'gap', options: ['is', 'was', 'are'], correct: 1 },
    { type: 'text', text: ' here.' },
  ],
}

test.each([
  {
    ui: 'en',
    names: [
      'List',
      'List choice',
      'The student picks the word for each gap from a list.',
    ],
  },
  {
    ui: 'ru',
    names: [
      'Выбор',
      'Выбор из списка',
      'Ученик выбирает слово для каждого пропуска из списка.',
    ],
  },
])(
  '[web-item-dropdown/R1-S1] The dropdown entry, UI language $ui',
  async ({ ui, names }) => {
    // given the registry with the entry after Theory and gap fill, and the UI language
    await i18next.changeLanguage(ui)

    // when the entry of the code `dropdown` is read
    const entry = registry.find((e) => e.code === 'dropdown')!

    // then it is the third entry, with the catalogue's names and the icon tPick
    expect(registry.indexOf(entry)).toBe(2)
    expect(registry.slice(0, 2).map((e) => e.code)).toEqual([
      'theory',
      'gap-fill',
    ])
    expect(entry.names).toEqual({
      short: 'items.types.dropdown.short',
      full: 'items.types.dropdown.full',
      description: 'items.types.dropdown.description',
    })
    expect([
      i18next.t(entry.names.short),
      i18next.t(entry.names.full),
      i18next.t(entry.names.description),
    ]).toEqual(names)
    expect(entry.icon).toBe('tPick')

    // and the starting payload is null and the draft one has no segments, for either language
    expect(entry.initialPayload('en')).toBeNull()
    expect(entry.initialPayload('ru')).toBeNull()
    expect(entry.draftPayload?.('en')).toEqual({ segments: [] })
    expect(entry.draftPayload?.('ru')).toEqual({ segments: [] })

    // and it has no AnswerResult and no answerBody
    expect(entry.AnswerResult).toBeUndefined()
    expect(entry.answerBody).toBeUndefined()
  },
)

const cat: DropdownContent = {
  segments: [
    { type: 'text', text: 'The cat ' },
    { type: 'gap', options: ['is', 'was', 'are'] },
    { type: 'text', text: ' here and the ' },
    { type: 'gap', options: ['dog', 'cat'] },
    { type: 'text', text: ' there.' },
  ],
}
const catRu: DropdownContent = {
  segments: [
    { type: 'text', text: 'Кошка ' },
    { type: 'gap', options: ['спят', 'спит', 'спать'] },
    { type: 'text', text: ' дома, а ' },
    { type: 'gap', options: ['пёс', 'кот'] },
    { type: 'text', text: ' во дворе.' },
  ],
}
const select = (name: string) =>
  screen.getByRole('combobox', { name }) as HTMLSelectElement
const optionTexts = (el: HTMLSelectElement) =>
  Array.from(el.options).map((option) => option.textContent)

test.each([
  {
    ui: 'en',
    lang: 'en',
    content: cat,
    labels: ['Gap 1', 'Gap 2'],
    choose: 'Choose',
    options: [
      ['is', 'was', 'are'],
      ['dog', 'cat'],
    ],
  },
  {
    ui: 'ru',
    lang: 'ru',
    content: catRu,
    labels: ['Пропуск 1', 'Пропуск 2'],
    choose: 'Выберите',
    options: [
      ['спят', 'спит', 'спать'],
      ['пёс', 'кот'],
    ],
  },
])(
  '[web-item-dropdown/R3-S1] The view shows the text with a select for each gap, UI language $ui',
  async ({ ui, lang, content, labels, choose, options }) => {
    // given the content and the UI language
    await i18next.changeLanguage(ui)

    // when the View is shown with no answer, onAnswer, disabled or errors prop
    const { container } = render(<View content={content} lang={lang} />)

    // then the text is plain with its content language, and two native selects stand in it
    const text = container.querySelector('p')!
    expect(text.getAttribute('lang')).toBe(lang)
    expect(text.className).toContain('text')
    expect(text.firstChild!.textContent).toBe(
      content.segments[0].type === 'text'
        ? (content.segments[0] as { text: string }).text
        : '',
    )
    const selects = screen.getAllByRole('combobox') as HTMLSelectElement[]
    expect(selects).toHaveLength(2)
    expect(selects.map((s) => s.getAttribute('aria-label'))).toEqual(labels)
    for (const el of selects) expect(el.getAttribute('lang')).toBe(lang)

    // and each holds the empty option first, selected at the start, with the UI language
    selects.forEach((el, at) => {
      expect(el.value).toBe('')
      expect(el.options[0].textContent).toBe(choose)
      expect(el.options[0].getAttribute('lang')).toBe(ui)
      expect(el.options[0].disabled).toBe(false)
      expect(el.options[0].hidden).toBe(false)
      expect(optionTexts(el).slice(1)).toEqual(options[at])
      expect(Array.from(el.options).map((o) => o.value)).toEqual([
        '',
        ...options[at].map((_, index) => String(index)),
      ])
    })

    // and the selects carry no key handler of the page
    expect(within(container).queryByRole('button')).toBeNull()
  },
)

test('[web-item-dropdown/R3-S1] The text and the options are shown literally as stored', () => {
  // given a text with markup characters and options with markup characters
  const literal: DropdownContent = {
    segments: [
      { type: 'text', text: 'Use <b>x</b>, **a**, $$a$$ and [l](u): ' },
      { type: 'gap', options: ['<i>a</i>', '**b**', '$$c$$', '[d](u)'] },
    ],
  }

  // when the View is shown
  const { container } = render(<View content={literal} lang="en" />)

  // then the text node holds the characters and no element is made from them
  expect(container.querySelector('p')!.firstChild!.textContent).toBe(
    'Use <b>x</b>, **a**, $$a$$ and [l](u): ',
  )
  expect(optionTexts(select('Gap 1')).slice(1)).toEqual([
    '<i>a</i>',
    '**b**',
    '$$c$$',
    '[d](u)',
  ])
  for (const tag of ['b', 'i', 'strong', 'a', 'em', 'math']) {
    expect(container.querySelector(tag)).toBeNull()
  }
})

test('[web-item-dropdown/R3-S1] The options are not shuffled or sorted in any render', () => {
  const { rerender } = render(<View content={cat} lang="en" />)
  const before = optionTexts(select('Gap 1'))
  for (let round = 0; round < 3; round += 1) {
    rerender(<View content={{ ...cat }} lang="en" />)
    expect(optionTexts(select('Gap 1'))).toEqual(before)
  }
  expect(before).toEqual(['Choose', 'is', 'was', 'are'])
})

test('[web-item-dropdown/R3-S2] A pick stays local and the empty option takes it back', () => {
  // given the View of R3-S1 and a log of requests
  const fetchSpy = vi.fn()
  vi.stubGlobal('fetch', fetchSpy)
  const { container } = render(<View content={cat} lang="en" />)

  // when "was" is picked in Gap 1, "cat" in Gap 2, then "Choose" in Gap 1
  fireEvent.change(select('Gap 1'), { target: { value: '1' } })
  expect(select('Gap 1').selectedOptions[0].textContent).toBe('was')
  fireEvent.change(select('Gap 2'), { target: { value: '1' } })
  expect(select('Gap 2').selectedOptions[0].textContent).toBe('cat')
  fireEvent.change(select('Gap 1'), { target: { value: '' } })

  // then Gap 1 shows Choose and Gap 2 cat
  expect(select('Gap 1').selectedOptions[0].textContent).toBe('Choose')
  expect(select('Gap 2').selectedOptions[0].textContent).toBe('cat')

  // and nothing is sent, no result, no button, no dialog, and Enter does nothing
  fireEvent.keyDown(select('Gap 2'), { key: 'Enter' })
  expect(fetchSpy).not.toHaveBeenCalled()
  expect(within(container).queryByRole('button')).toBeNull()
  expect(within(container).queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(select('Gap 2').value).toBe('1')
  vi.unstubAllGlobals()
})

test('[web-item-dropdown/R3-S2] A pick whose index no option has counts as no pick', () => {
  // given a pick of the third option in Gap 1
  const { rerender } = render(<View content={cat} lang="en" />)
  fireEvent.change(select('Gap 1'), { target: { value: '2' } })
  expect(select('Gap 1').selectedOptions[0].textContent).toBe('are')

  // when the gap loses that option
  rerender(
    <View
      content={{
        segments: [
          { type: 'gap', options: ['is', 'was'] },
          { type: 'gap', options: ['dog', 'cat'] },
        ],
      }}
      lang="en"
    />,
  )

  // then it shows Choose, not another option
  expect(select('Gap 1').value).toBe('')
  expect(select('Gap 1').selectedOptions[0].textContent).toBe('Choose')
})

test('[web-item-dropdown/R3-S3] project drops the correct mark and never throws', () => {
  // given the stored payload
  const { project } = dropdownEntry

  // when project is called
  const projected = project(stored)

  // then there is no correct and the rest is kept
  expect(projected).toEqual({
    segments: [
      { type: 'text', text: 'The cat ' },
      { type: 'gap', options: ['is', 'was', 'are'] },
      { type: 'text', text: ' here.' },
    ],
  })
  expect(JSON.stringify(projected)).not.toContain('correct')

  // and the other payloads do not throw
  expect(project(null as never)).toEqual({ segments: [] })
  expect(project({ segments: 'x' } as never)).toEqual({ segments: [] })
  expect(
    project({
      segments: [null, { type: 'zzz' }, { type: 'text', text: 'Hi' }],
    } as never),
  ).toEqual({ segments: [{ type: 'text', text: 'Hi' }] })
})

test('[web-item-dropdown/R3-S3] The markup of the view holds no trace of the right option', () => {
  // given the projected content of the stored payload
  const { container } = render(
    <View content={dropdownEntry.project(stored)} lang="en" />,
  )

  // then the markup has no correct, no star, no selected or data attribute
  const html = container.innerHTML
  expect(html).not.toContain('correct')
  expect(html).not.toContain('*')
  expect(container.querySelector('[selected]')).toBeNull()
  expect(container.querySelector('[data-correct]')).toBeNull()
  for (const el of Array.from(container.querySelectorAll('*'))) {
    expect(el.getAttributeNames().filter((n) => n.startsWith('data-'))).toEqual(
      [],
    )
  }

  // and the empty option is the one selected at the start
  expect(select('Gap 1').selectedOptions[0].value).toBe('')
})

test('[web-item-dropdown/R4-S3] outlineText writes each gap as ___ and gives the first non-blank line', () => {
  const outline = dropdownEntry.outlineText
  const gap = (...options: string[]) => ({ type: 'gap', options, correct: 0 })
  const text = (value: string) => ({ type: 'text', text: value })

  // when outlineText is called with each payload
  const results = [
    {
      segments: [
        text('\n\nThe cat '),
        gap('is', 'was'),
        text(' here.\nSecond line'),
      ],
    },
    { segments: [gap('a', 'b'), gap('c', 'd')] },
    { segments: [text('Hello')] },
    { segments: [] },
    null,
    { segments: 'x' },
    { segments: [null, text('Hi')] },
    { segments: [text('Кошка '), gap('спит', 'спят'), text(' дома.')] },
  ].map((payload) => outline(payload as never))

  // then the results are the first lines, with no ellipsis
  expect(results).toEqual([
    'The cat ___ here.',
    '______',
    'Hello',
    '',
    '',
    '',
    'Hi',
    'Кошка ___ дома.',
  ])
  expect(outline({ segments: [text('x'.repeat(300))] })).toBe('x'.repeat(300))
})

test('A text with no gap and no visible text shows the muted line', () => {
  render(<View content={{ segments: [] }} lang="en" />)
  expect(screen.getByText(i18next.t('items.editor.preview.empty'))).toBeTruthy()
  expect(screen.queryByRole('combobox')).toBeNull()
})
