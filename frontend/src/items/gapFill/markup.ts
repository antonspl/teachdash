// The gap markup of the gap-fill, dropdown and word-box item types (web-content-items R9,
// design.md decision 1): one tokenizer for the three forms, so the editors of #120, #464 and
// #472 read and write the same text.
//
// The text between gaps is plain text; a gap is `[` ... `]`. One escape table everywhere:
// `\\ \[ \] \/ \*` (a backslash before any other character, or at the end, is a literal
// backslash). Inside a gap of the gap-fill and dropdown forms `/` separates the alternatives,
// and in the dropdown form a trailing `*` marks the correct one; the word-box form has one
// answer, whose `/` and `*` are plain characters.

export type GapForm = 'gap-fill' | 'dropdown' | 'word-box'

export type TextSegment = { type: 'text'; text: string }
export type GapFillGap = { type: 'gap'; answers: string[] }
export type DropdownGap = {
  type: 'gap'
  options: string[]
  correct: number
}
export type WordBoxGap = { type: 'gap'; answer: string }
export type GapSegment = GapFillGap | DropdownGap | WordBoxGap
export type Segment = TextSegment | GapSegment

// `UNCLOSED`: a `[` with no `]` after it (index of the `[`); `STRAY`: a `]` with no `[` before
// it (gap `null`); `NESTED`: a second `[` inside a gap (index of that `[`); `NO_CORRECT` and
// `TWO_CORRECT`: a dropdown gap with no or with several starred options (index of its `[`).
export type MarkupErrorCode =
  'UNCLOSED' | 'STRAY' | 'NESTED' | 'NO_CORRECT' | 'TWO_CORRECT'

// `gap` is the 1-based order of the gap among the gaps of the output, `null` for a `]` outside
// any gap; `index` the character offset in the text.
export type MarkupError = {
  code: MarkupErrorCode
  gap: number | null
  index: number
}

export type ParseResult = { segments: Segment[]; errors: MarkupError[] }

const ESCAPABLE = new Set(['\\', '[', ']', '/', '*'])

// A character of a gap's content and whether a backslash escaped it (an escaped `/` or `*`
// is never a separator or a star).
type Char = { value: string; escaped: boolean }

function trimChars(chars: Char[]): Char[] {
  let start = 0
  let end = chars.length
  while (start < end && chars[start].value.trim() === '') start += 1
  while (end > start && chars[end - 1].value.trim() === '') end -= 1
  return chars.slice(start, end)
}

function joined(chars: Char[]): string {
  return chars.map((char) => char.value).join('')
}

// Reads one escape or one character at `at`: the character, whether it was escaped, and the
// offset after it.
function readChar(
  text: string,
  at: number,
): { value: string; escaped: boolean; next: number } {
  const first = String.fromCodePoint(text.codePointAt(at) as number)
  if (first === '\\') {
    const after = text[at + 1]
    if (after !== undefined && ESCAPABLE.has(after)) {
      return { value: after, escaped: true, next: at + 2 }
    }
    return { value: '\\', escaped: false, next: at + 1 }
  }
  return { value: first, escaped: false, next: at + first.length }
}

// The text between and around gaps is kept as typed; the parser never emits an empty text
// segment and never two texts in a row.
function pushText(segments: Segment[], text: string) {
  if (text === '') return
  const last = segments[segments.length - 1]
  if (last?.type === 'text') last.text += text
  else segments.push({ type: 'text', text })
}

