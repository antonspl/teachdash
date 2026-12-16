import { MAX_PAIRS, MAX_TEXT_LENGTH, MIN_PAIRS } from './limits'

// The check and the messages of the matching Editor (web-item-matching R2): one mapper for the
// errors of the registered check and for a backend 400, built once, when the errors arrive,
// from the snapshot the Editor took when the Save was pressed (design.md decision 5).

// A row of the Editor with its local id; the snapshot is the rows as they stood at the Save
// press, so a message goes to a row by its id, not by its position.
export type Row = { id: number; left: string; right: string }
export type Snapshot = readonly Row[]

export type Message = { key: string; values: Record<string, string> }

// The messages of one set of errors: under the left and the right input of a row (by its id)
// and under the Add row for the list.
export type Placed = {
  left: Map<number, Message>
  right: Map<number, Message>
  list: Message[]
}

// `Character.isWhitespace` of Java, which `String.isBlank` uses (item-matching R2): U+0009 to
// U+000D, U+001C to U+0020, U+1680, U+2000 to U+2006, U+2008 to U+200A, U+2028, U+2029, U+205F
// and U+3000. U+00A0, U+2007, U+202F and U+FEFF are not whitespace there, and JavaScript
// `trim()` differs at both ends of this set, so it is not used.
function isWhitespace(code: number): boolean {
  return (
    (code >= 0x09 && code <= 0x0d) ||
    (code >= 0x1c && code <= 0x20) ||
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x2006) ||
    (code >= 0x2008 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x205f ||
    code === 0x3000
  )
}

// `String.isBlank`: every character is whitespace (the empty text is blank).
export function isBlank(text: string): boolean {
  for (let at = 0; at < text.length; at += 1) {
    if (!isWhitespace(text.charCodeAt(at))) return false
  }
  return true
}

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses (D3). Fewer than 2 pairs: `payload.pairs` alone, and no pair rule (as the
// backend does). Otherwise, for each side of each pair: a blank text is `REQUIRED`, a text
// equal (exact, no trim, no case fold) to an earlier text of the same side is `INVALID_FORMAT`
// at the later index. A text with its own error is neither compared nor kept for later; one
// over 100 UTF-16 code units counts as one for this rule only (D17), so the client never
// reports a repeat where the backend says `TOO_LONG`, and it gives no length message itself.
export function matchingErrors(
  rows: Snapshot,
): Record<string, string[]> | null {
  if (rows.length < MIN_PAIRS) {
    return { 'payload.pairs': [rows.length === 0 ? 'REQUIRED' : 'TOO_SHORT'] }
  }
  const found: Record<string, string[]> = {}
  const seen = { left: new Set<string>(), right: new Set<string>() }
  rows.forEach((row, index) => {
    for (const side of ['left', 'right'] as const) {
      const text = row[side]
      const path = `payload.pairs[${index}].${side}`
      if (isBlank(text)) {
        found[path] = ['REQUIRED']
      } else if (text.length > MAX_TEXT_LENGTH) {
        // its own error is the backend's
      } else if (seen[side].has(text)) {
        found[path] = ['INVALID_FORMAT']
      } else {
        seen[side].add(text)
      }
    }
  })
  return Object.keys(found).length > 0 ? found : null
}

// A path of the backend: "payload.pairs", "payload.pairs[3]", "payload.pairs[3].left".
const PATH = /^payload\.pairs(?:\[(\d+)\](?:\.(left|right))?)?$/

const KEY = 'items.matching.errors.'
const SIDE_CODES = ['REQUIRED', 'TOO_LONG', 'INVALID_FORMAT']

// The one code an input shows: the first of REQUIRED, TOO_LONG, INVALID_FORMAT, else the first
// given.
function firstCode(codes: readonly string[]): string | undefined {
  return SIDE_CODES.find((code) => codes.includes(code)) ?? codes[0]
}

function sideMessage(side: 'left' | 'right', code: string): Message {
  return SIDE_CODES.includes(code)
    ? {
        key: `${KEY}${side}.${code}`,
        values: { max: String(MAX_TEXT_LENGTH) },
      }
    : { key: `fieldErrors.${code}`, values: {} }
}

function listMessage(code: string): Message {
  if (code === 'REQUIRED' || code === 'TOO_SHORT') {
    return { key: `${KEY}tooFew`, values: { min: String(MIN_PAIRS) } }
  }
  if (code === 'TOO_LONG') {
    return { key: `${KEY}tooMany`, values: { max: String(MAX_PAIRS) } }
  }
  return { key: `fieldErrors.${code}`, values: {} }
}

// The messages for `errors` (backend paths to codes) against `snapshot`. It reads nothing else
// (R2-S7). A key it cannot place (a pair the snapshot does not have, an unknown field, the bare
// `payload`) gives no message, so the footer banner says it (R2-S9). One message for each
// input: the side path first; a pair-level path (`payload.pairs[i]`, a null pair or a wrong
// type) gives the generic text under the left input when that input has none of its own.
export function matchingMessages(
  errors: Readonly<Record<string, readonly string[]>>,
  snapshot: Snapshot,
): Placed {
  const placed: Placed = { left: new Map(), right: new Map(), list: [] }
  const pairLevel = new Map<number, Message>()
  for (const [path, codes] of Object.entries(errors)) {
    const match = PATH.exec(path)
    if (!match) continue
    if (match[1] === undefined) {
      for (const code of codes) {
        const message = listMessage(code)
        if (!placed.list.some((other) => other.key === message.key)) {
          placed.list.push(message)
        }
      }
      continue
    }
    const row = snapshot[Number(match[1])]
    const code = firstCode(codes)
    if (row === undefined || code === undefined) continue
    if (match[2] === undefined) {
      pairLevel.set(row.id, { key: `fieldErrors.${code}`, values: {} })
    } else {
      placed[match[2] as 'left' | 'right'].set(
        row.id,
        sideMessage(match[2] as 'left' | 'right', code),
      )
    }
  }
  for (const [id, message] of pairLevel) {
    if (!placed.left.has(id)) placed.left.set(id, message)
  }
  return placed
}
