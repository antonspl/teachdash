import { expect, test } from 'vitest'
import {
  causesOf,
  reorderErrors,
  reorderMessages,
  type Snapshot,
} from './messages'

// The check and the mapper of the reorder Editor (web-item-reorder R2), without the page. The
// banner count and the lines the Editor derives from the current units need the Editor and are
// tested with it.

const snap = (mode: unknown, ...entries: string[][]): Snapshot => ({
  mode,
  entries: entries.map((units, at) => ({ id: at + 1, units })),
})
const letters = Array.from({ length: 26 }, (_, at) =>
  String.fromCharCode(97 + at),
)

test('[web-item-reorder/R2-S24] a missing, a single, a too many and a too long unit give one key per entry', () => {
  expect(reorderErrors(snap('words', []))).toEqual({
    'payload.entries[0].units': ['REQUIRED'],
  })
  expect(reorderErrors(snap('words', ['only']))).toEqual({
    'payload.entries[0].units': ['TOO_SHORT'],
  })
  expect(reorderErrors(snap('letters', letters))).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
  })
  // (d) a word of 101 letters, a line of 501, "abcde" and "abcdefg" in letters
  expect(reorderErrors(snap('words', ['go', 'a'.repeat(101)]))).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
  })
  expect(reorderErrors(snap('words', ['go', 'a'.repeat(100)]))).toBeNull()
  expect(reorderErrors(snap('sentences', ['a', 'b'.repeat(501)]))).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
  })
  expect(reorderErrors(snap('sentences', ['a', 'b'.repeat(500)]))).toBeNull()
  expect(reorderErrors(snap('letters', ['abcde', 'f']))).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
  })
  expect(reorderErrors(snap('letters', ['abcd', 'f']))).toBeNull()
  // (e) 27 units, one of them over its limit: one key, two causes
  const both = [...letters, 'abcde']
  expect(reorderErrors(snap('letters', both))).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
  })
  expect([...causesOf(both, 'letters')].sort()).toEqual(['tooMany', 'unitOver'])
  // (f) the ZWJ sequence is 5 UTF-16 units, over 4; (g) two emoji are 4, within it
  const zwj = '\u{1F469}‍\u{1F3EB}'
  expect(zwj.length).toBe(5)
  expect(reorderErrors(snap('letters', [zwj, 'a']))).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
  })
  expect(reorderErrors(snap('letters', ['\u{1F600}\u{1F600}', 'a']))).toBeNull()
})

test('[web-item-reorder/R2-S25] two distinct units are needed, compared exactly, and a unit error comes first', () => {
  const repeat = { 'payload.entries[0].units': ['INVALID_FORMAT'] }
  expect(reorderErrors(snap('words', ['go', 'go']))).toEqual(repeat)
  expect(reorderErrors(snap('words', ['go', 'go', 'go']))).toEqual(repeat)
  expect(reorderErrors(snap('letters', ['a', 'b', 'a']))).toBeNull()
  expect(reorderErrors(snap('words', ['Go', 'go']))).toBeNull()
  // composed and decomposed "é" differ
  expect(reorderErrors(snap('letters', ['é', 'é']))).toBeNull()
  expect(reorderErrors(snap('sentences', ['go', 'go']))).toEqual(repeat)
  // an entry with another units error is not compared
  expect(reorderErrors(snap('letters', ['abcde', 'abcde']))).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
  })
  expect(reorderErrors(snap('words', ['only']))).toEqual({
    'payload.entries[0].units': ['TOO_SHORT'],
  })
})

