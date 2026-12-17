import { expect, test } from 'vitest'
import { numericErrors, numericMessages, type Question } from './messages'

// The check and the mapper of the numeric Editor (web-item-numeric R2), without the page.

const question = (id: number, extra: Partial<Question> = {}): Question => ({
  id,
  text: `Q${id}`,
  answer: '1',
  tolerance: '0',
  ...extra,
})

test('The check gives no question alone, then every rule in one pass', () => {
  expect(numericErrors([])).toEqual({ 'payload.questions': ['REQUIRED'] })
  expect(numericErrors([question(1)])).toBeNull()
  expect(
    numericErrors([
      question(1, { text: ' ', answer: '1e3', tolerance: '-1' }),
      question(2, { answer: '', tolerance: '1 5', unit: 'km' }),
      question(3, { answer: '-0', unit: undefined }),
    ]),
  ).toEqual({
    'payload.questions[0].text': ['REQUIRED'],
    'payload.questions[0].answer': ['INVALID_FORMAT'],
    'payload.questions[0].tolerance': ['INVALID_FORMAT'],
    'payload.questions[1].answer': ['REQUIRED'],
    'payload.questions[1].tolerance': ['INVALID_FORMAT'],
  })
})

test('"-0" passes on the answer and fails on the tolerance, a blank is REQUIRED and never INVALID_FORMAT', () => {
  expect(numericErrors([question(1, { answer: '-0' })])).toBeNull()
  expect(numericErrors([question(1, { tolerance: '-0' })])).toEqual({
    'payload.questions[0].tolerance': ['INVALID_FORMAT'],
  })
  expect(
    numericErrors([question(1, { answer: String.fromCharCode(0x1f) })]),
  ).toEqual({ 'payload.questions[0].answer': ['REQUIRED'] })
})

test('The mapper places a code by the id of the snapshot, the first code of an input and the generic fallback', () => {
  const placed = numericMessages(
    {
      'payload.questions[1].text': ['TOO_LONG', 'REQUIRED'],
      'payload.questions[1].answer': ['TOO_LONG'],
      'payload.questions[1].tolerance': ['INVALID_FORMAT'],
      'payload.questions[1].unit': ['TOO_LONG'],
      'payload.questions[0]': ['INVALID_TYPE'],
      'payload.questions': ['REQUIRED', 'TOO_SHORT', 'TOO_LONG'],
    },
    [question(7), question(8)],
  )
  expect(placed.text.get(8)).toEqual({
    key: 'items.numeric.errors.text.REQUIRED',
    values: { max: '500' },
  })
  expect(placed.answer.get(8)).toEqual({
    key: 'fieldErrors.TOO_LONG',
    values: {},
  })
  expect(placed.tolerance.get(8)?.key).toBe(
    'items.numeric.errors.tolerance.INVALID_FORMAT',
  )
  expect(placed.unit.get(8)).toEqual({
    key: 'items.numeric.errors.unit.TOO_LONG',
    values: { max: '20' },
  })
  // a question-level key stands under the text area of a question with none of its own
  expect(placed.text.get(7)).toEqual({
    key: 'fieldErrors.INVALID_TYPE',
    values: {},
  })
  expect(placed.list.map((message) => message.key)).toEqual([
    'items.numeric.errors.questionsTooFew',
    'items.numeric.errors.questionsTooMany',
  ])
})

test('A key the mapper cannot place gives no message', () => {
  const placed = numericMessages(
    {
      'payload.questions[9].text': ['REQUIRED'],
      'payload.questions[0].extra': ['UNKNOWN_FIELD'],
      payload: ['INVALID_FORMAT'],
    },
    [question(1)],
  )
  expect(placed.text.size + placed.answer.size + placed.unit.size).toBe(0)
  expect(placed.tolerance.size + placed.list.length).toBe(0)
})
