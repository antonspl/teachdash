import { isBlank } from '../isBlank'
import {
  isOverLength,
  MAX_STATEMENT_LENGTH,
  MAX_STATEMENTS,
  MIN_STATEMENTS,
} from './limits'

// The check and the messages of the true-false Editor (web-item-true-false R3): one mapper for
// the errors of the registered check and for a backend 400, built once, when the errors arrive,
// from the snapshot the Editor took when the Save was pressed (design.md decision 6).

// A statement of the Editor with its local id and its emitted answer (`""` for none); the
// snapshot is the statements as they stood at the Save press, so a message goes to a statement
// by its id, not by its position.
export type Statement = { id: number; text: string; answer: string }
export type Snapshot = readonly Statement[]

export type Message = { key: string; values: Record<string, number> }

// The messages of one set of errors. `text` is under a statement's text area and `answer` under
// its radios (both by the statement id); `list` is under the "Add statement" row.
export type Placed = {
  text: Map<number, Message>
  answer: Map<number, Message>
  list: Message[]
}

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses: a blank text is `REQUIRED`; a text equal (exact, no trim, no case fold, no
// normalisation) to an earlier statement's text is `INVALID_FORMAT` at the later index, where a
// blank text or a text over 500 UTF-16 units is neither flagged nor compared (the client never
// reports a repeat where the backend says `TOO_LONG`, and it gives no length message itself); a
// statement with no answer is `REQUIRED` at `.answer`. All keys come out of one pass, where the
// backend answers in stages. `null` when nothing is found.
export function trueFalseErrors(
  statements: Snapshot,
): Record<string, string[]> | null {
  const found: Record<string, string[]> = {}
  const seen = new Set<string>()
  statements.forEach((statement, at) => {
    const base = `payload.statements[${at}]`
    if (isBlank(statement.text)) {
      found[`${base}.text`] = ['REQUIRED']
    } else if (isOverLength(statement.text)) {
      // its own error is the backend's
    } else if (seen.has(statement.text)) {
      found[`${base}.text`] = ['INVALID_FORMAT']
    } else {
      seen.add(statement.text)
    }
    if (statement.answer === '') found[`${base}.answer`] = ['REQUIRED']
  })
  return Object.keys(found).length > 0 ? found : null
}

// A path of the backend: "payload.statements", "payload.statements[2]", "….[2].text" and
// "….[2].answer". The bare `payload`, `payload.allowNotStated` and any other path are not
// placed.
const PATH = /^payload\.statements(?:\[(\d+)\](?:\.(text|answer))?)?$/

const KEY = 'items.trueFalse.errors.'
const OWN_CODES = ['REQUIRED', 'TOO_LONG', 'INVALID_FORMAT']

// The one code a control shows: the first of REQUIRED, TOO_LONG, INVALID_FORMAT, else the first
// given.
function firstCode(codes: readonly string[]): string | undefined {
  return OWN_CODES.find((code) => codes.includes(code)) ?? codes[0]
}

const generic = (code: string): Message => ({
  key: `fieldErrors.${code}`,
  values: {},
})

function textMessage(code: string): Message {
  if (code === 'REQUIRED') return { key: `${KEY}text.REQUIRED`, values: {} }
  if (code === 'TOO_LONG') {
    return {
      key: `${KEY}text.TOO_LONG`,
      values: { max: MAX_STATEMENT_LENGTH },
    }
  }
  if (code === 'INVALID_FORMAT') {
    return { key: `${KEY}text.INVALID_FORMAT`, values: {} }
  }
  return generic(code)
}

function answerMessage(code: string): Message {
  return code === 'REQUIRED' || code === 'INVALID_FORMAT'
    ? { key: `${KEY}answer.${code}`, values: {} }
    : generic(code)
}

function listMessage(code: string): Message {
  if (code === 'REQUIRED' || code === 'TOO_SHORT') {
    return {
      key: `${KEY}statementsTooFew`,
      values: { min: MIN_STATEMENTS },
    }
  }
  if (code === 'TOO_LONG') {
    return {
      key: `${KEY}statementsTooMany`,
      values: { max: MAX_STATEMENTS },
    }
  }
  return generic(code)
}

function addOnce(list: Message[], message: Message) {
  if (!list.some((other) => other.key === message.key)) list.push(message)
}

// The messages for `errors` (backend paths to codes) against `snapshot`. It reads nothing else
// (R3-S13). A key it cannot place (a statement the snapshot does not have, an unknown field,
// the bare `payload`, `payload.allowNotStated`) gives no message, so the footer banner says it.
// One message for each control: the control's own path first (the first code of the path); a
// statement-level path (`payload.statements[i]`) gives the generic text under the text area when
// the text has none of its own.
export function trueFalseMessages(
  errors: Readonly<Record<string, readonly string[]>>,
  snapshot: Snapshot,
): Placed {
  const placed: Placed = { text: new Map(), answer: new Map(), list: [] }
  const statementLevel = new Map<number, Message>()
  for (const [path, codes] of Object.entries(errors)) {
    const match = PATH.exec(path)
    if (!match) continue
    const [, at, field] = match
    if (at === undefined) {
      for (const code of codes) addOnce(placed.list, listMessage(code))
      continue
    }
    const statement = snapshot[Number(at)]
    const code = firstCode(codes)
    if (statement === undefined || code === undefined) continue
    if (field === 'text') placed.text.set(statement.id, textMessage(code))
    else if (field === 'answer')
      placed.answer.set(statement.id, answerMessage(code))
    else statementLevel.set(statement.id, generic(code))
  }
  for (const [id, message] of statementLevel) {
    if (!placed.text.has(id)) placed.text.set(id, message)
  }
  return placed
}
