import { expect, test } from 'vitest'
import { isBlank } from './isBlank'

// `String.isBlank` of Java (the whitespace of `Character.isWhitespace`), in the shared module.
test('isBlank follows String.isBlank: U+001F is blank, U+00A0, U+2007, U+202F and U+FEFF are not', () => {
  expect(isBlank('')).toBe(true)
  expect(isBlank(' \t\n\u001f　')).toBe(true)
  for (const code of [0xa0, 0x2007, 0x202f, 0xfeff]) {
    expect(isBlank(String.fromCharCode(code))).toBe(false)
  }
  expect(isBlank(' a ')).toBe(false)
})
