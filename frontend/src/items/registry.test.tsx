import i18next from 'i18next'
import { afterEach, expect, expectTypeOf, test } from 'vitest'
import '../i18n'
import {
  entryFor,
  ITEM_TYPES,
  type AnswerResultProps,
  type AnyItemTypeEntry,
  type EditorProps,
  type ItemTypeEntry,
  type PayloadErrors,
  type ViewProps,
} from './registry'
import { catalogueRowOf } from './catalogue'
import { dropdownEntry } from './dropdown/entry'
import { freeTextEntry } from './free-text/entry'
import { gapFillEntry } from './gapFill/entry'
import { matchingEntry } from './matching/entry'
import { numericEntry } from './numeric/entry'
import { reorderEntry } from './reorder/entry'
import { testEntry } from './test/entry'
import { theoryEntry, type TheoryPayload } from './theory/entry'
import { trueFalseEntry } from './true-false/entry'

afterEach(async () => {
  await i18next.changeLanguage('en')
})

// A gap-fill-like type for the type test: payload, content and answer all differ.
type GapPayload = { items: { text: string }[] }
type GapContent = { parts: string[] }
type GapAnswer = string[]

function StubEditor() {
  return null
}
function StubView() {
  return null
}
function StubResult() {
  return null
}

const common = {
  code: 'stub',
  names: {
    short: 'test.stub.short',
    full: 'test.stub.full',
    description: 'test.stub.description',
  },
  icon: 'tTheory' as const,
  outlineText: (payload: GapPayload) => `${payload.items.length} gaps`,
  Editor: StubEditor,
  project: (payload: GapPayload): GapContent => ({
    parts: payload.items.map((item) => item.text),
  }),
  View: StubView,
}

function accept<P, C, A>(entry: ItemTypeEntry<P, C, A>) {
  return entry
}

test('[web-content-items/R7-S8] The entry type accepts every part of the contract and rejects a null initial payload with no draft payload', () => {
  // given test entries of every allowed shape, type-checked by the build (tsconfig.test.json)
  const plain = { ...common, initialPayload: () => ({ items: [] }) }
  const drafted = {
    ...common,
    initialPayload: (): GapPayload | null => null,
    draftPayload: () => ({ items: [{ text: '' }] }),
  }
  const answered = {
    ...common,
    initialPayload: () => ({ items: [] }),
    answerBody: (value: GapAnswer) => value,
    AnswerResult: StubResult,
  }
  const noDraft = { ...common, initialPayload: (): GapPayload | null => null }

  // then they are accepted
  expect(accept<GapPayload, GapContent, GapAnswer>(plain)).toBe(plain)
  expect(accept<GapPayload, GapContent, GapAnswer>(drafted)).toBe(drafted)
  expect(accept<GapPayload, GapContent, GapAnswer>(answered)).toBe(answered)
  expectTypeOf(plain).toExtend<ItemTypeEntry<GapPayload, GapContent>>()
  expectTypeOf(drafted).toExtend<ItemTypeEntry<GapPayload, GapContent>>()
  expectTypeOf(answered).toExtend<
    ItemTypeEntry<GapPayload, GapContent, GapAnswer>
  >()
  // and the Theory entry is accepted, also as an entry of the registry
  expectTypeOf(theoryEntry).toExtend<
    ItemTypeEntry<TheoryPayload, TheoryPayload>
  >()
  expectTypeOf(theoryEntry).toExtend<AnyItemTypeEntry>()

  // and an entry whose initialPayload may return null with no draftPayload is rejected
  expectTypeOf(noDraft).not.toExtend<ItemTypeEntry<GapPayload, GapContent>>()
  // @ts-expect-error a null initial payload needs a draft payload
  accept<GapPayload, GapContent, GapAnswer>(noDraft)

  // and the props of the Editor, the View and the AnswerResult are the contract's
  expectTypeOf<EditorProps<GapPayload>>().toEqualTypeOf<{
    payload: GapPayload
    onChange: (payload: GapPayload) => void
    errors: PayloadErrors
    lang: string
    onBusy: (busy: boolean) => void
    registerCheck: (
      check: (() => PayloadErrors | null | undefined) | null,
    ) => void
  }>()
  expectTypeOf<PayloadErrors>().toEqualTypeOf<
    Readonly<Record<string, readonly string[]>>
  >()
  expectTypeOf<ViewProps<GapContent, GapAnswer>>().toEqualTypeOf<{
    content: GapContent
    lang: string
    answer?: GapAnswer
    onAnswer?: (value: GapAnswer) => void
    disabled?: boolean
    errors?: Readonly<Record<number, readonly string[]>>
  }>()
  expectTypeOf<AnswerResultProps<GapContent, GapAnswer>>().toEqualTypeOf<{
    content: GapContent
    answer: GapAnswer
    marks: unknown
    acceptedAnswers: unknown
    lang: string
  }>()
})

