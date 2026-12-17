import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { ITEM_TYPES, type AnyItemTypeEntry } from '../registry'
import { numericEntry, type NumericContent } from './entry'

// The numeric entry and its View (web-item-numeric R1-S1, R3-S1, R3-S3, R3-S4, R3-S7 and
// R4-S3) over the application's registry `ITEM_TYPES`, where the entry is registered. The look and the layout of R3-S5 and R3-S6 are
// computed styles, which are in `e2e/itemNumeric.spec.ts`.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = numericEntry.View
const registry: readonly AnyItemTypeEntry[] = ITEM_TYPES

const TRAIN = 'A train covers 120 km in 2 hours. How fast is it?'
const FREEZE = 'Freezing point of the solution?'
const R1: NumericContent = {
  questions: [{ text: TRAIN, unit: 'km/h' }, { text: FREEZE }],
}

const inputs = () =>
  Array.from(document.querySelectorAll('input')) as HTMLInputElement[]
const blocks = () =>
  Array.from(document.querySelectorAll('label[for]')) as HTMLLabelElement[]

test.each([
  {
    ui: 'en',
    names: [
      'Value',
      'Number answer',
      'A question with a number as the answer.',
    ],
  },
  {
    ui: 'ru',
    names: ['Число', 'Числовой ответ', 'Вопрос, ответ на который число.'],
  },
])(
  '[web-item-numeric/R1-S1] The numeric entry in the registry of the application, UI language $ui',
  async ({ ui, names }) => {
    // given the application's registry and the UI language
    await i18next.changeLanguage(ui)

    // when the entry of the code `numeric` is read
    const entry = registry.find((e) => e.code === 'numeric')!

    // then it is the sixth entry, after the test entry, with the catalogue's names and the icon
    // tNumeric
    expect(registry.indexOf(entry)).toBe(5)
    expect(registry[4].code).toBe('test')
    expect(registry.slice(0, 5).map((e) => e.code)).toEqual([
      'theory',
      'gap-fill',
      'dropdown',
      'matching',
      'test',
    ])
    expect(entry.names).toEqual({
      short: 'items.types.numeric.short',
      full: 'items.types.numeric.full',
      description: 'items.types.numeric.description',
    })
    expect([
      i18next.t(entry.names.short),
      i18next.t(entry.names.full),
      i18next.t(entry.names.description),
    ]).toEqual(names)
    expect(entry.icon).toBe('tNumeric')

    // and the starting payload is null and the draft one has one blank question with the
    // tolerance "0" and no `unit` key, a new object on each call, for either language
    const blank = { questions: [{ text: '', answer: '', tolerance: '0' }] }
    expect(entry.initialPayload('en')).toBeNull()
    expect(entry.initialPayload('ru')).toBeNull()
    expect(entry.draftPayload?.('en')).toEqual(blank)
    expect(entry.draftPayload?.('ru')).toEqual(blank)
    expect(Object.keys(entry.draftPayload!('en').questions[0])).toEqual([
      'text',
      'answer',
      'tolerance',
    ])
    expect(entry.draftPayload?.('en')).not.toBe(entry.draftPayload?.('en'))

    // and it has no answer frame: no `AnswerResult` and no `answerBody`
    expect(entry.AnswerResult).toBeUndefined()
    expect(entry.answerBody).toBeUndefined()
  },
)

test('[web-item-numeric/R3-S1] The View shows each question as a label, a text input and the unit after it', () => {
  // given the content of R3-S1 and no controlled prop
  render(<View content={R1} lang="en" />)

  // then the questions stand in the stored order, each text a label for its input
  expect(blocks().map((label) => label.textContent)).toEqual([TRAIN, FREEZE])
  expect(blocks().map((label) => label.getAttribute('for'))).toEqual(
    inputs().map((input) => input.id),
  )
  expect(blocks()[0].querySelector('[lang="en"]')).not.toBeNull()

  // and the first input is named by the text and then the unit, the second by the text alone
  expect(screen.getByRole('textbox', { name: `${TRAIN} km/h` })).toBe(
    inputs()[0],
  )
  expect(screen.getByRole('textbox', { name: FREEZE })).toBe(inputs()[1])
  expect(inputs().map((input) => input.value)).toEqual(['', ''])

  // and the unit is a text after the input in the content language, only for the first
  const unit = screen.getByText('km/h')
  expect(unit.getAttribute('lang')).toBe('en')
  expect(unit.previousElementSibling).toBe(inputs()[0])
  expect(document.querySelectorAll('input + span')).toHaveLength(1)

  // and nothing tells an answer: no data attribute, no live region, no question number, no hint
  expect(document.querySelector('[data-answer],[data-tolerance]')).toBeNull()
  expect(
    Array.from(document.querySelectorAll('*')).some((element) =>
      element.getAttributeNames().some((name) => name.startsWith('data-')),
    ),
  ).toBe(false)
  expect(document.querySelector('[aria-live],[role="status"]')).toBeNull()
  expect(document.body.textContent).not.toMatch(/comma|Question \d/)
})

