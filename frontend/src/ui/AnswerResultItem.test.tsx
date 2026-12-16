import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { onCaughtError } from '../caughtError'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import i18n from '../i18n'
import {
  ItemTypesContext,
  type AnyItemTypeEntry,
  type ItemTypeEntry,
} from '../items/registry'
import { gapFillEntry } from '../items/gapFill/entry'
import { AnswerResultItem } from './AnswerResultItem'

afterEach(async () => {
  cleanup()
  await i18n.changeLanguage('en')
})

const SECRET = 'the student wrote this'

function boom(): never {
  throw new Error(SECRET)
}

const base = {
  names: { short: 'x', full: 'x', description: 'x' },
  icon: 'tTheory',
  initialPayload: () => ({}),
  outlineText: () => '',
  Editor: () => null,
  View: () => null,
} as const

const projectThrows: ItemTypeEntry = {
  ...base,
  code: 'projectThrows',
  project: boom,
  AnswerResult: () => <p>never shown</p>,
}
const resultThrows: ItemTypeEntry = {
  ...base,
  code: 'resultThrows',
  project: (payload) => payload,
  AnswerResult: boom,
}
const noResult: ItemTypeEntry = {
  ...base,
  code: 'noResult',
  project: (payload) => payload,
}
const registry: readonly AnyItemTypeEntry[] = [
  gapFillEntry,
  projectThrows,
  resultThrows,
  noResult,
]

const payload = {
  segments: [
    { type: 'text', text: 'The ' },
    { type: 'gap', answers: ['cat', 'kitty'] },
    { type: 'text', text: ' and the ' },
    { type: 'gap', answers: ['mat'] },
  ],
}

type Item = Partial<React.ComponentProps<typeof AnswerResultItem>>

function show(items: Item[]) {
  return render(
    <ItemTypesContext value={registry}>
      {items.map((item, at) => (
        <AnswerResultItem
          key={at}
          type="gap-fill"
          title="Cats"
          payload={payload}
          result="wrong"
          answer={['kitty', 'dog']}
          marks={['correct', 'wrong']}
          acceptedAnswers={[[], ['mat']]}
          lang="en"
          {...item}
        />
      ))}
    </ItemTypesContext>,
    { onCaughtError },
  )
}

let logged: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  logged = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => logged.mockRestore())

function noExtras(heading: string, result: string) {
  const section = screen.getByRole('heading', { level: 2, name: heading })
    .parentElement as HTMLElement
  expect(screen.queryByRole('list', { name: 'Result per gap' })).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByText(en.studentLesson.unsupported)).toBeNull()
  expect(section.textContent).toBe(`${heading}${result}`)
}

test('[web-course-students/R6-S1] A wrong gap-fill item shows the heading, the result line and the per-gap rows', () => {
  // given a wrong gap-fill item titled "Cats", one gap right and one wrong
  show([{}])

  // then the h2, the result line and the list "Result per gap" are shown
  expect(screen.getByRole('heading', { level: 2, name: 'Cats' })).toBeTruthy()
  // (the result line, then the hidden word of the wrong row)
  expect(screen.getAllByText('Not correct')).toHaveLength(2)
  const rows = screen
    .getByRole('list', { name: 'Result per gap' })
    .querySelectorAll('li')
  expect(rows).toHaveLength(2)
  expect(rows[0].textContent).toContain('kitty')
  expect(rows[1].textContent).toContain('dog')
  expect(rows[1].textContent).toContain('Right answer: mat')
  // and the sentence around the gaps is not shown, nor a control
  expect(screen.queryByText(/and the/)).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

test('[web-course-students/R6-S1] The three result lines show their words', () => {
  // given one item per result
  show([
    { title: 'A', result: 'correct', type: 'noResult' },
    { title: 'B', result: 'wrong', type: 'noResult' },
    { title: 'C', result: 'unchecked', type: 'noResult' },
  ])

  // then each has its word
  expect(screen.getByText('Correct')).toBeTruthy()
  expect(screen.getByText('Not correct')).toBeTruthy()
  expect(screen.getByText('Waiting for the teacher')).toBeTruthy()
})

test('[web-course-students/R6-S2] An entry with no AnswerResult shows the heading and the result line only', () => {
  // given a stub entry with no AnswerResult
  show([{ type: 'noResult', title: 'Describe your room', result: 'unchecked' }])

  // then the heading and the result line are all there is
  noExtras('Describe your room', 'Waiting for the teacher')
})

test('[web-course-students/R6-S2] An unknown type shows the heading and the result line only', () => {
  show([{ type: 'x-unknown', title: 'Odd', result: 'unchecked' }])
  noExtras('Odd', 'Waiting for the teacher')
})

test('[web-course-students/R6-S4] An empty or null title takes the catalogue name, else "Other item"', () => {
  // given titles that are null, empty, and a title that is not
  show([
    { type: 'voice-recording', title: null, result: 'unchecked' },
    { type: 'free-text', title: '', result: 'unchecked' },
    { type: 'x-unknown', title: null, result: 'unchecked' },
    { type: 'x-unknown', title: 'Kept as is', result: 'unchecked' },
  ])

  // then the headings are the names, in the order given
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual(['Voice recording', 'Written answer', 'Other item', 'Kept as is'])
})

test('[web-course-students/R6-S4] The untitled headings read in Russian', async () => {
  // given the UI language ru
  await i18n.changeLanguage('ru')
  show([
    { type: 'voice-recording', title: null, result: 'unchecked' },
    { type: 'free-text', title: '', result: 'unchecked' },
    { type: 'x-unknown', title: null, result: 'unchecked' },
  ])

  // then the headings are the Russian names
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    ru.items.types.voiceRecording.full,
    ru.items.types.freeText.full,
    ru.items.types.other.full,
  ])
})

const failing: [string, Item][] = [
  ['a throwing project', { type: 'projectThrows' }],
  ['a throwing AnswerResult', { type: 'resultThrows' }],
  ['marks null', { marks: null }],
  ['marks of another length', { marks: ['correct'] }],
  ['an answer that is not a list', { answer: 'kitty' }],
  ['an answer with a non-string', { answer: ['kitty', 3] }],
]

test.each(failing)(
  '[web-course-students/R6-S7] %s leaves the heading and the result line',
  (_name, item) => {
    // given a failing item between two normal ones
    show([{ title: 'First' }, { title: 'Broken', ...item }, { title: 'Last' }])

    // then the broken item keeps its h2 and its result line, with no list, text or alert
    const section = screen.getByRole('heading', { name: 'Broken' })
      .parentElement as HTMLElement
    expect(section.textContent).toBe('BrokenNot correct')
    expect(section.querySelector('ol')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(document.body.textContent).not.toContain(SECRET)
    // and the two normal items show their rows
    expect(
      screen.getAllByRole('list', { name: 'Result per gap' }),
    ).toHaveLength(2)
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual(['First', 'Broken', 'Last'])
  },
)
