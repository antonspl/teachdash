// The limits of a reorder payload as the backend states them (item-reorder R2). They serve the
// text of a message, the hints, the counters, the over-limit look of a chip and the check of the
// Editor. A unit's length is counted in UTF-16 code units (`String.length`), as the backend
// counts it, so an astral character is two and a ZWJ emoji is five.
export const MIN_ENTRIES = 1
export const MAX_ENTRIES = 25
export const MAX_TOTAL_UNITS = 200
export const MIN_UNITS = 2
export const MAX_UNITS = 25
export const MAX_HINT_LENGTH = 100

export const MODES = ['words', 'sentences', 'letters'] as const
export type Mode = (typeof MODES)[number]

export const MAX_UNIT_LENGTH: Readonly<Record<Mode, number>> = {
  words: 100,
  sentences: 500,
  letters: 4,
}

export const isMode = (value: unknown): value is Mode =>
  typeof value === 'string' && (MODES as readonly string[]).includes(value)

// A unit over the limit of its mode.
export const isOverLength = (unit: string, mode: Mode): boolean =>
  unit.length > MAX_UNIT_LENGTH[mode]
