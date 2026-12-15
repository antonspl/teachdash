import { expect, test } from 'vitest'
import { parseGapMarkup, toMarkup, type GapForm, type Segment } from './markup'

const text = (value: string): Segment => ({ type: 'text', text: value })
const gap = (...answers: string[]): Segment => ({ type: 'gap', answers })

const gapFillRows: [string, string, Segment[]][] = [
  [
    'a sentence with two alternatives',
    'I have a [kitty/cat].',
    [text('I have a '), gap('kitty', 'cat'), text('.')],
  ],
  [
    'spaces around an alternative are trimmed',
    '[kitty / cat]',
    [gap('kitty', 'cat')],
  ],
  ['an escaped slash inside a gap', '[a\\/b/c]', [gap('a/b', 'c')]],
  ['escaped brackets outside a gap', '\\[x\\]', [text('[x]')]],
  ['an escaped backslash', '\\\\', [text('\\')]],
  ['a backslash before another character', 'C:\\temp', [text('C:\\temp')]],
  ['a backslash at the end', 'a\\', [text('a\\')]],
  ['Cyrillic alternatives', '[котёнок/кот]', [gap('котёнок', 'кот')]],
  ['ё and е are never merged', '[ёж/еж]', [gap('ёж', 'еж')]],
  ['a newline in the text', 'a\nb', [text('a\nb')]],
  ['a newline inside a gap', '[a\nb]', [gap('a\nb')]],
  ['an escaped slash outside a gap', 'a\\/b', [text('a/b')]],
  ['an escaped star outside a gap', 'a\\*', [text('a*')]],
  ['a gap first', '[a] x', [gap('a'), text(' x')]],
  ['a gap last', 'x [a]', [text('x '), gap('a')]],
  ['a gap alone', '[a]', [gap('a')]],
  ['two gaps in a row', '[a][b]', [gap('a'), gap('b')]],
  ['a space between two gaps', '[a] [b]', [gap('a'), text(' '), gap('b')]],
  ['the empty string', '', []],
  ['an empty gap', '[]', [gap('')]],
  ['an empty alternative', '[a//b]', [gap('a', '', 'b')]],
  ['a repeated alternative', '[a/a]', [gap('a', 'a')]],
  ['emoji', 'a 😀 [😀/b]', [text('a 😀 '), gap('😀', 'b')]],
]

test.each(gapFillRows)(
  '[web-content-items/R9-S1] gap-fill form: %s',
  (_name, markup, expected) => {
    const parsed = parseGapMarkup(markup, 'gap-fill')
    expect(parsed.errors).toEqual([])
    expect(parsed.segments).toEqual(expected)
    expect(
      parseGapMarkup(toMarkup(parsed.segments, 'gap-fill'), 'gap-fill')
        .segments,
    ).toEqual(expected)
  },
)

test('[web-content-items/R9-S1] toMarkup writes the escapes of its table', () => {
  expect(toMarkup([text('a\\b [c] d/e*f')], 'gap-fill')).toBe(
    'a\\\\b \\[c\\] d/e*f',
  )
  expect(toMarkup([gap('a/b', 'c*', 'd]')], 'gap-fill')).toBe(
    '[a\\/b/c\\*/d\\]]',
  )
  expect(toMarkup({ segments: [gap('a')] }, 'gap-fill')).toBe('[a]')
})

test('[web-content-items/R9-S1] dropdown form: the starred option is the correct one, a star can be escaped', () => {
  const parsed = parseGapMarkup('The cat [is*/was/are] here', 'dropdown')
  expect(parsed.errors).toEqual([])
  expect(parsed.segments).toEqual([
    text('The cat '),
    { type: 'gap', options: ['is', 'was', 'are'], correct: 0 },
    text(' here'),
  ])
  expect(toMarkup(parsed.segments, 'dropdown')).toBe(
    'The cat [is*/was/are] here',
  )
  const escaped = parseGapMarkup('[a\\*/b*]', 'dropdown')
  expect(escaped.segments).toEqual([
    { type: 'gap', options: ['a*', 'b'], correct: 1 },
  ])
  expect(toMarkup(escaped.segments, 'dropdown')).toBe('[a\\*/b*]')
  expect(parseGapMarkup('[a/b]', 'dropdown').errors).toEqual([
    { code: 'NO_CORRECT', gap: 1, index: 0 },
  ])
  expect(parseGapMarkup('[a/b*/c*]', 'dropdown').errors).toEqual([
    { code: 'TWO_CORRECT', gap: 1, index: 0 },
  ])
})

