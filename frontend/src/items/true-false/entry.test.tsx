import { cleanup, fireEvent, render } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { trueFalseEntry, type TrueFalseContent } from './entry'

// The true-false entry and its View (web-item-true-false R1-S1 to R1-S3, R4-S1 and R4-S6). The
// entry's place in the application's registry (index 7) is the registration step; the picks,
// the preview, the lesson preview page and the student page are in `Preview.test.tsx`,
// `LessonPreview.test.tsx` and `StudentPage.test.tsx`. The look and the layout of R4-S4 and
// R4-S5 are computed styles, which are in `e2e/itemTrueFalse.spec.ts`.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = trueFalseEntry.View
const entry = trueFalseEntry
const project = (payload: unknown) =>
  (entry.project as (payload: unknown) => unknown)(payload)
const outlineText = (payload: unknown) =>
  (entry.outlineText as (payload: unknown) => string)(payload)

const stated = (text: string) => ({ text })
const THREE: TrueFalseContent = {
  allowNotStated: true,
  statements: [
    stated('London is the capital of France.'),
    stated('Water boils at 100 degrees Celsius at sea level.'),
    stated('The guide speaks Italian.'),
  ],
}

const fieldsets = () =>
  Array.from(document.querySelectorAll('fieldset')) as HTMLFieldSetElement[]
const inputsOf = (fieldset: HTMLElement) =>
  Array.from(fieldset.querySelectorAll('input')) as HTMLInputElement[]
const words = (fieldset: HTMLElement) =>
  Array.from(fieldset.querySelectorAll('label')).map((l) => l.textContent)
const checkedWords = (fieldset: HTMLElement) =>
  inputsOf(fieldset)
    .filter((input) => input.checked)
    .map((input) => input.closest('label')!.textContent)
const press = (fieldset: HTMLElement, word: string) =>
  fireEvent.click(
    Array.from(fieldset.querySelectorAll('label span')).find(
      (span) => span.textContent === word,
    )!,
  )

test.each([
  {
    ui: 'en',
    names: [
      'T / F',
      'True or false',
      'Statements the student marks true or false.',
    ],
  },
  {
    ui: 'ru',
    names: [
      'Верно?',
      'Верно или неверно',
      'Утверждения, которые ученик отмечает верными или неверными.',
    ],
  },
])(
  '[web-item-true-false/R1-S1] The true-false entry, UI language $ui',
  async ({ ui, names }) => {
    // given the entry (its index in the application's registry is the registration step)
    await i18next.changeLanguage(ui)

    // when its names, icon and functions are read
    // then the names are the keys of the catalogue and read as the spec says
    expect(entry.code).toBe('true-false')
    expect(entry.names).toEqual({
      short: 'items.types.trueFalse.short',
      full: 'items.types.trueFalse.full',
      description: 'items.types.trueFalse.description',
    })
    expect([
      i18next.t(entry.names.short),
      i18next.t(entry.names.full),
      i18next.t(entry.names.description),
    ]).toEqual(names)
    expect(entry.icon).toBe('tTrueFalse')

    // and the starting payload is null and the draft one is one statement answered True with
    // "Not stated" off, a new object on each call, for either language
    const draft = {
      allowNotStated: false,
      statements: [{ text: '', answer: 'true' }],
    }
    expect(entry.initialPayload('en')).toBeNull()
    expect(entry.initialPayload('ru')).toBeNull()
    expect(entry.draftPayload?.('en')).toEqual(draft)
    expect(entry.draftPayload?.('ru')).toEqual(draft)
    expect(entry.draftPayload?.('en')).not.toBe(entry.draftPayload?.('en'))
    expect(entry.draftPayload?.('en').statements).not.toBe(
      entry.draftPayload?.('en').statements,
    )

    // and it has no answer frame: no `AnswerResult` and no `answerBody`
    expect(entry.AnswerResult).toBeUndefined()
    expect(entry.answerBody).toBeUndefined()
  },
)

