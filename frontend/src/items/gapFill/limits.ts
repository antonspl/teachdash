// The limits of a gap-fill payload as the backend states them (item-gap-fill R2). They serve
// only the text of an error message ("Use at most 25 gaps."): the client compares nothing with
// them, since a limit is checked by the backend alone (web-content-items R10-S8).
export const MAX_GAPS = 25
export const MAX_TEXT_LENGTH = 500
export const MAX_ANSWER_LENGTH = 100
export const MAX_ANSWERS = 5
// The limit of one typed answer of a student (web-student-content R4-S2), for the message of
// a rejected answer only.
export const MAX_TYPED_ANSWER_LENGTH = 200