// Total: never throws, whatever the text; a faulty text gives best-effort segments and errors.
export function parseGapMarkup(text: string, form: GapForm): ParseResult {
  const source = typeof text === 'string' ? text : ''
  const segments: Segment[] = []
  const errors: MarkupError[] = []
  let plain = ''
  let at = 0
  while (at < source.length) {
    const char = source[at]
    if (char === ']') {
      errors.push({ code: 'STRAY', gap: null, index: at })
      plain += ']'
      at += 1
      continue
    }
    if (char !== '[') {
      const read = readChar(source, at)
      plain += read.value
      at = read.next
      continue
    }
    // A gap opens at `at`.
    const open = at
    const gapNumber = segments.filter((s) => s.type === 'gap').length + 1
    const alternatives: Char[][] = [[]]
    const errorsBefore = errors.length
    let cursor = open + 1
    let closed = false
    while (cursor < source.length) {
      const next = source[cursor]
      if (next === ']') {
        closed = true
        cursor += 1
        break
      }
      if (next === '[') {
        errors.push({ code: 'NESTED', gap: gapNumber, index: cursor })
        alternatives[alternatives.length - 1].push({
          value: '[',
          escaped: false,
        })
        cursor += 1
        continue
      }
      if (next === '/' && form !== 'word-box') {
        alternatives.push([])
        cursor += 1
        continue
      }
      const read = readChar(source, cursor)
      alternatives[alternatives.length - 1].push({
        value: read.value,
        escaped: read.escaped,
      })
      cursor = read.next
    }
    if (!closed) {
      // The `[` and the rest stay text, so a second `[` in them is no nesting.
      errors.length = errorsBefore
      errors.push({ code: 'UNCLOSED', gap: gapNumber, index: open })
      plain += source.slice(open)
      at = source.length
      break
    }
    pushText(segments, plain)
    plain = ''
    segments.push(gapOf(alternatives, form, gapNumber, open, errors))
    at = cursor
  }
  pushText(segments, plain)
  return { segments, errors }
}

function gapOf(
  alternatives: Char[][],
  form: GapForm,
  gapNumber: number,
  open: number,
  errors: MarkupError[],
): GapSegment {
  if (form === 'word-box') {
    return { type: 'gap', answer: joined(trimChars(alternatives[0])) }
  }
  if (form === 'gap-fill') {
    return {
      type: 'gap',
      answers: alternatives.map((chars) => joined(trimChars(chars))),
    }
  }
  const options: string[] = []
  const starred: number[] = []
  alternatives.forEach((chars, index) => {
    let trimmed = trimChars(chars)
    const last = trimmed[trimmed.length - 1]
    if (last && last.value === '*' && !last.escaped) {
      starred.push(index)
      trimmed = trimChars(trimmed.slice(0, -1))
    }
    options.push(joined(trimmed))
  })
  if (starred.length === 0) {
    errors.push({ code: 'NO_CORRECT', gap: gapNumber, index: open })
  } else if (starred.length > 1) {
    errors.push({ code: 'TWO_CORRECT', gap: gapNumber, index: open })
  }
  return { type: 'gap', options, correct: starred[0] ?? 0 }
}

function escapeText(text: string): string {
  return text.replace(/[\\[\]]/g, (c) => `\\${c}`)
}

// Inside a gap of the gap-fill and dropdown forms `/` and `*` are written escaped too.
function escapeAlternative(text: string): string {
  return text.replace(/[\\[\]/*]/g, (c) => `\\${c}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function stringsOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((entry) => (typeof entry === 'string' ? entry : ''))
    : []
}

// Writes segments as markup, so that `parseGapMarkup(toMarkup(x))` gives `x` back. Takes the
// segments array or a payload `{segments}`; anything else gives the empty string, and a `null`
// or unknown-type segment in the array is skipped. Total: never throws.
export function toMarkup(input: unknown, form: GapForm): string {
  const list = Array.isArray(input)
    ? input
    : isRecord(input) && Array.isArray(input.segments)
      ? input.segments
      : []
  let out = ''
  for (const segment of list as unknown[]) {
    if (!isRecord(segment)) continue
    if (segment.type === 'text') {
      out += typeof segment.text === 'string' ? escapeText(segment.text) : ''
    } else if (segment.type === 'gap') {
      out += `[${gapMarkup(segment, form)}]`
    }
  }
  return out
}

function gapMarkup(segment: Record<string, unknown>, form: GapForm): string {
  if (form === 'word-box') {
    return escapeText(typeof segment.answer === 'string' ? segment.answer : '')
  }
  if (form === 'gap-fill') {
    const answers = stringsOf(segment.answers)
    return (answers.length === 0 ? [''] : answers)
      .map(escapeAlternative)
      .join('/')
  }
  const options = stringsOf(segment.options)
  return options
    .map(
      (option, index) =>
        escapeAlternative(option) + (index === segment.correct ? '*' : ''),
    )
    .join('/')
}
