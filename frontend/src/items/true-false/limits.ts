// The limits of a true-false payload as the backend states them (item-true-false R2). They serve
// only the text of a message, the hint, the counter, the disabled states of the Editor and the
// repeat rule of its check: the client compares no count with them to refuse a Save, and no text
// length either, since a limit is checked by the backend alone.
export const MIN_STATEMENTS = 1
export const MAX_STATEMENTS = 25
export const MAX_STATEMENT_LENGTH = 500

// The repeat rule of the check skips a text over the limit: the length is UTF-16 code units, as
// the backend counts it, so an astral character counts as two.
export const isOverLength = (text: string): boolean =>
  text.length > MAX_STATEMENT_LENGTH
