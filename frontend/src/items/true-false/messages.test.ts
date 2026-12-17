import { expect, test } from 'vitest'
import { trueFalseErrors, trueFalseMessages, type Statement } from './messages'

// The check and the mapper of the true-false Editor (web-item-true-false R3), without the page.
// The banner count of R3-S13 and the request parts need the Editor and are completed with it.

const NBSP = String.fromCharCode(0xa0)
const rows = (...texts: string[]): Statement[] =>
  texts.map((text, at) => ({ id: at + 1, text, answer: 'true' }))

test('[web-item-true-false/R3-S8] a blank text and a missing answer are found in one pass, and a no-break space alone is not blank', () => {
  expect(trueFalseErrors([{ id: 1, text: '', answer: 'true' }])).toEqual({
    'payload.statements[0].text': ['REQUIRED'],
  })
  expect(
    trueFalseErrors([
      { id: 1, text: 'A', answer: '' },
      { id: 2, text: '   ', answer: 'false' },
    ]),
  ).toEqual({
    'payload.statements[0].answer': ['REQUIRED'],
    'payload.statements[1].text': ['REQUIRED'],
  })
  // U+001F is whitespace for `String.isBlank`, U+00A0 is not
  expect(trueFalseErrors([{ id: 1, text: '\u001f', answer: 'true' }])).toEqual({
    'payload.statements[0].text': ['REQUIRED'],
  })
  expect(trueFalseErrors([{ id: 1, text: NBSP, answer: 'true' }])).toBeNull()
  // the Editor reads a stored `not-stated` with the setting off as no answer
  expect(trueFalseErrors([{ id: 1, text: 'A', answer: '' }])).toEqual({
    'payload.statements[0].answer': ['REQUIRED'],
  })
})

test('[web-item-true-false/R3-S8] the messages of a blank text and of no answer stand at their own controls', () => {
  const placed = trueFalseMessages(
    {
      'payload.statements[0].text': ['REQUIRED'],
      'payload.statements[1].answer': ['REQUIRED'],
    },
    rows('', 'b'),
  )
  expect(placed.text.get(1)).toEqual({
    key: 'items.trueFalse.errors.text.REQUIRED',
    values: {},
  })
  expect(placed.answer.get(2)).toEqual({
    key: 'items.trueFalse.errors.answer.REQUIRED',
    values: {},
  })
  expect(placed.text.size + placed.answer.size).toBe(2)
  expect(placed.list).toEqual([])
})

test('[web-item-true-false/R3-S9] a repeat is marked at every later statement and a value with its own error is not compared', () => {
  expect(trueFalseErrors(rows('a', 'b', 'a'))).toEqual({
    'payload.statements[2].text': ['INVALID_FORMAT'],
  })
  expect(trueFalseErrors(rows('a', 'a', 'a'))).toEqual({
    'payload.statements[1].text': ['INVALID_FORMAT'],
    'payload.statements[2].text': ['INVALID_FORMAT'],
  })
  expect(trueFalseErrors(rows('a', '', 'a'))).toEqual({
    'payload.statements[1].text': ['REQUIRED'],
    'payload.statements[2].text': ['INVALID_FORMAT'],
  })
  expect(trueFalseErrors(rows('', '', 'b'))).toEqual({
    'payload.statements[0].text': ['REQUIRED'],
    'payload.statements[1].text': ['REQUIRED'],
  })
  const long = 'a'.repeat(501)
  expect(trueFalseErrors(rows(long, long))).toBeNull()
  // 500 letters are still compared
  expect(trueFalseErrors(rows('a'.repeat(500), 'a'.repeat(500)))).toEqual({
    'payload.statements[1].text': ['INVALID_FORMAT'],
  })
})

test('[web-item-true-false/R3-S9] the repeat message stands under the later statement only, never the earliest', () => {
  const snapshot = rows('a', 'b', 'a')
  const placed = trueFalseMessages(trueFalseErrors(snapshot) ?? {}, snapshot)
  expect([...placed.text.keys()]).toEqual([3])
  expect(placed.text.get(3)).toEqual({
    key: 'items.trueFalse.errors.text.INVALID_FORMAT',
    values: {},
  })
})

test('[web-item-true-false/R3-S10] only an exact repeat is a repeat', () => {
  const U = (code: number) => String.fromCharCode(code)
  const runs: string[][] = [
    ['Go', 'go', ' go', 'go '],
    ['ёлка', 'елка', 'Ёлка'],
    ['é', 'é'],
    [NBSP, 'a'],
    [U(0x2007), U(0xfeff), U(0x202f)],
  ]
  for (const run of runs) {
    expect(trueFalseErrors(rows(...run)), JSON.stringify(run)).toBeNull()
  }
  // the same figure space twice is an exact repeat, and not blank
  expect(trueFalseErrors(rows(U(0x2007), U(0x2007)))).toEqual({
    'payload.statements[1].text': ['INVALID_FORMAT'],
  })
})

test('[web-item-true-false/R3-S11] everything the check finds comes out in one pass, per statement', () => {
  const snapshot: Statement[] = [
    { id: 1, text: '', answer: '' },
    { id: 2, text: 'x', answer: '' },
    { id: 3, text: 'x', answer: 'true' },
  ]
  expect(trueFalseErrors(snapshot)).toEqual({
    'payload.statements[0].text': ['REQUIRED'],
    'payload.statements[0].answer': ['REQUIRED'],
    'payload.statements[1].answer': ['REQUIRED'],
    'payload.statements[2].text': ['INVALID_FORMAT'],
  })
  const placed = trueFalseMessages(trueFalseErrors(snapshot) ?? {}, snapshot)
  expect([...placed.text.keys()]).toEqual([1, 3])
  expect([...placed.answer.keys()]).toEqual([1, 2])
  // the single faults alone
  expect(
    trueFalseErrors([
      { id: 1, text: 'x', answer: 'true' },
      { id: 2, text: 'y', answer: '' },
    ]),
  ).toEqual({ 'payload.statements[1].answer': ['REQUIRED'] })
  expect(trueFalseErrors(rows('p', 'x', 'x'))).toEqual({
    'payload.statements[2].text': ['INVALID_FORMAT'],
  })
})

