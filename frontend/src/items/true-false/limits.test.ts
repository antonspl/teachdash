import { expect, test } from 'vitest'
import {
  isOverLength,
  MAX_STATEMENT_LENGTH,
  MAX_STATEMENTS,
  MIN_STATEMENTS,
} from './limits'

test('[web-item-true-false/R3-S9] the limits are the numbers of item-true-false R2: 1 to 25 statements of up to 500 characters', () => {
  expect([MIN_STATEMENTS, MAX_STATEMENTS, MAX_STATEMENT_LENGTH]).toEqual([
    1, 25, 500,
  ])
})

test('[web-item-true-false/R3-S9] a text is over the limit from 501 UTF-16 units, so two texts of 501 letters are never compared', () => {
  expect(isOverLength('a'.repeat(500))).toBe(false)
  expect(isOverLength('a'.repeat(501))).toBe(true)
  expect(isOverLength('я'.repeat(501))).toBe(true)
  // an astral character is two units, as at the backend
  expect(isOverLength('😀'.repeat(250))).toBe(false)
  expect(isOverLength('😀'.repeat(251))).toBe(true)
  expect(isOverLength('')).toBe(false)
})
