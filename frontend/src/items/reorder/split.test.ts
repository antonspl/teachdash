import { afterEach, expect, test, vi } from 'vitest'
import { characterCount, joinUnits, splitUnits } from './split'

afterEach(() => {
  vi.unstubAllGlobals()
})

const NBSP = ' '
const withoutSegmenter = () =>
  vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined })

test.each([
  ['I like green apples', ['I', 'like', 'green', 'apples']],
  ['   I   like  green  ', ['I', 'like', 'green']],
  ['I\tlike\ngreen', ['I', 'like', 'green']],
  ["Hello, world!  It's ok.", ['Hello,', 'world!', "It's", 'ok.']],
  ['Привет, мир ёлка', ['Привет,', 'мир', 'ёлка']],
  ['', []],
  ['   ', []],
  [`в${NBSP}лесу`, [`в${NBSP}лесу`]],
])('[web-item-reorder/R2-S5] Words mode cuts %j into %j', (text, units) => {
  expect(splitUnits(text, 'words')).toEqual(units)
})

test('[web-item-reorder/R2-S5] Words of 100 and 101 letters stay one unit each', () => {
  expect(splitUnits('a'.repeat(100), 'words')).toEqual(['a'.repeat(100)])
  expect(splitUnits('a'.repeat(101), 'words')).toEqual(['a'.repeat(101)])
})

test.each([
  ['First, wash the rice.\nThen boil it.', 2],
  ['First, wash the rice.\n\n   \nThen boil it.\n', 2],
  ['  First, wash the rice.  \n\tThen boil it.', 2],
  ['First, wash the rice.\r\nThen boil it.', 2],
])(
  '[web-item-reorder/R2-S6] Sentences mode cuts %j by lines',
  (text, count) => {
    expect(splitUnits(text, 'sentences')).toEqual([
      'First, wash the rice.',
      'Then boil it.',
    ])
    expect(count).toBe(2)
  },
)

test('[web-item-reorder/R2-S6] A line is a unit whatever it holds, and long lines stay whole', () => {
  expect(splitUnits('I like tea', 'sentences')).toEqual(['I like tea'])
  const units = splitUnits(
    `${'a'.repeat(500)}\n${'b'.repeat(501)}`,
    'sentences',
  )
  expect(units.map((unit) => unit.length)).toEqual([500, 501])
})

const seven = [
  ['cat', ['c', 'a', 't']],
  ['éa', ['é', 'a']],
  ['éa', ['é', 'a']],
  ['\u{1F600}a', ['\u{1F600}', 'a']],
  ['\u{1F600}\u{1F600}', ['\u{1F600}', '\u{1F600}']],
  ['\u{1F469}‍\u{1F3EB}a', ['\u{1F469}‍\u{1F3EB}', 'a']],
  ['ёж', ['ё', 'ж']],
] as const

test.each(seven)(
  '[web-item-reorder/R2-S7] Letters mode cuts %j into user-perceived characters',
  (text, units) => {
    expect(splitUnits(text, 'letters')).toEqual(units)
  },
)

test('[web-item-reorder/R2-S7] The ZWJ emoji is five UTF-16 units and 26 letters are 26 units', () => {
  expect('\u{1F469}‍\u{1F3EB}'.length).toBe(5)
  expect(splitUnits('abcdefghijklmnopqrstuvwxyz', 'letters')).toHaveLength(26)
})

test('[web-item-reorder/R2-S7] Without Intl.Segmenter nothing throws and the text is cut by code points', () => {
  withoutSegmenter()
  expect(typeof Intl.Segmenter).toBe('undefined')
  expect(splitUnits('cat', 'letters')).toEqual(['c', 'a', 't'])
  expect(splitUnits('\u{1F600}a', 'letters')).toEqual(['\u{1F600}', 'a'])
  expect(splitUnits('\u{1F600}\u{1F600}', 'letters')).toHaveLength(2)
  expect(splitUnits('ёж', 'letters')).toEqual(['ё', 'ж'])
  expect(splitUnits('éa', 'letters')).toEqual(['e', '́', 'a'])
  expect(splitUnits('\u{1F469}‍\u{1F3EB}a', 'letters')).toEqual([
    '\u{1F469}',
    '‍',
    '\u{1F3EB}',
    'a',
  ])
  expect(characterCount('é')).toBe(2)
})

test.each([
  ['ch a t', ['ch', 'a', 't']],
  ['c a t', ['c', 'a', 't']],
  ['cat ', ['c', 'a', 't']],
  [' cat', ['c', 'a', 't']],
  ['c\na\tt', ['c', 'a', 't']],
  ['c  a', ['c', 'a']],
  ['abcde f', ['abcde', 'f']],
  ['\u{1F600}\u{1F600} a', ['\u{1F600}\u{1F600}', 'a']],
  ['   ', []],
  ['ст о л', ['ст', 'о', 'л']],
  [`c${NBSP}a`, ['c', NBSP, 'a']],
])('[web-item-reorder/R2-S8] Letters mode cuts %j on spaces', (text, units) => {
  expect(splitUnits(text, 'letters')).toEqual(units)
})

test('[web-item-reorder/R2-S8] A trailing space does not flip the cut while typing', () => {
  expect(splitUnits('cat', 'letters')).toEqual(['c', 'a', 't'])
  expect(splitUnits('cat ', 'letters')).toEqual(['c', 'a', 't'])
})

test('[web-item-reorder/R2-S10] The display join follows the mode', () => {
  expect(joinUnits(['I', 'like', 'tea'], 'words')).toBe('I like tea')
  expect(
    joinUnits(['First, wash the rice.', 'Then boil it.'], 'sentences'),
  ).toBe('First, wash the rice.\nThen boil it.')
  expect(joinUnits(['c', 'a', 't'], 'letters')).toBe('cat')
  expect(joinUnits(['ch', 'a', 't'], 'letters')).toBe('ch a t')
  expect(joinUnits(['é', 'a'], 'letters')).toBe('éa')
  expect(joinUnits(['é', 'a'], 'letters')).toBe('éa')
  expect(joinUnits(['Go home', 'now'], 'words')).toBe('Go home now')
  expect(joinUnits(['a', 'b'], 'words')).toBe('a b')
  expect(joinUnits([], 'letters')).toBe('')
})

test('[web-item-reorder/R2-S10] The display join counts user-perceived characters, with and without Intl.Segmenter', () => {
  expect(joinUnits(['é', 'a'], 'letters')).toBe('éa')
  withoutSegmenter()
  expect(joinUnits(['é', 'a'], 'letters')).toBe('é a')
})