test('[web-item-reorder/R2-S26] more than 200 units in all is one list-level key, beside the entry keys', () => {
  const entry = (count: number) =>
    Array.from({ length: count }, (_, at) => String.fromCharCode(97 + at))
  const eight = Array.from({ length: 8 }, () => entry(25))
  expect(reorderErrors(snap('letters', ...eight))).toBeNull()
  const nine = [
    ...Array.from({ length: 7 }, () => entry(25)),
    entry(13),
    entry(13),
  ]
  expect(reorderErrors(snap('letters', ...nine))).toEqual({
    'payload.entries': ['TOO_LONG'],
  })
  // (c) the first entry cleared: its own key, and 176 units are not over
  expect(reorderErrors(snap('letters', [], ...nine.slice(1)))).toEqual({
    'payload.entries[0].units': ['REQUIRED'],
  })
  // an entry error and a total over 200 together are two keys
  const both = [[], ...Array.from({ length: 8 }, () => entry(25)), entry(2)]
  expect(reorderErrors(snap('letters', ...both))).toEqual({
    'payload.entries[0].units': ['REQUIRED'],
    'payload.entries': ['TOO_LONG'],
  })
})

test('[web-item-reorder/R2-S27] everything the check finds comes out in one pass', () => {
  expect(
    reorderErrors(
      snap(
        'words',
        [],
        ['go', 'go'],
        ['fine', 'words'],
        ['a'.repeat(101), 'a'],
      ),
    ),
  ).toEqual({
    'payload.entries[0].units': ['REQUIRED'],
    'payload.entries[1].units': ['INVALID_FORMAT'],
    'payload.entries[3].units': ['TOO_LONG'],
  })
})

test('[web-item-reorder/R2-S24] a snapshot with no valid mode gives `payload.mode` REQUIRED, and no unit is measured against it', () => {
  expect(reorderErrors(snap(undefined, ['a'.repeat(900), 'b']))).toEqual({
    'payload.mode': ['REQUIRED'],
  })
  expect(reorderErrors(snap('nonsense', ['a', 'b']))).toEqual({
    'payload.mode': ['REQUIRED'],
  })
  expect(reorderErrors(snap('words', ['a', 'b']))).toBeNull()
})

const UNITS = 'items.reorder.errors.units.'

test('[web-item-reorder/R2-S29] a key is placed at its control, with the cause the snapshot holds', () => {
  const snapshot = snap('letters', ['a', 'abcde'], letters, ['a', 'b'])
  const placed = reorderMessages(
    {
      'payload.mode': ['INVALID_FORMAT'],
      'payload.entries[0].units[1]': ['TOO_LONG'],
      'payload.entries[1].units': ['TOO_LONG'],
      'payload.entries[1].hint': ['TOO_LONG'],
      'payload.entries': ['TOO_LONG'],
    },
    snapshot,
  )
  expect(placed.mode).toEqual({
    key: 'items.reorder.errors.mode.INVALID_FORMAT',
    values: {},
  })
  expect([...(placed.causes.get(1) ?? [])]).toEqual(['unitOver'])
  expect([...(placed.causes.get(2) ?? [])]).toEqual(['tooMany'])
  expect(placed.hint.get(2)).toEqual({
    key: 'items.reorder.errors.hint.TOO_LONG',
    values: { max: 100 },
  })
  expect(placed.list).toEqual([
    { key: 'items.reorder.errors.totalTooMany', values: { max: 200 } },
  ])
  expect(placed.fixed.size).toBe(0)
})

test('[web-item-reorder/R2-S29] a key whose cause the snapshot does not hold shows its own text or the generic one, fixed', () => {
  const snapshot = snap('letters', ['a', 'b'], ['a', 'b'])
  const placed = reorderMessages(
    {
      'payload.entries[0].units': ['TOO_LONG'],
      'payload.entries[1].units': ['REQUIRED'],
    },
    snapshot,
  )
  expect(placed.causes.size).toBe(0)
  expect(placed.fixed.get(1)).toEqual({
    key: 'fieldErrors.TOO_LONG',
    values: {},
  })
  expect(placed.fixed.get(2)).toEqual({ key: `${UNITS}REQUIRED`, values: {} })
  // the generic text for the other levels
  const other = reorderMessages(
    {
      'payload.entries[0]': ['INVALID_TYPE'],
      'payload.entries[1].units': ['INVALID_TYPE'],
      'payload.entries[0].units[0]': ['REQUIRED'],
      'payload.entries[1].hint': ['REQUIRED'],
      'payload.mode': ['INVALID_TYPE'],
      'payload.entries': ['INVALID_TYPE'],
    },
    snapshot,
  )
  expect(other.fixed.get(1)).toEqual({
    key: 'fieldErrors.REQUIRED',
    values: {},
  })
  expect(other.fixed.get(2)).toEqual({
    key: 'fieldErrors.INVALID_TYPE',
    values: {},
  })
  expect(other.hint.get(2)).toEqual({ key: 'fieldErrors.REQUIRED', values: {} })
  expect(other.mode).toEqual({ key: 'fieldErrors.INVALID_TYPE', values: {} })
  expect(other.list).toEqual([{ key: 'fieldErrors.INVALID_TYPE', values: {} }])
})

