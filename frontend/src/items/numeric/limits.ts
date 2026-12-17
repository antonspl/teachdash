// The limits of a numeric payload as the backend states them (item-numeric R2). They serve only
// the text of a message, the hint, the counter and the disabled states of the Editor: the client
// compares no count or length with them to refuse a Save, and the digit limits are enforced by
// the number patterns of `number.ts` alone, as the backend does.
export const MAX_QUESTIONS = 25
export const MIN_QUESTIONS = 1
export const MAX_INTEGER_DIGITS = 15
export const MAX_FRACTION_DIGITS = 10
export const MAX_QUESTION_LENGTH = 500
export const MAX_UNIT_LENGTH = 20
