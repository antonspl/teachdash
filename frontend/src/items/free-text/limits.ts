// The numbers of item-free-text R2. They serve only the text of a message, the hint and the
// counter's implicit cap: the client compares a typed limit with 1 and 10,000 (a limit is a
// whole number in that range), and never the prompt's length, which the backend alone checks.
export const MIN_LIMIT = 1
export const MAX_LIMIT = 10000
export const MAX_PROMPT = 20000

// ASCII digits only (JS `[0-9]` is ASCII, so an Arabic-Indic or a fullwidth digit fails, as it
// does at the backend).
export const DIGITS = /^[0-9]+$/

// A typed limit as it is read: the outer whitespace off (JS `trim` also removes U+00A0 and
// U+202F). No comma is converted, no sign or dash replaced, nothing is filtered while typing.
export const cleanLimit = (text: string): string => text.trim()

// The value a limit is emitted as, or `undefined` for a blank one (no key): the JSON number
// when the cleaned text is all digits (so `007` is 7), else the cleaned raw string, which the
// Save check refuses. A run of digits too long for an exact number stays a string too.
export function emittedLimit(text: string): number | string | undefined {
  const cleaned = cleanLimit(text)
  if (cleaned === '') return undefined
  if (DIGITS.test(cleaned) && Number.isSafeInteger(Number(cleaned))) {
    return Number(cleaned)
  }
  return cleaned
}