test('[web-item-true-false/R1-S2] `project` gives the student shape in the stored order and never the answer', () => {
  // given the three statements with their answers and the setting on
  const full = {
    allowNotStated: true,
    statements: [
      { text: 'London is the capital of France.', answer: 'false' },
      {
        text: 'Water boils at 100 degrees Celsius at sea level.',
        answer: 'true',
      },
      { text: 'The guide speaks Italian.', answer: 'not-stated' },
    ],
  }

  // when `project` is called, twice
  const first = project(full)
  const second = project(full)

  // then the result has the keys `allowNotStated` and `statements` only, in the stored order,
  // the same in both calls, and no `answer` anywhere in its JSON
  expect(Object.keys(first as object).sort()).toEqual([
    'allowNotStated',
    'statements',
  ])
  expect(first).toEqual(THREE)
  expect(second).toEqual(first)
  expect(JSON.stringify(first)).not.toContain('answer')

  // and a blank, a non-string and a non-object statement are left out, a no-break space alone
  // is kept, and two statements with the same text are both kept as typed
  const nbsp = ' '
  expect(
    project({
      allowNotStated: true,
      statements: [
        { text: 'Good one', answer: 'true' },
        { text: '  \t ', answer: 'true' },
        { text: 'Another', answer: 'false' },
        { text: nbsp, answer: 'true' },
        { text: 'Same', answer: 'true' },
        { text: 'Same', answer: 'false' },
        null,
        5,
        [],
        { text: 5, answer: 'true' },
      ],
    }),
  ).toEqual({
    allowNotStated: true,
    statements: [
      stated('Good one'),
      stated('Another'),
      stated(nbsp),
      stated('Same'),
      stated('Same'),
    ],
  })

  // and `allowNotStated` is true only for the boolean `true`
  for (const value of [undefined, null, 'yes', false]) {
    expect(
      (project({ allowNotStated: value, statements: [] }) as TrueFalseContent)
        .allowNotStated,
    ).toBe(false)
  }

  // and `null`, a non-array `statements` and a payload with nothing left give the empty shape
  // without throwing
  const empty = { allowNotStated: false, statements: [] }
  expect(project(null)).toEqual(empty)
  expect(project({ statements: 'x' })).toEqual(empty)
  expect(
    project({ statements: [null, 5, [], { text: 5 }, { text: ' ' }] }),
  ).toEqual(empty)
})

test('[web-item-true-false/R1-S3] `outlineText` gives the first line of the first statement and never throws', () => {
  // given the payloads of the scenario
  const results = [
    outlineText({
      statements: [
        { text: 'Water boils at 100 degrees Celsius at sea level.' },
        { text: 'The Earth is flat.' },
      ],
    }),
    outlineText({ statements: [{ text: '  ' }, { text: 'Pick' }] }),
    outlineText({ statements: [{ text: 'line one\nline two' }] }),
    outlineText({ statements: [{ text: '\n\nlate line' }] }),
    outlineText({ statements: [] }),
    outlineText(null),
    outlineText({ statements: 'x' }),
    outlineText({ statements: [null, { text: 'go', answer: 'true' }] }),
    outlineText({ statements: [{ text: 5 }] }),
  ]

  // when `outlineText` is called with each, then the results are the spec's: the whole first
  // line, never clamped, nothing for a blank first statement, a `null` statement skipped
  expect(results).toEqual([
    'Water boils at 100 degrees Celsius at sea level.',
    '',
    'line one',
    'late line',
    '',
    '',
    '',
    'go',
    '',
  ])
  expect(results[0]).not.toMatch(/…|\.\.\./)
})

