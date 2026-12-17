import { isBlank } from '../isBlank'
import {
  MAX_QUESTION_LENGTH,
  MAX_QUESTIONS,
  MAX_UNIT_LENGTH,
  MIN_QUESTIONS,
} from './limits'
import { ANSWER_PATTERN, TOLERANCE_PATTERN } from './number'

// The check and the messages of the numeric Editor (web-item-numeric R2): one mapper for the
// errors of the registered check and for a backend 400, built once, when the errors arrive,
// from the snapshot the Editor took when the Save was pressed (design.md decision 7).

// A question of the snapshot: its local id and the values Save would send (the numbers
// trimmed, `unit` only when it is not blank). A message goes to a question by its id, not by
// its position.
export type Question = {
  id: number
  text: string
  answer: string
  tolerance: string
  unit?: string
}
export type Snapshot = readonly Question[]

export type Message = { key: string; values: Record<string, string> }

// The messages of one set of errors, each by the id of the question: under its text area, its
// answer, tolerance and unit inputs; `list` stands under the "Add question" row.
export type Placed = {
  text: Map<number, Message>
  answer: Map<number, Message>
  tolerance: Map<number, Message>
  unit: Map<number, Message>
  list: Message[]
}

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses. No question: `payload.questions` alone and nothing else. Otherwise, for each
// question: a blank text is `REQUIRED`; a blank answer or tolerance is `REQUIRED` and one that
// does not match its pattern is `INVALID_FORMAT` ("-0" passes on the answer and fails on the
// tolerance); a unit is never an error. All keys come out of one pass, where the backend
// answers in stages. `null` when nothing is found. The text length, the unit length and the
// question count are the backend's alone.
export function numericErrors(
  questions: Snapshot,
): Record<string, string[]> | null {
  if (questions.length < MIN_QUESTIONS) {
    return { 'payload.questions': ['REQUIRED'] }
  }
  const found: Record<string, string[]> = {}
  questions.forEach((question, at) => {
    const base = `payload.questions[${at}]`
    if (isBlank(question.text)) found[`${base}.text`] = ['REQUIRED']
    for (const [field, pattern] of [
      ['answer', ANSWER_PATTERN],
      ['tolerance', TOLERANCE_PATTERN],
    ] as const) {
      const value = question[field]
      if (isBlank(value)) found[`${base}.${field}`] = ['REQUIRED']
      else if (!pattern.test(value))
        found[`${base}.${field}`] = ['INVALID_FORMAT']
    }
  })
  return Object.keys(found).length > 0 ? found : null
}

// A path of the backend: "payload.questions", "payload.questions[2]" and
// "payload.questions[2].text", ".answer", ".tolerance" or ".unit".
const PATH =
  /^payload\.questions(?:\[(\d+)\](?:\.(text|answer|tolerance|unit))?)?$/

const KEY = 'items.numeric.errors.'
const OWN_CODES = ['REQUIRED', 'TOO_LONG', 'INVALID_FORMAT']

// The one code an input shows: the first of REQUIRED, TOO_LONG, INVALID_FORMAT, else the first
// given.
function firstCode(codes: readonly string[]): string | undefined {
  return OWN_CODES.find((code) => codes.includes(code)) ?? codes[0]
}

const generic = (code: string): Message => ({
  key: `fieldErrors.${code}`,
  values: {},
})

// The codes each input has a text of its own for; any other code shows the generic text.
// `TOO_LONG` at a number is not one of them: the backend answers `INVALID_FORMAT` there.
const OWN: Record<
  'text' | 'answer' | 'tolerance' | 'unit',
  { codes: readonly string[]; values: Record<string, string> }
> = {
  text: {
    codes: ['REQUIRED', 'TOO_LONG'],
    values: { max: String(MAX_QUESTION_LENGTH) },
  },
  answer: { codes: ['REQUIRED', 'INVALID_FORMAT'], values: {} },
  tolerance: { codes: ['REQUIRED', 'INVALID_FORMAT'], values: {} },
  unit: {
    codes: ['REQUIRED', 'TOO_LONG'],
    values: { max: String(MAX_UNIT_LENGTH) },
  },
}

function fieldMessage(
  field: 'text' | 'answer' | 'tolerance' | 'unit',
  code: string,
): Message {
  const own = OWN[field]
  return own.codes.includes(code)
    ? { key: `${KEY}${field}.${code}`, values: own.values }
    : generic(code)
}

function questionsMessage(code: string): Message {
  if (code === 'REQUIRED' || code === 'TOO_SHORT') {
    return {
      key: `${KEY}questionsTooFew`,
      values: { min: String(MIN_QUESTIONS) },
    }
  }
  if (code === 'TOO_LONG') {
    return {
      key: `${KEY}questionsTooMany`,
      values: { max: String(MAX_QUESTIONS) },
    }
  }
  return generic(code)
}

function addOnce(list: Message[], message: Message) {
  if (!list.some((other) => other.key === message.key)) list.push(message)
}

// The messages for `errors` (backend paths to codes) against `snapshot`. It reads nothing else
// (R2-S7). A key it cannot place (a question the snapshot does not have, an unknown field, the
// bare `payload`) gives no message, so the footer banner says it (R2-S10). One message for
// each input: the input's own path; `payload.questions[i]` gives the generic text under the
// text area when it has none of its own.
export function numericMessages(
  errors: Readonly<Record<string, readonly string[]>>,
  snapshot: Snapshot,
): Placed {
  const placed: Placed = {
    text: new Map(),
    answer: new Map(),
    tolerance: new Map(),
    unit: new Map(),
    list: [],
  }
  const questionLevel = new Map<number, Message>()
  for (const [path, codes] of Object.entries(errors)) {
    const match = PATH.exec(path)
    if (!match) continue
    const [, questionAt, field] = match
    if (questionAt === undefined) {
      for (const code of codes) addOnce(placed.list, questionsMessage(code))
      continue
    }
    const question = snapshot[Number(questionAt)]
    const code = firstCode(codes)
    if (question === undefined || code === undefined) continue
    if (field === undefined) {
      questionLevel.set(question.id, generic(code))
    } else {
      const name = field as 'text' | 'answer' | 'tolerance' | 'unit'
      placed[name].set(question.id, fieldMessage(name, code))
    }
  }
  for (const [id, message] of questionLevel) {
    if (!placed.text.has(id)) placed.text.set(id, message)
  }
  return placed
}