test('[web-item-true-false/R3-S12] a backend code is mapped to the control of its path, with its own message or the generic one', () => {
  const snapshot = rows('a', 'b', 'c')
  const one = (field: string, code: string) =>
    trueFalseMessages({ [field]: [code] }, snapshot)
  const key = 'items.trueFalse.errors.'
  const text = (code: string) => one('payload.statements[1].text', code).text
  expect(text('REQUIRED').get(2)).toEqual({
    key: `${key}text.REQUIRED`,
    values: {},
  })
  expect(text('TOO_LONG').get(2)).toEqual({
    key: `${key}text.TOO_LONG`,
    values: { max: 500 },
  })
  expect(text('INVALID_FORMAT').get(2)?.key).toBe(`${key}text.INVALID_FORMAT`)
  expect(text('INVALID_TYPE').get(2)).toEqual({
    key: 'fieldErrors.INVALID_TYPE',
    values: {},
  })
  const answer = (code: string) =>
    one('payload.statements[1].answer', code).answer
  expect(answer('REQUIRED').get(2)?.key).toBe(`${key}answer.REQUIRED`)
  expect(answer('INVALID_FORMAT').get(2)?.key).toBe(
    `${key}answer.INVALID_FORMAT`,
  )
  expect(answer('INVALID_TYPE').get(2)?.key).toBe('fieldErrors.INVALID_TYPE')
  // a null statement or a wrong type at the statement itself: generic, under the text area
  for (const code of ['REQUIRED', 'INVALID_TYPE']) {
    const placed = one('payload.statements[1]', code)
    expect(placed.text.get(2)).toEqual({
      key: `fieldErrors.${code}`,
      values: {},
    })
    expect(placed.answer.size).toBe(0)
  }
  // the list-level paths go under the Add row
  for (const code of ['REQUIRED', 'TOO_SHORT']) {
    expect(one('payload.statements', code).list).toEqual([
      { key: `${key}statementsTooFew`, values: { min: 1 } },
    ])
  }
  expect(one('payload.statements', 'TOO_LONG').list).toEqual([
    { key: `${key}statementsTooMany`, values: { max: 25 } },
  ])
  expect(one('payload.statements', 'INVALID_TYPE').list).toEqual([
    { key: 'fieldErrors.INVALID_TYPE', values: {} },
  ])
  // the first code of a path wins: REQUIRED, then TOO_LONG, then INVALID_FORMAT
  const several = trueFalseMessages(
    { 'payload.statements[0].text': ['INVALID_FORMAT', 'TOO_LONG'] },
    snapshot,
  )
  expect(several.text.get(1)?.key).toBe(`${key}text.TOO_LONG`)
})

test('[web-item-true-false/R3-S13] the same keys and codes give the same messages, whether they come from the check or from a 400', () => {
  const snapshot = rows('a', 'a')
  const fromCheck = trueFalseMessages(trueFalseErrors(snapshot) ?? {}, snapshot)
  const fromBackend = trueFalseMessages(
    { 'payload.statements[1].text': ['INVALID_FORMAT'] },
    snapshot,
  )
  expect(fromCheck).toEqual(fromBackend)
  expect([...fromCheck.text.entries()]).toEqual([
    [2, { key: 'items.trueFalse.errors.text.INVALID_FORMAT', values: {} }],
  ])
})

test('[web-item-true-false/R3-S13] a key the mapper cannot place gives no message, so the banner is left to the count rule', () => {
  const snapshot = rows('a', 'b')
  const none = { text: new Map(), answer: new Map(), list: [] }
  const unplaceable: Record<string, string[]>[] = [
    { 'payload.statements[9].text': ['REQUIRED'] },
    { payload: ['UNKNOWN_FIELD'] },
    { 'payload.allowNotStated': ['INVALID_TYPE'] },
    { payload: ['INVALID_FORMAT'] },
  ]
  for (const errors of unplaceable) {
    expect(trueFalseMessages(errors, snapshot), JSON.stringify(errors)).toEqual(
      none,
    )
  }
})

test('[web-item-true-false/R3-S13] two keys for one control give one message, and a radio-group key beside an unplaceable key places only its own', () => {
  const snapshot = rows('a', 'b')
  const both = trueFalseMessages(
    {
      'payload.statements[0].text': ['REQUIRED'],
      'payload.statements[0]': ['REQUIRED'],
    },
    snapshot,
  )
  expect([...both.text.entries()]).toEqual([
    [1, { key: 'items.trueFalse.errors.text.REQUIRED', values: {} }],
  ])
  const group = trueFalseMessages(
    {
      'payload.statements[0].answer': ['INVALID_FORMAT'],
      'payload.allowNotStated': ['INVALID_TYPE'],
    },
    snapshot,
  )
  expect([...group.answer.entries()]).toEqual([
    [1, { key: 'items.trueFalse.errors.answer.INVALID_FORMAT', values: {} }],
  ])
  // two keys, one message: the Editor counts one mark against two keys and shows the banner
  expect(group.text.size + group.list.length).toBe(0)
  expect(
    Object.keys({
      'payload.statements[0].answer': 1,
      'payload.allowNotStated': 1,
    }).length,
  ).toBeGreaterThan(group.answer.size)
})
