import { expect, test } from 'vitest'
import { parseGapMarkup, toMarkup } from '../gapFill/markup'

// The dropdown form of `toMarkup` and `parseGapMarkup` (web-item-dropdown/R1-S6); the parser
// module is not changed by this change.

const text = (value: string) => ({ type: 'text', text: value })
const gap = (options: string[], correct: number) => ({
  type: 'gap',
  options,
  correct,
})

const rows = [
  {
    name: 'two options, correct 0',
    segments: [gap(['a', 'b'], 0)],
    markup: '[a*/b]',
  },
  {
    name: 'three options, correct 1',
    segments: [text('The cat '), gap(['is', 'was', 'are'], 1), text(' here.')],
    markup: 'The cat [is/was*/are] here.',
  },
  {
    name: 'five options, correct 2',
    segments: [gap(['a', 'b', 'c', 'd', 'e'], 2)],
    markup: '[a/b/c*/d/e]',
  },
  {
    name: 'five options, correct 4',
    segments: [gap(['a', 'b', 'c', 'd', 'e'], 4)],
    markup: '[a/b/c/d/e*]',
  },
  {
    name: 'options holding / * [ ] and a backslash',
    segments: [gap(['a/b', 'c*', '[d]', 'e\\f'], 3)],
    markup: '[a\\/b/c\\*/\\[d\\]/e\\\\f*]',
  },
  {
    name: 'Cyrillic options with ё and е',
    segments: [text('Кошка '), gap(['идёт', 'идет'], 0), text(' дома.')],
    markup: 'Кошка [идёт*/идет] дома.',
  },
  {
    name: 'an emoji option',
    segments: [gap(['😀', 'b'], 0)],
    markup: '[😀*/b]',
  },
  {
    name: 'a text segment holding a newline',
    segments: [text('One\nTwo '), gap(['a', 'b'], 1)],
    markup: 'One\nTwo [a/b*]',
  },
]

test.each(rows)(
  '[web-item-dropdown/R1-S6] toMarkup writes one star after the correct option and parsing it back gives the same payload: $name',
  ({ segments, markup }) => {
    // when the payload is written and read back
    const written = toMarkup({ segments }, 'dropdown')
    const read = parseGapMarkup(written, 'dropdown')

    // then the markup has one unescaped star, at the end of the correct option
    expect(written).toBe(markup)
    expect(written.replace(/\\./g, '').split('*')).toHaveLength(2)

    // and the segments equal the written ones with no error
    expect(read.segments).toEqual(segments)
    expect(read.errors).toEqual([])
  },
)

test('[web-item-dropdown/R1-S6] A correct outside the options is written with no star, and a payload that is not {segments: array} gives the empty string', () => {
  // given payloads whose correct is outside the options
  // when they are written
  // then there is no star
  expect(toMarkup({ segments: [gap(['a', 'b'], 2)] }, 'dropdown')).toBe('[a/b]')
  expect(toMarkup({ segments: [gap(['a', 'b'], -1)] }, 'dropdown')).toBe(
    '[a/b]',
  )

  // and a payload that is not {segments: array} gives '' and does not throw
  for (const payload of [null, undefined, 'x', 3, {}, { segments: 'x' }]) {
    expect(toMarkup(payload, 'dropdown')).toBe('')
  }
})
