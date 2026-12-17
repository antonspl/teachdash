import { isBlank } from '../isBlank'
import { cleanLimit, DIGITS, MAX_LIMIT, MAX_PROMPT, MIN_LIMIT } from './limits'

// The check and the messages of the Written answer Editor (web-item-free-text R2): one mapper
// for the errors of the registered check and for a backend 400, built once, when the errors
// arrive, from the snapshot the Editor took when the Save was pressed (design.md decision 6).

// What Save would send, as the three field texts: the prompt as typed and each limit with its
// outer whitespace off (a blank one is the empty text).
export type Snapshot = {
  prompt: string
  minLength: string
  maxLength: string
}

export type Message = { key: string; values: Record<string, number> }

// The message of each field; a field with none has no entry.
export type Placed = {
  prompt?: Message
  minLength?: Message
  maxLength?: Message
}

const PROMPT = 'payload.prompt'
const MIN = 'payload.minLength'
const MAX = 'payload.maxLength'

// The value of a limit text when it is all digits and from 1 to 10,000, else undefined.
function validLimit(text: string): number | undefined {
  if (!DIGITS.test(text)) return undefined
  const value = Number(text)
  return value >= MIN_LIMIT && value <= MAX_LIMIT ? value : undefined
}

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses: a blank prompt (the shared `isBlank`, never `trim()`) is `REQUIRED`; a limit
// that is not blank is `INVALID_FORMAT` when it is all ASCII digits outside 1 to 10,000 and
// `INVALID_TYPE` when it is not all digits (the codes are the client's own, only the path and
// the message are the contract); and, only when both limits are valid, a minimum above the
// maximum is `INVALID_FORMAT` at `payload.maxLength`. All keys come out of one pass, where the
// backend answers in stages. `null` when nothing is found. The prompt length is the backend's.
export function freeTextErrors(
  snapshot: Snapshot,
): Record<string, string[]> | null {
  const found: Record<string, string[]> = {}
  if (isBlank(snapshot.prompt)) found[PROMPT] = ['REQUIRED']
  const values: Record<string, number | undefined> = {}
  for (const [path, text] of [
    [MIN, snapshot.minLength],
    [MAX, snapshot.maxLength],
  ] as const) {
    // The snapshot is already trimmed, so this mirrors `emittedLimit`: the same texts are blank.
    if (text === '') continue
    if (!DIGITS.test(text)) found[path] = ['INVALID_TYPE']
    else {
      values[path] = validLimit(text)
      if (values[path] === undefined) found[path] = ['INVALID_FORMAT']
    }
  }
  const min = values[MIN]
  const max = values[MAX]
  if (min !== undefined && max !== undefined && min > max) {
    found[MAX] = ['INVALID_FORMAT']
  }
  return Object.keys(found).length > 0 ? found : null
}

const KEY = 'items.freeText.errors.'
const range = { min: MIN_LIMIT, max: MAX_LIMIT }

const generic = (code: string): Message => ({
  key: `fieldErrors.${code}`,
  values: {},
})

function promptMessage(code: string): Message {
  if (code === 'REQUIRED') return { key: `${KEY}prompt.REQUIRED`, values: {} }
  if (code === 'TOO_LONG') {
    return { key: `${KEY}prompt.TOO_LONG`, values: { max: MAX_PROMPT } }
  }
  return generic(code)
}

// The messages for `errors` (backend paths to codes) against `snapshot`. It reads nothing else
// (R2-S6): the order message at the maximum is chosen when the snapshot has both limits valid
// and the minimum above the maximum, never from the live values. One message for each of the
// three paths, from the first code of the path. A path it does not know (the bare `payload`,
// `payload.extra`) gives no message, so the footer banner says it (R2-S5).
export function freeTextMessages(
  errors: Readonly<Record<string, readonly string[]>>,
  snapshot: Snapshot,
): Placed {
  const placed: Placed = {}
  const min = validLimit(cleanLimit(snapshot.minLength))
  const max = validLimit(cleanLimit(snapshot.maxLength))
  // the minimum when the pair is valid and reversed, else undefined
  const reversed =
    min !== undefined && max !== undefined && min > max ? min : undefined
  for (const [path, codes] of Object.entries(errors)) {
    const code = codes[0]
    if (code === undefined) continue
    if (path === PROMPT) placed.prompt = promptMessage(code)
    else if (path === MIN || path === MAX) {
      const field = path === MIN ? 'minLength' : 'maxLength'
      if (code === 'INVALID_FORMAT' || code === 'INVALID_TYPE') {
        placed[field] =
          path === MAX && code === 'INVALID_FORMAT' && reversed !== undefined
            ? { key: `${KEY}maxLength.BELOW_MIN`, values: { min: reversed } }
            : { key: `${KEY}limit.INVALID_FORMAT`, values: range }
      } else placed[field] = generic(code)
    }
  }
  return placed
}