test.each([
  {
    ui: 'en',
    names: ['Theory', 'Theory', 'Explanation or text to read.'],
    text: 'Theory text goes here.',
  },
  {
    ui: 'ru',
    names: ['Теория', 'Теория', 'Объяснение или текст для чтения.'],
    text: 'Здесь будет текст теории.',
  },
])(
  '[web-content-items/R7-S9] The Theory entry, UI language $ui',
  async ({ ui, names, text }) => {
    // given the application's registry and the UI language
    await i18next.changeLanguage(ui)

    // when the Theory entry is read
    const theory = entryFor('theory')

    // then it is the first of the nine entries, with its code, name keys and the Theory type icon
    expect(ITEM_TYPES.map((entry) => entry.code)).toEqual([
      'theory',
      'gap-fill',
      'dropdown',
      'matching',
      'test',
      'numeric',
      'free-text',
      'true-false',
      'reorder',
    ])
    expect(theory).toBe(theoryEntry)
    expect(theory?.code).toBe('theory')
    expect(theory?.names).toEqual({
      short: 'items.types.theory.short',
      full: 'items.types.theory.full',
      description: 'items.types.theory.description',
    })
    expect([
      i18next.t(theory!.names.short),
      i18next.t(theory!.names.full),
      i18next.t(theory!.names.description),
    ]).toEqual(names)
    expect(theory?.icon).toBe('tTheory')

    // and the starting text is in the UI language whatever the content language is
    expect(theory?.initialPayload('ru')).toEqual({ text })
    expect(theory?.initialPayload('en')).toEqual({ text })

    // and the outline text is the first line that is not blank, the content the payload
    expect(theory?.outlineText({ text: '\n\nFirst line\nSecond line' })).toBe(
      'First line',
    )
    expect(theory?.project({ text: 'a' })).toEqual({ text: 'a' })

    // and it has no draftPayload, answerBody or AnswerResult
    expect(theory?.draftPayload).toBeUndefined()
    expect(theory?.answerBody).toBeUndefined()
    expect(theory?.AnswerResult).toBeUndefined()
  },
)

test('A type with no entry has none', () => {
  expect(entryFor('unregistered-type')).toBeUndefined()
  expect(entryFor('theory', [])).toBeUndefined()
})