test('[web-item-reorder/R2-S29] the list-level texts: too few, and too many entries or units', () => {
  const few = reorderMessages(
    { 'payload.entries': ['TOO_SHORT'] },
    snap('words'),
  )
  expect(few.list).toEqual([
    { key: 'items.reorder.errors.entriesTooFew', values: { min: 1 } },
  ])
  const many = reorderMessages(
    { 'payload.entries': ['TOO_LONG'] },
    snap('words', ...Array.from({ length: 26 }, () => ['a', 'b'])),
  )
  expect(many.list).toEqual([
    { key: 'items.reorder.errors.entriesTooMany', values: { max: 25 } },
  ])
})

test('[web-item-reorder/R2-S30] several unit keys of one entry give one entry of causes', () => {
  const placed = reorderMessages(
    {
      'payload.entries[0].units[0]': ['TOO_LONG'],
      'payload.entries[0].units[1]': ['TOO_LONG'],
    },
    snap('letters', ['abcde', 'fghij', 'k']),
  )
  expect(placed.causes.size).toBe(1)
  expect([...(placed.causes.get(1) ?? [])]).toEqual(['unitOver'])
})

test('[web-item-reorder/R2-S31] a key the snapshot does not have, the bare payload and an unknown field give no message', () => {
  const snapshot = snap('words', ['go', 'go'], ['fine', 'words'])
  const unplaceable: Record<string, string[]>[] = [
    { 'payload.entries[9].units': ['REQUIRED'] },
    { payload: ['UNKNOWN_FIELD'] },
    { payload: ['INVALID_FORMAT'] },
    { 'payload.entries[0].units.x': ['REQUIRED'] },
    { 'payload.extra': ['UNKNOWN_FIELD'] },
  ]
  for (const errors of unplaceable) {
    const placed = reorderMessages(errors, snapshot)
    expect(placed.causes.size).toBe(0)
    expect(placed.fixed.size).toBe(0)
    expect(placed.hint.size).toBe(0)
    expect(placed.mode).toBeUndefined()
    expect(placed.list).toEqual([])
  }
  // two keys for one control: one message, and the entry-level one is dropped
  const two = reorderMessages(
    {
      'payload.entries[0].units': ['REQUIRED'],
      'payload.entries[0]': ['REQUIRED'],
    },
    snapshot,
  )
  expect(two.fixed.get(1)).toEqual({ key: `${UNITS}REQUIRED`, values: {} })
  // the check's own key reads as it does from a 400
  const checked = reorderMessages(reorderErrors(snapshot) ?? {}, snapshot)
  expect([...(checked.causes.get(1) ?? [])]).toEqual(['repeat'])
})

test('[web-item-reorder/R2-S32] a message goes to an entry by its id, whatever its place now', () => {
  const snapshot: Snapshot = {
    mode: 'words',
    entries: [
      { id: 7, units: ['a', 'b'] },
      { id: 3, units: ['c', 'd'] },
      { id: 9, units: ['e', 'e'] },
    ],
  }
  const placed = reorderMessages(
    {
      'payload.entries[0].hint': ['TOO_LONG'],
      'payload.entries[2].units': ['INVALID_FORMAT'],
    },
    snapshot,
  )
  expect([...placed.hint.keys()]).toEqual([7])
  expect([...placed.causes.keys()]).toEqual([9])
})
