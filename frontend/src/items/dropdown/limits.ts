// The limits of a dropdown payload as the backend states them (item-dropdown R2). They serve
// only the text of a message, the limits line and the option-count check of the Editor: the
// client compares no text, option or gap count with them, since a limit is checked by the
// backend alone (web-item-dropdown R2-S6).
export const MAX_GAPS = 25
export const MAX_TEXT_LENGTH = 500
export const MAX_OPTION_LENGTH = 100
export const MIN_OPTIONS = 2
export const MAX_OPTIONS = 5