test('[web-content-items/R9-S1] word-box form: a slash and a star are plain, toMarkup escapes only backslash and brackets', () => {
  expect(parseGapMarkup('[answer]', 'word-box').segments).toEqual([
    { type: 'gap', answer: 'answer' },
  ])
  const plain = parseGapMarkup('[a/b*]', 'word-box')
  expect(plain.errors).toEqual([])
  expect(plain.segments).toEqual([{ type: 'gap', answer: 'a/b*' }])
  expect(toMarkup(plain.segments, 'word-box')).toBe('[a/b*]')
  expect(toMarkup([{ type: 'gap', answer: 'x[y]\\' }], 'word-box')).toBe(
    '[x\\[y\\]\\\\]',
  )
})

test('[web-content-items/R9-S1] syntax errors carry the code, the gap number and the offset, with best-effort segments', () => {
  expect(parseGapMarkup('a [b', 'gap-fill')).toEqual({
    segments: [text('a [b')],
    errors: [{ code: 'UNCLOSED', gap: 1, index: 2 }],
  })
  const second = parseGapMarkup('[a] [b', 'gap-fill')
  expect(second.errors).toEqual([{ code: 'UNCLOSED', gap: 2, index: 4 }])
  expect(second.segments).toEqual([gap('a'), text(' [b')])
  expect(parseGapMarkup('a ] b', 'gap-fill')).toEqual({
    segments: [text('a ] b')],
    errors: [{ code: 'STRAY', gap: null, index: 2 }],
  })
  expect(parseGapMarkup('[a [b]', 'gap-fill')).toEqual({
    segments: [gap('a [b')],
    errors: [{ code: 'NESTED', gap: 1, index: 3 }],
  })
})

test('[web-content-items/R9-S1] toMarkup and the parser are total', () => {
  for (const input of [null, undefined, 3, 'x', {}, { segments: 'x' }]) {
    expect(toMarkup(input, 'gap-fill')).toBe('')
  }
  expect(
    toMarkup(
      { segments: [null, { type: 'other' }, text('a'), { type: 'gap' }] },
      'gap-fill',
    ),
  ).toBe('a[]')
  for (const form of ['gap-fill', 'dropdown', 'word-box'] as GapForm[]) {
    expect(() =>
      parseGapMarkup(undefined as unknown as string, form),
    ).not.toThrow()
    expect(() => parseGapMarkup('[\\[/]*]\\', form)).not.toThrow()
  }
})

// A small seeded generator (mulberry32), so a failing run can be repeated.
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ALPHABET = [
  ...'abcxyzXYZ',
  ...'абвгдежзийкёе',
  ...'0123456789',
  '😀',
  '🙂',
  '[',
  ']',
  '/',
  '\\',
  '*',
]

test('[web-content-items/R9-S2] parsing what toMarkup wrote gives the same segments, in English, Russian and with emoji', () => {
  const seed = 20260101
  const random = seeded(seed)
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(random() * list.length)]
  const word = (extra: readonly string[], min: number, max: number) => {
    const length = min + Math.floor(random() * (max - min + 1))
    let out = ''
    for (let i = 0; i < length; i += 1) out += pick([...ALPHABET, ...extra])
    return out
  }
  // An answer has no edge space or newline; a newline between two characters is allowed.
  const answer = () => {
    const middle =
      random() < 0.2
        ? `${word([], 1, 3)}\n${word([], 1, 3)}`
        : word([' '], 1, 6)
    return `${pick(ALPHABET)}${middle}${pick(ALPHABET)}`
  }
  let textAfterGap = 0
  for (let run = 0; run < 400; run += 1) {
    const segments: Segment[] = []
    const count = Math.floor(random() * 7)
    for (let i = 0; i < count; i += 1) {
      const last = segments[segments.length - 1]
      if (last?.type !== 'text' && random() < 0.5) {
        segments.push(text(word([' ', '\n'], 1, 12)))
      } else {
        const answers = Array.from(
          { length: 1 + Math.floor(random() * 5) },
          answer,
        )
        segments.push({ type: 'gap', answers })
      }
    }
    // No two texts in a row.
    const clean = segments.filter(
      (segment, index) =>
        !(segment.type === 'text' && segments[index - 1]?.type === 'text'),
    )
    const markup = toMarkup(clean, 'gap-fill')
    const parsed = parseGapMarkup(markup, 'gap-fill')
    expect(
      parsed.errors,
      `seed ${seed}, run ${run}: ${JSON.stringify(markup)}`,
    ).toEqual([])
    expect(
      parsed.segments,
      `seed ${seed}, run ${run}: ${JSON.stringify(markup)}`,
    ).toEqual(clean)
    if (clean.some((s, i) => s.type === 'text' && clean[i - 1]?.type === 'gap'))
      textAfterGap += 1
  }
  // the loop does build a text after a gap (the commonest shape), not only gaps after gaps
  expect(textAfterGap).toBeGreaterThan(50)
})
