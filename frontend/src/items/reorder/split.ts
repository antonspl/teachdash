import { isBlank } from '../isBlank'
import type { Mode } from './limits'

// Splitting the text of an entry into units and joining units back into a text (design.md
// decision 3). Whitespace is the one set of `items/isBlank.ts` (Java `Character.isWhitespace`),
// never `\s` or `trim()`, so a no-break space is content.

const isSpace = (char: string): boolean => isBlank(char)

// The text without the whitespace at its ends.
function cut(text: string): string {
  let start = 0
  let end = text.length
  while (start < end && isSpace(text[start])) start += 1
  while (end > start && isSpace(text[end - 1])) end -= 1
  return text.slice(start, end)
}

// The pieces between runs of whitespace; empty pieces are dropped.
function groups(text: string): string[] {
  const pieces: string[] = []
  let from = -1
  for (let at = 0; at < text.length; at += 1) {
    if (isSpace(text[at])) {
      if (from >= 0) pieces.push(text.slice(from, at))
      from = -1
    } else if (from < 0) {
      from = at
    }
  }
  if (from >= 0) pieces.push(text.slice(from))
  return pieces
}

const hasSpace = (text: string): boolean => {
  for (let at = 0; at < text.length; at += 1) {
    if (isSpace(text[at])) return true
  }
  return false
}

// The user-perceived characters of a text by `Intl.Segmenter` where the browser has it, else the
// code points (D9). Read at the call, so an environment without it falls back with no error.
export function characters(text: string): string[] {
  if (typeof Intl.Segmenter === 'function') {
    return Array.from(
      new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text),
      (part) => part.segment,
    )
  }
  return Array.from(text)
}

// The count of user-perceived characters, the "longer than one character" of the display join.
export const characterCount = (text: string): number => characters(text).length

// The typed text as units, by the mode.
export function splitUnits(text: string, mode: Mode): string[] {
  if (mode === 'words') return groups(text)
  if (mode === 'sentences') {
    return text
      .split(/\r?\n/)
      .map(cut)
      .filter((line) => line !== '')
  }
  const trimmed = cut(text)
  return hasSpace(trimmed) ? groups(trimmed) : characters(trimmed)
}

// The display join of the stored units: words by single spaces, sentences by line feeds,
// letters by single spaces when some unit is longer than one user-perceived character, else
// with no separator.
export function joinUnits(units: readonly string[], mode: Mode): string {
  if (mode === 'sentences') return units.join('\n')
  if (mode === 'words') return units.join(' ')
  return units.some((unit) => characterCount(unit) > 1)
    ? units.join(' ')
    : units.join('')
}
