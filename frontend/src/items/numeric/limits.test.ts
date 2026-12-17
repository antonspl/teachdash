import { expect, test } from 'vitest'
import * as limits from './limits'

// The numbers are those of item-numeric R2 and are not compared with anything but by the
// message text, the counter, the hint and the disabled states.
test('the limits are the numbers of item-numeric R2', () => {
  expect({ ...limits }).toEqual({
    MAX_QUESTIONS: 25,
    MIN_QUESTIONS: 1,
    MAX_INTEGER_DIGITS: 15,
    MAX_FRACTION_DIGITS: 10,
    MAX_QUESTION_LENGTH: 500,
    MAX_UNIT_LENGTH: 20,
  })
})