test('[web-item-numeric/R3-S1] The View under the Russian UI shows the unit and the name in Russian', async () => {
  // given the Russian content and the UI language ru
  await i18next.changeLanguage('ru')
  const text = 'Поезд проходит 120 км за 2 часа. Какая у него скорость?'
  render(<View content={{ questions: [{ text, unit: 'км/ч' }] }} lang="ru" />)

  // then the input is named by the text and the unit, which carry the content language
  expect(screen.getByRole('textbox', { name: `${text} км/ч` })).toBe(
    inputs()[0],
  )
  expect(screen.getByText('км/ч').getAttribute('lang')).toBe('ru')
  expect(blocks()[0].querySelector('[lang="ru"]')!.textContent).toBe(text)
})

test('[web-item-numeric/R3-S1] The texts are shown literally and a question of two lines keeps its break', () => {
  // given the markup-like texts, a unit with a tag and a question of two lines
  const texts = ['<b>x</b>', '**a**', '$$a$$', '[l](u)', 'line one\nline two']
  render(
    <View
      content={{
        questions: [
          ...texts.map((text) => ({ text })),
          { text: 'u?', unit: '<i>u</i>' },
        ],
      }}
      lang="en"
    />,
  )

  // then each text is a text node, no markup element is made from it, the break stays
  expect(blocks().map((label) => label.textContent)).toEqual([...texts, 'u?'])
  expect(screen.getByText('<i>u</i>')).toBeTruthy()
  expect(document.querySelector('b, strong, i, em, a, math, .katex')).toBeNull()
  expect(blocks()[4].querySelector('[lang]')!.textContent).toBe(
    'line one\nline two',
  )
})

test('[web-item-numeric/R3-S1] The backend shape and the shape project returns give the same blocks', () => {
  // given the backend's own student shape and the projected payload of the teacher
  const backend = { questions: [{ text: 'A', unit: 'm' }, { text: 'B' }] }
  const projected = numericEntry.project({
    questions: [
      { text: 'A', answer: '1', tolerance: '0', unit: 'm' },
      { text: 'B', answer: '2', tolerance: '0' },
    ],
  })

  // when each is shown in turn
  const shown = [backend, projected].map((content) => {
    const { container, unmount } = render(<View content={content} lang="en" />)
    const html = container.innerHTML.replace(/_r_[0-9a-z]+_/g, 'ID')
    unmount()
    return html
  })

  // then the blocks are the same
  expect(shown[0]).toBe(shown[1])
  expect(shown[0]).toContain('A')
})

test('[web-item-numeric/R3-S1] A content with no question shows the muted line', () => {
  // given a content with no question
  render(<View content={{ questions: [] }} lang="en" />)

  // then the line of the preview shows and no input
  expect(
    screen.getByText('The text appears here as students will see it.'),
  ).toBeTruthy()
  expect(inputs()).toHaveLength(0)
})

test('[web-item-numeric/R3-S3] Typed text is kept as typed by question index and the controlled props are ignored', () => {
  // given the View of R3-S1 with 42 typed in question 1 and -1,5 in question 2
  const { rerender } = render(<View content={R1} lang="en" />)
  fireEvent.change(inputs()[0], { target: { value: ' 42 ' } })
  fireEvent.change(inputs()[1], { target: { value: '-1,5' } })

  // then the text stays exactly as typed: no conversion, no trim
  expect(inputs().map((input) => input.value)).toEqual([' 42 ', '-1,5'])

  // when the text of question 1 changes, the typed value stays by index
  rerender(
    <View
      content={{
        questions: [{ text: 'Another?', unit: 'km/h' }, R1.questions[1]],
      }}
      lang="en"
    />,
  )
  expect(inputs().map((input) => input.value)).toEqual([' 42 ', '-1,5'])

  // and when question 2 is removed, its value is dropped and 42 stays
  rerender(<View content={{ questions: [R1.questions[0]] }} lang="en" />)
  expect(inputs().map((input) => input.value)).toEqual([' 42 '])

  // and a question 2 added again is empty, since the dropped value does not come back
  rerender(<View content={R1} lang="en" />)
  expect(inputs().map((input) => input.value)).toEqual([' 42 ', ''])

  // and with the controlled props given the View still works on its own state
  const onAnswer = vi.fn()
  rerender(
    <View
      content={R1}
      lang="en"
      answer="7"
      onAnswer={onAnswer}
      disabled
      errors={{ 0: ['REQUIRED'] }}
    />,
  )
  fireEvent.change(inputs()[1], { target: { value: '9' } })
  expect(inputs().map((input) => input.value)).toEqual([' 42 ', '9'])
  expect(onAnswer).not.toHaveBeenCalled()
  expect(inputs().map((input) => input.disabled)).toEqual([false, false])
  expect(inputs().map((input) => input.getAttribute('aria-invalid'))).toEqual([
    null,
    null,
  ])

  // and no button or result mark is shown
  expect(screen.queryByRole('button')).toBeNull()
  expect(document.querySelector('[role="alert"],[role="status"]')).toBeNull()
})