test.each([
  {
    name: 'the setting on',
    content: THREE,
    legends: THREE.statements.map((s) => s.text),
    boxes: ['True', 'False', 'Not stated'],
    lang: 'en',
  },
  {
    name: 'the setting off',
    content: { ...THREE, allowNotStated: false },
    legends: THREE.statements.map((s) => s.text),
    boxes: ['True', 'False'],
    lang: 'en',
  },
  {
    name: 'Russian texts',
    content: {
      allowNotStated: true,
      statements: [
        stated('Москва — столица России.'),
        stated('Гид говорит по-итальянски.'),
      ],
    },
    legends: ['Москва — столица России.', 'Гид говорит по-итальянски.'],
    boxes: ['Верно', 'Неверно', 'Не указано'],
    lang: 'ru',
  },
])(
  '[web-item-true-false/R4-S1] The view shows a fieldset per statement with the legend and the option boxes, $name',
  async ({ content, legends, boxes, lang }) => {
    // given the content, no `answer`, `onAnswer`, `disabled` or `errors` prop
    await i18next.changeLanguage(lang)
    const { container } = render(<View content={content} lang={lang} />)

    // when the View is shown, then the fieldsets stand in the stored order, each legend holding
    // the statement in the content language, with no statement number
    const sets = fieldsets()
    expect(sets.map((s) => s.querySelector('legend')!.textContent)).toEqual(
      legends,
    )
    expect(sets[0].querySelector('legend [lang]')!.getAttribute('lang')).toBe(
      lang,
    )

    // and under each legend stand the labels, each holding a native radio, unchecked, and the
    // word
    for (const set of sets) {
      expect(words(set)).toEqual(boxes)
      for (const input of inputsOf(set)) {
        expect(input.type).toBe('radio')
        expect(input.checked).toBe(false)
        expect(input.closest('label')).not.toBeNull()
      }
    }

    // and there is no hint line, no live region, no `correct` or `answer` flag and no `data-*`
    // attribute in the DOM
    expect(container.querySelector('p')).toBeNull()
    expect(
      container.querySelector('[role], [aria-live], [aria-describedby]'),
    ).toBeNull()
    for (const element of Array.from(container.querySelectorAll('*'))) {
      expect(
        element
          .getAttributeNames()
          .filter(
            (name) =>
              name.startsWith('data-') ||
              name === 'correct' ||
              name === 'answer',
          ),
      ).toEqual([])
    }
  },
)

test('[web-item-true-false/R4-S1] A statement is shown literally, two lines are kept', () => {
  // given texts that look like markup and a statement of two lines
  const literal = ['<b>x</b>', '**a**', '$$a$$', '[l](u)']
  const { container } = render(
    <View
      content={{
        allowNotStated: false,
        statements: [...literal.map(stated), stated('first line\nsecond line')],
      }}
      lang="en"
    />,
  )

  // when the View is shown, then each text is a text node with those characters and no element
  // is made from it
  const legends = fieldsets().map((s) => s.querySelector('legend')!)
  expect(legends.slice(0, 4).map((legend) => legend.textContent)).toEqual(
    literal,
  )
  expect(
    container.querySelector('b, strong, a, em, .katex, math, img'),
  ).toBeNull()

  // and the line break of the two-line statement is kept in its text
  expect(legends[4].textContent).toBe('first line\nsecond line')
})

test('[web-item-true-false/R4-S1] A content with no usable statement shows the muted line and a corrupt shape never throws', () => {
  // given contents with nothing usable
  for (const content of [
    { allowNotStated: true, statements: [] },
    { statements: 'x' },
    null,
    { statements: [null, 5, { text: 5 }, { text: '  ' }] },
  ]) {
    // when the View is shown, then it holds the muted line and no fieldset
    const { container, unmount } = render(
      <View content={content as unknown as TrueFalseContent} lang="en" />,
    )
    expect(container.textContent).toBe(
      'The text appears here as students will see it.',
    )
    expect(fieldsets()).toHaveLength(0)
    unmount()
  }
})

