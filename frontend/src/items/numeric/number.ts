// The number helpers of the numeric Editor (design.md decision 5). Digits are ASCII only: JS
// `\d` matches `[0-9]` alone, so a fullwidth or an Arabic-Indic digit fails here as at the
// backend.

// The answer: an optional minus, 1 to 15 integer digits, then a point and 1 to 10 fraction
// digits. "-0" passes.
export const ANSWER_PATTERN = /^-?\d{1,15}(\.\d{1,10})?$/

// The tolerance: the same without the minus, so "-0" fails.
export const TOLERANCE_PATTERN = /^\d{1,15}(\.\d{1,10})?$/

// Every comma becomes a point; the length stays, so a caret index stays. No minus sign or dash
// is replaced (U+2212 and the dashes stay as typed, and so are refused at Save).
export function toDot(value: string): string {
  return value.replaceAll(',', '.')
}

// The value as it is sent and shown after blur: trimmed at both ends. JS `trim` removes U+00A0
// and U+202F too, which the backend would refuse inside the number.
export function cleanNumber(value: string): string {
  return value.trim()
}
