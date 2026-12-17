import { expect, test } from 'vitest'
import {
  cleanLimit,
  DIGITS,
  emittedLimit,
  MAX_LIMIT,
  MAX_PROMPT,
  MIN_LIMIT,
} from './limits'

const NBSP = String.fromCharCode(0xa0)
const NNBSP = String.fromCharCode(0x202f)

test('the limits are the numbers of item-free-text R2', () => {
  expect([MIN_LIMIT, MAX_LIMIT, MAX_PROMPT]).toEqual([1, 10000, 20000])
})

test('[web-item-free-text/R1-S4] a limit is cleaned by its outer whitespace and emitted as a number only when all digits', () => {
  expect(cleanLimit(' 12 ')).toBe('12')
  expect(cleanLimit(`${NBSP}12${NNBSP}`)).toBe('12')
  expect(emittedLimit('007')).toBe(7)
  expect(emittedLimit(' 12 ')).toBe(12)
  expect(emittedLimit('')).toBeUndefined()
  expect(emittedLimit('  ')).toBeUndefined()
  expect(emittedLimit('abc')).toBe('abc')
  expect(emittedLimit('1e3')).toBe('1e3')
  expect(emittedLimit('1 000')).toBe('1 000')
  expect(emittedLimit('99999999999')).toBe(99999999999)
  // too long for an exact number: kept as written, so the check refuses it
  expect(emittedLimit('9'.repeat(400))).toBe('9'.repeat(400))
})

test('[web-item-free-text/R2-S2] the digit pattern is ASCII only', () => {
  for (const ok of ['0', '000', '10001', '99999999999', '007']) {
    expect(DIGITS.test(ok), ok).toBe(true)
  }
  for (const bad of [
    '-3',
    '5.0',
    '1e3',
    '+5',
    '1,5',
    '1 000',
    '٣',
    '５',
    'abc',
    '',
  ]) {
    expect(DIGITS.test(bad), bad).toBe(false)
  }
})
