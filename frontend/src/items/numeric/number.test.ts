import { expect, test } from 'vitest'
import { ANSWER_PATTERN, TOLERANCE_PATTERN, cleanNumber, toDot } from './number'

// The value lists of web-item-numeric R2-S2 (the answer) and R2-S3 (the tolerance), run
// through the helpers the way the check does: clean, then match the pattern.
const passes = (pattern: RegExp, value: string) =>
  pattern.test(cleanNumber(toDot(value)))

test('the answer accepts the values of the accepted list, "-0" and a minus included', () => {
  for (const value of [
    '12.5',
    '-3',
    '-0',
    '-0.0',
    '007',
    '0012.50',
    '1,5',
    ' 12,5 ',
    '123456789012345',
    '-0.1234567890',
  ]) {
    expect(passes(ANSWER_PATTERN, value), JSON.stringify(value)).toBe(true)
  }
})

test('the answer refuses the values of the refused list', () => {
  for (const value of [
    '1e3',
    '+1',
    '.5',
    '5.',
    '1 000',
    '-',
    ',',
    '.',
    '−5',
    '–5',
    '５',
    '٣',
    '1.2.3',
    '1,000.5',
    'abc',
    '',
    '1234567890123456',
    '0.12345678901',
  ]) {
    expect(passes(ANSWER_PATTERN, value), JSON.stringify(value)).toBe(false)
  }
})

test('the tolerance accepts the values of the accepted list', () => {
  for (const value of [
    '0',
    '0.5',
    '0.00',
    '007',
    '1,5',
    '123456789012345',
    '0.1234567890',
  ]) {
    expect(passes(TOLERANCE_PATTERN, value), JSON.stringify(value)).toBe(true)
  }
})

test('the tolerance refuses a minus, "-0" included, and what the answer refuses', () => {
  for (const value of [
    '-1',
    '-0',
    '-0.5',
    '−1',
    '1e3',
    '+1',
    '.5',
    '5.',
    '1 000',
    '-',
    '',
    '1234567890123456',
    '0.12345678901',
  ]) {
    expect(passes(TOLERANCE_PATTERN, value), JSON.stringify(value)).toBe(false)
  }
})

test('toDot replaces every comma by a point, keeps the length and replaces no minus or dash', () => {
  expect(toDot('1,5')).toBe('1.5')
  expect(toDot('1,000,5')).toBe('1.000.5')
  expect(toDot(',')).toBe('.')
  expect(toDot('12345')).toBe('12345')
  expect(toDot('a,b,c').length).toBe(5)
  for (const value of ['−5,5', '–5', '—5', '-5']) {
    expect(toDot(value)).toBe(value.replace(',', '.'))
  }
  expect(toDot('−5')).toBe('−5')
})

test('cleanNumber trims both ends, U+00A0 and U+202F included, and touches nothing inside', () => {
  expect(cleanNumber(' 12.5 ')).toBe('12.5')
  expect(cleanNumber(' 12.5 ')).toBe('12.5')
  expect(cleanNumber('\t-3\n')).toBe('-3')
  expect(cleanNumber('1 000')).toBe('1 000')
  expect(cleanNumber('   ')).toBe('')
})

test('the patterns hold the digit limits at the edge', () => {
  expect(ANSWER_PATTERN.test('9'.repeat(15))).toBe(true)
  expect(ANSWER_PATTERN.test('9'.repeat(16))).toBe(false)
  expect(ANSWER_PATTERN.test(`0.${'9'.repeat(10)}`)).toBe(true)
  expect(ANSWER_PATTERN.test(`0.${'9'.repeat(11)}`)).toBe(false)
  expect(TOLERANCE_PATTERN.test(`${'9'.repeat(15)}.${'9'.repeat(10)}`)).toBe(
    true,
  )
})
