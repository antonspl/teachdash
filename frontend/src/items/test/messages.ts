import { isBlank } from '../isBlank'
import {
  MAX_OPTION_LENGTH,
  MAX_OPTIONS,
  MAX_QUESTION_LENGTH,
  MAX_QUESTIONS,
  MIN_OPTIONS,
  MIN_QUESTIONS,
} from './limits'

// The check and the messages of the test Editor (web-item-test R2): one mapper for the errors
// of the registered check and for a backend 400, built once, when the errors arrive, from the
// snapshot the Editor took when the Save was pressed (design.md decision 7).

// A question and an option of the Editor with their local ids; the snapshot is the questions as
// they stood at the Save press, so a message goes to a question or an option by its id, not by
// its position.
export type Option = { id: number; text: string; correct: boolean }
export type Question = {
  id: number
  text: string
  multiple: boolean
  options: Option[]
}
export type Snapshot = readonly Question[]

export type Message = { key: string; values: Record<string, string> }

// The messages of one set of errors. `text` is under a question's text area (by the question
// id), `option` under an option's input (by the option id), `options` under a question's
// options Add row and `list` under the "Add question" row.
export type Placed = {
  text: Map<number, Message>
  option: Map<number, Message>
  options: Map<number, Message[]>
  list: Message[]
}

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses (D4). No question: `payload.questions` alone and nothing else. Otherwise, for
// each question: a blank text is `REQUIRED`; no option is `REQUIRED` and one `TOO_SHORT` at
// `.options`; for each option a blank text is `REQUIRED` and a text equal (exact, no trim, no
// case fold, no normalisation) to an earlier text of the same question that has no error of
// its own is `INVALID_FORMAT` at the later index (a text over 100 UTF-16 code units counts as
// one with an own error for this rule only, so the client never reports a repeat where the
// backend says `TOO_LONG`, and it gives no length message itself); and several correct options
// with `multiple` not true are `INVALID_FORMAT` at `.options`, whatever the repeats say. All
// keys come out of one pass, where the backend answers in two stages. `null` when nothing is
// found.
export function testErrors(
  questions: Snapshot,
): Record<string, string[]> | null {
  if (questions.length < MIN_QUESTIONS) {
    return { 'payload.questions': ['REQUIRED'] }
  }
  const found: Record<string, string[]> = {}
  questions.forEach((question, at) => {
    const base = `payload.questions[${at}]`
    if (isBlank(question.text)) found[`${base}.text`] = ['REQUIRED']
    if (question.options.length === 0) {
      found[`${base}.options`] = ['REQUIRED']
    } else if (question.options.length < MIN_OPTIONS) {
      found[`${base}.options`] = ['TOO_SHORT']
    }
    const seen = new Set<string>()
    question.options.forEach((option, index) => {
      const path = `${base}.options[${index}].text`
      if (isBlank(option.text)) {
        found[path] = ['REQUIRED']
      } else if (option.text.length > MAX_OPTION_LENGTH) {
        // its own error is the backend's
      } else if (seen.has(option.text)) {
        found[path] = ['INVALID_FORMAT']
      } else {
        seen.add(option.text)
      }
    })
    if (
      question.multiple !== true &&
      question.options.filter((option) => option.correct).length > 1
    ) {
      found[`${base}.options`] = ['INVALID_FORMAT']
    }
  })
  return Object.keys(found).length > 0 ? found : null
}

// A path of the backend: "payload.questions", "payload.questions[2]", "….[2].text",
// "….[2].multiple", "….[2].options", "….[2].options[1]", "….[2].options[1].text" and
// "….[2].options[1].correct".
const PATH =
  /^payload\.questions(?:\[(\d+)\](?:\.(text|multiple|options)(?:\[(\d+)\](?:\.(text|correct))?)?)?)?$/

const KEY = 'items.test.errors.'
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

function textMessage(code: string): Message {
  return code === 'REQUIRED' || code === 'TOO_LONG'
    ? {
        key: `${KEY}text.${code}`,
        values: { max: String(MAX_QUESTION_LENGTH) },
      }
    : generic(code)
}

function optionMessage(code: string): Message {
  return OWN_CODES.includes(code)
    ? {
        key: `${KEY}option.${code}`,
        values: { max: String(MAX_OPTION_LENGTH) },
      }
    : generic(code)
}

function optionsMessage(code: string): Message {
  if (code === 'REQUIRED' || code === 'TOO_SHORT') {
    return {
      key: `${KEY}optionsTooFew`,
      values: { min: String(MIN_OPTIONS) },
    }
  }
  if (code === 'TOO_LONG') {
    return {
      key: `${KEY}optionsTooMany`,
      values: { max: String(MAX_OPTIONS) },
    }
  }
  if (code === 'INVALID_FORMAT')
    return { key: `${KEY}severalCorrect`, values: {} }
  return generic(code)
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
// (R2-S8). A key it cannot place (a question or option the snapshot does not have, an unknown
// field, the bare `payload`) gives no message, so the footer banner says it (R2-S11). One
// message for each input: the input's own path first; a question-level path
// (`payload.questions[i]`, `.multiple`) gives the generic text under the text area when it has
// none of its own, and an option-level path (`options[j]`, `.correct`) under that option's
// input likewise.
export function testMessages(
  errors: Readonly<Record<string, readonly string[]>>,
  snapshot: Snapshot,
): Placed {
  const placed: Placed = {
    text: new Map(),
    option: new Map(),
    options: new Map(),
    list: [],
  }
  const questionLevel = new Map<number, Message>()
  const optionLevel = new Map<number, Message>()
  for (const [path, codes] of Object.entries(errors)) {
    const match = PATH.exec(path)
    if (!match) continue
    const [, questionAt, field, optionAt, optionField] = match
    if (questionAt === undefined) {
      for (const code of codes) addOnce(placed.list, questionsMessage(code))
      continue
    }
    const question = snapshot[Number(questionAt)]
    const code = firstCode(codes)
    if (question === undefined || code === undefined) continue
    if (field === undefined || field === 'multiple') {
      questionLevel.set(question.id, generic(code))
    } else if (field === 'text') {
      placed.text.set(question.id, textMessage(code))
    } else if (optionAt === undefined) {
      const list = placed.options.get(question.id) ?? []
      for (const each of codes) addOnce(list, optionsMessage(each))
      placed.options.set(question.id, list)
    } else {
      const option = question.options[Number(optionAt)]
      if (option === undefined) continue
      if (optionField === 'text') {
        placed.option.set(option.id, optionMessage(code))
      } else {
        optionLevel.set(option.id, generic(code))
      }
    }
  }
  for (const [id, message] of questionLevel) {
    if (!placed.text.has(id)) placed.text.set(id, message)
  }
  for (const [id, message] of optionLevel) {
    if (!placed.option.has(id)) placed.option.set(id, message)
  }
  return placed
}