test.each([
  {
    ui: 'en',
    texts: {
      theory: ['Theory', 'Theory', 'Explanation or text to read.'],
      'gap-fill': ['Gap fill', 'Gaps', 'The student types the missing words.'],
      dropdown: [
        'List choice',
        'List',
        'The student picks the word for each gap from a list.',
      ],
      matching: [
        'Matching',
        'Match',
        'The student matches left and right items.',
      ],
      test: [
        'Multiple choice',
        'Test',
        'Questions with one or more right options.',
      ],
      numeric: [
        'Number answer',
        'Value',
        'A question with a number as the answer.',
      ],
      'free-text': [
        'Written answer',
        'Text',
        'The student writes an answer, the teacher reads it.',
      ],
      'true-false': [
        'True or false',
        'T / F',
        'Statements the student marks true or false.',
      ],
      reorder: [
        'Ordering',
        'Order',
        'The student puts words, sentences or letters in order.',
      ],
    },
  },
  {
    ui: 'ru',
    texts: {
      theory: ['Теория', 'Теория', 'Объяснение или текст для чтения.'],
      'gap-fill': [
        'Пропуски',
        'Пропуски',
        'Ученик вписывает пропущенные слова.',
      ],
      dropdown: [
        'Выбор из списка',
        'Выбор',
        'Ученик выбирает слово для каждого пропуска из списка.',
      ],
      matching: [
        'Соответствие',
        'Пары',
        'Ученик соотносит элементы левой и правой колонок.',
      ],
      test: [
        'Тест с вариантами',
        'Тест',
        'Вопросы с одним или несколькими верными вариантами.',
      ],
      numeric: ['Числовой ответ', 'Число', 'Вопрос, ответ на который число.'],
      'free-text': [
        'Письменный ответ',
        'Текст',
        'Ученик пишет ответ, учитель читает его.',
      ],
      'true-false': [
        'Верно или неверно',
        'Верно?',
        'Утверждения, которые ученик отмечает верными или неверными.',
      ],
      reorder: [
        'Расстановка по порядку',
        'Порядок',
        'Ученик расставляет слова, предложения или буквы по порядку.',
      ],
    },
  },
])(
  '[web-content-items/R12-S6] The registry entries take their parts from the catalogue, UI language $ui',
  async ({ ui, texts }) => {
    // given the application's registry and the UI language
    await i18next.changeLanguage(ui)

    // when the entries of theory, gap-fill, dropdown, matching, test, numeric, free-text, true-false and reorder are read
    for (const entry of [
      theoryEntry,
      gapFillEntry,
      dropdownEntry,
      matchingEntry,
      testEntry,
      numericEntry,
      freeTextEntry,
      trueFalseEntry,
      reorderEntry,
    ]) {
      const row = catalogueRowOf(entry.code)

      // then each entry's name keys, description key and icon are the catalogue's for its code
      expect(entry.names).toEqual(row.names)
      expect(entry.icon).toBe(row.icon)
      // and the full name, short name and description are the texts of the catalogue
      expect([
        i18next.t(entry.names.full),
        i18next.t(entry.names.short),
        i18next.t(entry.names.description),
      ]).toEqual(texts[entry.code as keyof typeof texts])
    }

    // and the keys stay items.types.theory.*, items.types.gapFill.* items.types.dropdown.*, items.types.matching.*, items.types.test.*, items.types.numeric.*, items.types.freeText.*, items.types.trueFalse.* and items.types.reorder.*
    expect(theoryEntry.names).toEqual({
      short: 'items.types.theory.short',
      full: 'items.types.theory.full',
      description: 'items.types.theory.description',
    })
    expect(gapFillEntry.names).toEqual({
      short: 'items.types.gapFill.short',
      full: 'items.types.gapFill.full',
      description: 'items.types.gapFill.description',
    })
    expect(dropdownEntry.names).toEqual({
      short: 'items.types.dropdown.short',
      full: 'items.types.dropdown.full',
      description: 'items.types.dropdown.description',
    })
    expect(matchingEntry.names).toEqual({
      short: 'items.types.matching.short',
      full: 'items.types.matching.full',
      description: 'items.types.matching.description',
    })
    expect(testEntry.names).toEqual({
      short: 'items.types.test.short',
      full: 'items.types.test.full',
      description: 'items.types.test.description',
    })
    expect(numericEntry.names).toEqual({
      short: 'items.types.numeric.short',
      full: 'items.types.numeric.full',
      description: 'items.types.numeric.description',
    })
    expect(freeTextEntry.names).toEqual({
      short: 'items.types.freeText.short',
      full: 'items.types.freeText.full',
      description: 'items.types.freeText.description',
    })
    expect(trueFalseEntry.names).toEqual({
      short: 'items.types.trueFalse.short',
      full: 'items.types.trueFalse.full',
      description: 'items.types.trueFalse.description',
    })
    expect(reorderEntry.names).toEqual({
      short: 'items.types.reorder.short',
      full: 'items.types.reorder.full',
      description: 'items.types.reorder.description',
    })
  },
)