const questionsOf = (value: unknown) => value as NumericContent

test('[web-item-numeric/R3-S4] project gives the student shape in the stored order and leaves out what students cannot use', () => {
  // given the questions of R1-S2 with their answers and tolerances
  const full = {
    questions: [
      { text: TRAIN, answer: '60', tolerance: '0', unit: 'km/h' },
      { text: FREEZE, answer: '-0.5', tolerance: '0.1' },
    ],
  }

  // when project is called twice
  const first = numericEntry.project(full)
  const second = numericEntry.project(full)

  // then the result has the key questions only, with text and unit, no answer or tolerance
  expect(first).toEqual({
    questions: [{ text: TRAIN, unit: 'km/h' }, { text: FREEZE }],
  })
  expect(Object.keys(first)).toEqual(['questions'])
  expect(JSON.stringify(first)).not.toMatch(/answer|tolerance|60|0\.1/)
  expect(second).toEqual(first)
  expect(Object.keys(first.questions[1])).toEqual(['text'])

  // and a blank, non-string or null question is left out, in the stored order
  const project = (payload: unknown) =>
    numericEntry.project(payload as never) as NumericContent
  expect(
    project({
      questions: [
        { text: 'a' },
        { text: '   ' },
        null,
        { text: 5 },
        { text: 'b' },
      ],
    }),
  ).toEqual({ questions: [{ text: 'a' }, { text: 'b' }] })

  // and a unit that is absent, blank, empty or not a text gives no unit key; m/s is kept
  const units = [undefined, '   ', '', 5, null, {}].map(
    (unit) => project({ questions: [{ text: 'a', unit }] }).questions[0],
  )
  for (const question of units) expect(Object.keys(question)).toEqual(['text'])
  expect(
    project({ questions: [{ text: 'a', unit: 'm/s' }] }).questions[0],
  ).toEqual({ text: 'a', unit: 'm/s' })

  // and null, a non-array and a payload with nothing left give no question, without throwing
  expect(project(null)).toEqual({ questions: [] })
  expect(project({ questions: 'x' })).toEqual({ questions: [] })
  expect(project({ questions: [{ text: ' ' }, null] })).toEqual({
    questions: [],
  })
  expect(project(undefined)).toEqual({ questions: [] })

  // and the backend's own shape comes back with the same keys
  expect(
    questionsOf(project({ questions: [{ text: 'A', unit: 'm' }] })),
  ).toEqual({ questions: [{ text: 'A', unit: 'm' }] })
})

test('[web-item-numeric/R3-S7] The input is a text input with the keyboard hints and no autocorrection', () => {
  // given the View of R3-S1
  render(<View content={R1} lang="en" />)

  // when an input is read
  for (const input of inputs()) {
    // then it is a text input with the text keyboard and every correction off
    expect(input.getAttribute('type')).toBe('text')
    expect(input.getAttribute('inputmode')).toBe('text')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('autocorrect')).toBe('off')
    expect(input.getAttribute('autocapitalize')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
  }
  expect(document.querySelector('input[type="number"]')).toBeNull()

  // and a paste is not prevented
  const paste = new Event('paste', { bubbles: true, cancelable: true })
  inputs()[0].dispatchEvent(paste)
  expect(paste.defaultPrevented).toBe(false)
})

test('[web-item-numeric/R4-S3] outlineText gives the first line of the first question and never throws', () => {
  // given the payloads of R4-S3
  const outline = (payload: unknown) =>
    numericEntry.outlineText(payload as never)
  const cases: [unknown, string][] = [
    [{ questions: [{ text: TRAIN }, { text: FREEZE }] }, TRAIN],
    [{ questions: [{ text: '  ' }, { text: 'Pick' }] }, ''],
    [{ questions: [{ text: 'line one\nline two' }] }, 'line one'],
    [{ questions: [{ text: '\n\nlate line' }] }, 'late line'],
    [{ questions: [] }, ''],
    [null, ''],
    [{ questions: 'x' }, ''],
    [{ questions: [null, { text: 'go', answer: '1', tolerance: '0' }] }, 'go'],
    [{ questions: [{ text: 5 }] }, ''],
  ]

  // when outlineText is called with each, then the results are as the scenario says
  expect(cases.map(([payload]) => outline(payload))).toEqual(
    cases.map(([, expected]) => expected),
  )

  // and a long text is never clamped or ended with an ellipsis
  const long = 'word '.repeat(80).trim()
  expect(outline({ questions: [{ text: long }] })).toBe(long)
})
