import { expect, test } from 'vitest'
import { nextStatus } from './status'

// The writer of the View's status (web-item-reorder R3-S9): the same text twice in a row takes
// one no-break space, so the region reads as changed and a screen reader says it again.
test('[web-item-reorder/R3-S9] A text equal to the current one is written with one no-break space, and the next equal one drops it', () => {
  // a first text and a different one are written as they are
  expect(nextStatus('', 'Placed at position 1 of 4.')).toBe(
    'Placed at position 1 of 4.',
  )
  expect(nextStatus('Placed at position 1 of 4.', 'Taken back.')).toBe(
    'Taken back.',
  )

  // an equal text takes one no-break space (U+00A0), by character code
  const again = nextStatus('Taken back.', 'Taken back.')
  expect(again).toBe('Taken back.\u00a0')
  expect(again.charCodeAt(again.length - 1)).toBe(0xa0)
  expect(again.length).toBe('Taken back.'.length + 1)

  // and the text after that one is no longer equal to the current one, so it drops the space
  expect(nextStatus(again, 'Taken back.')).toBe('Taken back.')
})
