import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { gapFillEntry, type GapFillContent } from './entry'

// The gap-fill AnswerResult (web-student-content R5-S2, R5-S3, R5-S4, R5-S8).

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const AnswerResult = gapFillEntry.AnswerResult!
const content: GapFillContent = {
  segments: [
    { type: 'text', text: 'A ' },
    { type: 'gap' },
    { type: 'text', text: ' and ' },
    { type: 'gap' },
  ],
}

type Props = {
  answer?: unknown
  marks?: unknown
  acceptedAnswers?: unknown
  lang?: string
}

function show({
  answer = ['cat', 'dog'],
  marks = ['correct', 'wrong'],
  acceptedAnswers = [
    ['cat', 'kitty'],
    ['mat', 'rug'],
  ],
  lang = 'en',
}: Props = {}) {
  return render(
    <AnswerResult
      content={content}
      answer={answer as string[]}
      marks={marks}
      acceptedAnswers={acceptedAnswers}
      lang={lang}
    />,
  )
}

test('[web-student-content/R5-S2] A row for every gap, the right answers only under the wrong one', () => {
  show()
  const list = screen.getByRole('list', { name: 'Result per gap' })
  expect(list.tagName).toBe('OL')
  const rows = within(list).getAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(rows[0].textContent).toBe('CorrectGap 1 cat')
  expect(rows[1].textContent).toBe(
    'Not correctGap 2 dogRight answer: mat or rug',
  )
  expect(rows[0].querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  expect(rows[1].querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  expect(rows[0].textContent).not.toContain('Right answer')
  // no tab stop in the rows
  expect(list.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0)
})

test('[web-student-content/R5-S2] A correct item shows its rows too, an empty answer shows the label alone, a wrong empty row still lists the right answers', () => {
  show({ answer: ['', ''], marks: ['correct', 'wrong'] })
  const rows = screen.getAllByRole('listitem')
  expect(rows[0].textContent).toBe('CorrectGap 1')
  expect(rows[1].textContent).toBe('Not correctGap 2Right answer: mat or rug')
})

test('[web-student-content/R5-S2] In Russian the labels and the sentence are Russian', async () => {
  await i18next.changeLanguage('ru')
  show({ lang: 'en' })
  expect(
    screen.getByRole('list', { name: 'Результат по пропускам' }),
  ).not.toBeNull()
  const rows = screen.getAllByRole('listitem')
  expect(rows[0].textContent).toBe('ВерноПропуск 1 cat')
  expect(rows[1].textContent).toBe(
    'НеверноПропуск 2 dogПравильный ответ: mat or rug',
  )
})

test('[web-student-content/R5-S3] The right answers are joined in the content language, in a lang span', () => {
  const view = show({
    answer: ['x', 'y'],
    marks: ['wrong', 'correct'],
    acceptedAnswers: [['котёнок', 'кот', 'кошка'], ['b']],
    lang: 'ru',
  })
  const line = view.container.querySelector('p')!
  // Intl.ListFormat of `ru` joins with "или"; the spec's example text writes "or"
  expect(line.textContent).toBe('Right answer: котёнок, кот или кошка')
  const span = line.querySelector('span')!
  expect(span.getAttribute('lang')).toBe('ru')
  // the sent answer carries the content language too
  expect(screen.getByText('x').getAttribute('lang')).toBe('ru')
})

test('[web-student-content/R5-S3] One accepted answer is shown alone, and a long word is not clipped', () => {
  const long = 'a'.repeat(200)
  const view = show({
    answer: ['x', 'y'],
    marks: ['wrong', 'wrong'],
    acceptedAnswers: [['кот'], [long]],
    lang: 'en',
  })
  const lines = view.container.querySelectorAll('p')
  expect(lines[0].textContent).toBe('Right answer: кот')
  expect(lines[1].textContent).toBe(`Right answer: ${long}`)
})

test.each([
  ['marks null', { marks: null }],
  ['marks of one element', { marks: ['correct'] }],
  [
    'acceptedAnswers of three arrays',
    { acceptedAnswers: [['a'], ['b'], ['c']] },
  ],
  ['answer of one string', { answer: ['a'] }],
  ['marks not an array', { marks: 'correct' }],
  ['marks with a wrong element', { marks: ['correct', 5] }],
  ['acceptedAnswers with a wrong element', { acceptedAnswers: [['a'], 'b'] }],
  ['answer null', { answer: null }],
  ['all of them null', { answer: null, marks: null, acceptedAnswers: null }],
  ['an unknown mark word', { marks: ['correct', 'maybe'] }],
  ['an answer that is not a string', { answer: ['a', 3] }],
])(
  '[web-student-content/R5-S4] %s renders nothing and never throws',
  (_name, props) => {
    const view = show(props as Props)
    expect(view.container.innerHTML).toBe('')
  },
)

test('[web-student-content/R5-S4] Units that line up render the rows', () => {
  show()
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

test('[web-student-content/R5-S8] A malformed language falls back to the UI language', () => {
  const view = show({
    marks: ['wrong', 'correct'],
    answer: ['x', 'y'],
    acceptedAnswers: [['cat', 'kitty'], ['a']],
    lang: 'e n',
  })
  expect(view.container.querySelector('p')!.textContent).toBe(
    'Right answer: cat or kitty',
  )
})

test('[web-course-students/R6-S8] An empty lang renders no lang attribute and lists in the UI language', () => {
  const { container } = show({ lang: '' })
  expect(container.querySelectorAll('[lang]')).toHaveLength(0)
  expect(container.textContent).toContain('Right answer: mat or rug')
})