test('[web-item-true-false/R4-S6] A pick survives only while its statement keeps its text, and the dropped one does not come back', () => {
  // given "True" picked in statement 1 and "Not stated" in statement 2
  const view = (content: TrueFalseContent) => (
    <View content={content} lang="en" />
  )
  const { rerender } = render(view(THREE))
  press(fieldsets()[0], 'True')
  press(fieldsets()[1], 'Not stated')
  expect(checkedWords(fieldsets()[0])).toEqual(['True'])
  expect(checkedWords(fieldsets()[1])).toEqual(['Not stated'])

  // when the text of statement 1 changes, then its pick is dropped and the pick of statement 2
  // stays
  const retyped: TrueFalseContent = {
    ...THREE,
    statements: [
      stated('London is the capital of France.s'),
      ...THREE.statements.slice(1),
    ],
  }
  rerender(view(retyped))
  expect(checkedWords(fieldsets()[0])).toEqual([])
  expect(checkedWords(fieldsets()[1])).toEqual(['Not stated'])

  // and when `allowNotStated` is false the pick "Not stated", an answer that no longer exists,
  // is dropped, and it does not come back when the setting is on again
  rerender(view({ ...retyped, allowNotStated: false }))
  expect(words(fieldsets()[1])).toEqual(['True', 'False'])
  expect(checkedWords(fieldsets()[1])).toEqual([])
  rerender(view(retyped))
  expect(checkedWords(fieldsets()[1])).toEqual([])

  // and a pick for a statement index that no longer exists is dropped, and a statement added
  // again at that index is shown unchecked
  press(fieldsets()[2], 'False')
  expect(checkedWords(fieldsets()[2])).toEqual(['False'])
  rerender(view({ ...retyped, statements: retyped.statements.slice(0, 2) }))
  expect(fieldsets()).toHaveLength(2)
  rerender(
    view({
      ...retyped,
      statements: [...retyped.statements.slice(0, 2), stated('Another one.')],
    }),
  )
  expect(checkedWords(fieldsets()[2])).toEqual([])

  // and when the first statement is removed and the others shift, the pick of a shifted
  // statement is dropped unless the statement now at its index has the same text
  press(fieldsets()[1], 'True')
  expect(checkedWords(fieldsets()[1])).toEqual(['True'])
  rerender(view({ ...retyped, statements: retyped.statements.slice(1) }))
  expect(fieldsets()[0].querySelector('legend')!.textContent).toBe(
    'Water boils at 100 degrees Celsius at sea level.',
  )
  expect(checkedWords(fieldsets()[0])).toEqual([])
  expect(checkedWords(fieldsets()[1])).toEqual([])
})

test('[web-item-true-false/R4-S6] The controlled props are ignored and the View works on its own state', () => {
  // given the View with `answer`, `onAnswer`, `disabled` and `errors` given
  const onAnswer = vi.fn()
  render(
    <View
      content={THREE}
      lang="en"
      answer="whatever"
      onAnswer={onAnswer}
      disabled
      errors={{ 0: ['REQUIRED'] }}
    />,
  )

  // when a box is pressed
  press(fieldsets()[0], 'False')

  // then the pick changes, `onAnswer` is not called, no input is disabled and nothing is marked
  expect(checkedWords(fieldsets()[0])).toEqual(['False'])
  expect(onAnswer).not.toHaveBeenCalled()
  for (const input of Array.from(document.querySelectorAll('input'))) {
    expect(input.disabled).toBe(false)
    expect(input.hasAttribute('aria-invalid')).toBe(false)
  }
})

test.each([
  { ui: 'ru', content: 'en', words: ['Верно', 'Неверно', 'Не указано'] },
  { ui: 'en', content: 'ru', words: ['True', 'False', 'Not stated'] },
])(
  '[web-item-true-false/R4-S1] The option words carry the UI language inside a box set to the content language, UI $ui and content $content',
  async ({ ui, content, words: expected }) => {
    await i18next.changeLanguage(ui)
    const { container } = render(
      <div lang={content}>
        <View content={THREE} lang={content} />
      </div>,
    )
    const first = container.querySelector('fieldset')!
    const spans = Array.from(first.querySelectorAll('label > span'))
    expect(spans.map((span) => span.textContent)).toEqual(expected)
    for (const span of spans) {
      expect(span.closest('[lang]')).toBe(span)
      expect(span.getAttribute('lang')).toBe(ui)
    }
  },
)
