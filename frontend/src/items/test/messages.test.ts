import { expect, test } from 'vitest'
import { testErrors, testMessages, type Question } from './messages'

// The check and the mapper of the test Editor (web-item-test R2), without the page.

const question = (
  id: number,
  texts: string[],
  extra: Partial<Question> = {},
): Question => ({
  id,
  text: `Q${id}`,
  multiple: false,
  options: texts.map((text, at) => ({
    id: id * 100 + at,
    text,
    correct: false,
  })),
  ...extra,
})

test('The check gives no question alone, then every rule in one pass', () => {
  expect(testErrors([])).toEqual({ 'payload.questions': ['REQUIRED'] })
  expect(testErrors([question(1, ['a', 'b'])])).toBeNull()
  expect(
    testErrors([
      question(1, ['a', 'a', ' '], { text: '' }),
      question(2, ['x']),
      question(3, []),
    ]),
  ).toEqual({
    'payload.questions[0].text': ['REQUIRED'],
    'payload.questions[0].options[1].text': ['INVALID_FORMAT'],
    'payload.questions[0].options[2].text': ['REQUIRED'],
    'payload.questions[1].options': ['TOO_SHORT'],
    'payload.questions[2].options': ['REQUIRED'],
  })
})

test('Several marks with `multiple` not true are refused, whatever the repeats say', () => {
  const marked = question(1, ['a', 'a'])
  marked.options.forEach((option) => (option.correct = true))
  expect(testErrors([marked])).toEqual({
    'payload.questions[0].options[1].text': ['INVALID_FORMAT'],
    'payload.questions[0].options': ['INVALID_FORMAT'],
  })
  expect(testErrors([{ ...marked, multiple: true }])).toEqual({
    'payload.questions[0].options[1].text': ['INVALID_FORMAT'],
  })
})

test('An over-long option is compared for no repeat', () => {
  const long = 'a'.repeat(101)
  expect(testErrors([question(1, [long, long])])).toBeNull()
})

test('The mapper reads the errors and the snapshot, one message for each input, first code first', () => {
  const snapshot = [question(1, ['a', 'b']), question(2, ['c', 'd'])]
  const placed = testMessages(
    {
      'payload.questions[1].text': ['TOO_LONG', 'REQUIRED'],
      'payload.questions[1]': ['INVALID_TYPE'],
      'payload.questions[0].options[1].text': ['INVALID_FORMAT'],
      'payload.questions[0].options[1]': ['REQUIRED'],
      'payload.questions[0].options': ['TOO_SHORT', 'INVALID_FORMAT'],
      'payload.questions': ['TOO_LONG'],
    },
    snapshot,
  )
  expect(placed.text.get(2)).toEqual({
    key: 'items.test.errors.text.REQUIRED',
    values: { max: '500' },
  })
  expect(placed.option.get(101)?.key).toBe(
    'items.test.errors.option.INVALID_FORMAT',
  )
  expect(placed.options.get(1)?.map((message) => message.key)).toEqual([
    'items.test.errors.optionsTooFew',
    'items.test.errors.severalCorrect',
  ])
  expect(placed.list.map((message) => message.key)).toEqual([
    'items.test.errors.questionsTooMany',
  ])
})

test('A key the mapper cannot place gives no message', () => {
  const snapshot = [question(1, ['a', 'b'])]
  const placed = testMessages(
    {
      'payload.questions[9].text': ['REQUIRED'],
      'payload.questions[0].options[7].text': ['REQUIRED'],
      'payload.questions[0].extra': ['UNKNOWN_FIELD'],
      payload: ['INVALID_FORMAT'],
    },
    snapshot,
  )
  expect(placed.text.size + placed.option.size + placed.options.size).toBe(0)
  expect(placed.list).toEqual([])
})
