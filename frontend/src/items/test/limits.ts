// The limits of a test payload as the backend states them (item-test R2). They serve only the
// text of a message, the hint, the counters, the disabled states of the Editor and the repeat
// rule of its check: the client compares no count with them to refuse a Save, and no text
// length either, since a limit is checked by the backend alone.
export const MAX_QUESTIONS = 25
export const MIN_QUESTIONS = 1
export const MAX_OPTIONS = 10
export const MIN_OPTIONS = 2
export const MAX_QUESTION_LENGTH = 500
export const MAX_OPTION_LENGTH = 100
