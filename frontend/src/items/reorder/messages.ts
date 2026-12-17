import {
  isMode,
  isOverLength,
  MAX_ENTRIES,
  MAX_HINT_LENGTH,
  MAX_TOTAL_UNITS,
  MAX_UNIT_LENGTH,
  MAX_UNITS,
  MIN_ENTRIES,
  MIN_UNITS,
} from './limits'

// The check and the messages of the reorder Editor (web-item-reorder R2): one mapper for the
// errors of the registered check and for a backend 400, built once, when the errors arrive, from
// the snapshot the Editor took when the Save was pressed (design.md decision 6).

// An entry of the Editor at the Save press: its local id and the units it emits. The mode is
// kept as it came, so a snapshot with no valid mode can be checked.
export type SnapshotEntry = { id: number; units: readonly string[] }
export type Snapshot = {
  mode: unknown
  entries: readonly SnapshotEntry[]
}

export type Message = { key: string; values: Record<string, number> }

// The five things that can be wrong with the units of one entry. A line about the units of an
// entry is derived from the current units while the entry shows it (D19), by these causes.
export type Cause = 'required' | 'tooShort' | 'tooMany' | 'unitOver' | 'repeat'

// The order the lines of one entry stand in: the count line comes before the unit line.
export const CAUSE_ORDER: readonly Cause[] = [
  'required',
  'tooShort',
  'tooMany',
  'unitOver',
  'repeat',
]

// The units of one entry over the limit of the mode (none for a mode that is not one of the
// three: the limit is then unknown, and the check reports the mode instead).
export function unitsOverLimit(
  units: readonly string[],
  mode: unknown,
): number {
  if (!isMode(mode)) return 0
  return units.filter((unit) => isOverLength(unit, mode)).length
}

// The causes that hold for these units: no unit, one unit, more than 25, a unit over the limit,
// and fewer than 2 distinct units (an exact comparison; skipped for an entry that has another
// units error, as the backend skips it).
export function causesOf(units: readonly string[], mode: unknown): Set<Cause> {
  const found = new Set<Cause>()
  if (units.length === 0) found.add('required')
  if (units.length === 1) found.add('tooShort')
  if (units.length > MAX_UNITS) found.add('tooMany')
  const over = unitsOverLimit(units, mode)
  if (over > 0) found.add('unitOver')
  if (
    units.length >= MIN_UNITS &&
    over === 0 &&
    units.length <= MAX_UNITS &&
    new Set(units).size < MIN_UNITS
  ) {
    found.add('repeat')
  }
  return found
}

// The code the backend gives for an entry's units: the unit errors first (a count or a length),
// then none, one, and no 2 distinct. One key per entry whatever the number of causes.
function unitsCode(causes: ReadonlySet<Cause>): string | undefined {
  if (causes.has('tooMany') || causes.has('unitOver')) return 'TOO_LONG'
  if (causes.has('required')) return 'REQUIRED'
  if (causes.has('tooShort')) return 'TOO_SHORT'
  if (causes.has('repeat')) return 'INVALID_FORMAT'
  return undefined
}

const total = (snapshot: Snapshot) =>
  snapshot.entries.reduce((sum, entry) => sum + entry.units.length, 0)

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses: `payload.mode` `REQUIRED` for a snapshot with no valid mode (unreachable from the
// controls); one key `payload.entries[i].units` per entry at most (`REQUIRED` for no unit,
// `TOO_SHORT` for one, `TOO_LONG` for more than 25 or a unit over the mode's limit, `INVALID_FORMAT`
// for fewer than 2 distinct units); `payload.entries` `TOO_LONG` over 200 units in all. The hint
// length and the entry count are the backend's. All keys come out of one pass, where the backend
// answers in stages. `null` when nothing is found.
export function reorderErrors(
  snapshot: Snapshot,
): Record<string, string[]> | null {
  const found: Record<string, string[]> = {}
  if (!isMode(snapshot.mode)) found['payload.mode'] = ['REQUIRED']
  snapshot.entries.forEach((entry, at) => {
    const code = unitsCode(causesOf(entry.units, snapshot.mode))
    if (code !== undefined) found[`payload.entries[${at}].units`] = [code]
  })
  if (total(snapshot) > MAX_TOTAL_UNITS) found['payload.entries'] = ['TOO_LONG']
  return Object.keys(found).length > 0 ? found : null
}

// What the errors place. `causes` are the live lines of an entry by its id (derived from the
// snapshot: the Editor keeps showing them while their cause holds); `fixed` is the one line of an
// entry's text area that stays until the next Save (a code whose cause the snapshot does not hold,
// a generic code); `hint` is the line under an entry's hint input; `mode` the line under the mode
// group; `list` the lines under the "Add entry" row (no mark).
export type Placed = {
  causes: Map<number, Set<Cause>>
  fixed: Map<number, Message>
  hint: Map<number, Message>
  mode: Message | undefined
  list: Message[]
}

// A path of the backend: "payload.mode", "payload.entries", "payload.entries[2]",
// "….[2].units", "….[2].units[1]" and "….[2].hint". The bare `payload` and any other path are
// not placed.
const ENTRIES =
  /^payload\.entries(?:\[(\d+)\](?:\.(units(?:\[\d+\])?|hint))?)?$/

const OWN_CODES = ['REQUIRED', 'TOO_SHORT', 'TOO_LONG', 'INVALID_FORMAT']

// The one code a control shows: the first of the codes the editor has a text for, else the
// first given.
function firstCode(codes: readonly string[]): string | undefined {
  return OWN_CODES.find((code) => codes.includes(code)) ?? codes[0]
}

const generic = (code: string): Message => ({
  key: `fieldErrors.${code}`,
  values: {},
})

const UNITS = 'items.reorder.errors.units.'

// The line of a cause that no entry of the snapshot holds (a stubbed 400): its own text, fixed.
function ownUnitsMessage(code: string): Message {
  if (code === 'REQUIRED') return { key: `${UNITS}REQUIRED`, values: {} }
  if (code === 'TOO_SHORT') {
    return { key: `${UNITS}TOO_SHORT`, values: { min: MIN_UNITS } }
  }
  if (code === 'TOO_LONG') {
    return { key: `${UNITS}TOO_LONG`, values: { max: MAX_UNITS } }
  }
  if (code === 'INVALID_FORMAT') {
    return { key: `${UNITS}INVALID_FORMAT`, values: {} }
  }
  return generic(code)
}

// The text of a cause for these units and mode (the current ones, the Editor calls it on each
// render): the count line, the unit line with the number of units over the limit, and the rest.
export function causeMessage(
  cause: Cause,
  units: readonly string[],
  mode: unknown,
): Message {
  if (cause === 'required') return ownUnitsMessage('REQUIRED')
  if (cause === 'tooShort') return ownUnitsMessage('TOO_SHORT')
  if (cause === 'tooMany') return ownUnitsMessage('TOO_LONG')
  if (cause === 'repeat') return ownUnitsMessage('INVALID_FORMAT')
  return {
    key: `${UNITS}tooLongUnit`,
    values: {
      count: unitsOverLimit(units, mode),
      max: isMode(mode) ? MAX_UNIT_LENGTH[mode] : 0,
    },
  }
}

const CAUSE_OF_CODE: Record<string, Cause> = {
  REQUIRED: 'required',
  TOO_SHORT: 'tooShort',
  INVALID_FORMAT: 'repeat',
}

function modeMessage(code: string): Message {
  return code === 'REQUIRED' || code === 'INVALID_FORMAT'
    ? { key: `items.reorder.errors.mode.${code}`, values: {} }
    : generic(code)
}

function listMessage(code: string, snapshot: Snapshot): Message {
  if (code === 'REQUIRED' || code === 'TOO_SHORT') {
    return {
      key: 'items.reorder.errors.entriesTooFew',
      values: { min: MIN_ENTRIES },
    }
  }
  if (code === 'TOO_LONG') {
    return snapshot.entries.length > MAX_ENTRIES
      ? {
          key: 'items.reorder.errors.entriesTooMany',
          values: { max: MAX_ENTRIES },
        }
      : {
          key: 'items.reorder.errors.totalTooMany',
          values: { max: MAX_TOTAL_UNITS },
        }
  }
  return generic(code)
}

function hintMessage(code: string): Message {
  return code === 'TOO_LONG'
    ? {
        key: 'items.reorder.errors.hint.TOO_LONG',
        values: { max: MAX_HINT_LENGTH },
      }
    : generic(code)
}

function addOnce(list: Message[], message: Message) {
  if (!list.some((other) => other.key === message.key)) list.push(message)
}

// The messages for `errors` (backend paths to codes) against `snapshot`. It reads nothing else
// (R2-S31). A key it cannot place (an entry the snapshot does not have, an unknown field, the
// bare `payload`) gives no message, so the footer banner says it. The control's own path comes
// first; `payload.entries[i]` gives the generic text under the text area only when the entry
// has no line of its own. A `TOO_LONG` of the units gives one line per cause the snapshot holds
// (the count, the unit line); a code whose cause the snapshot does not hold gives its own text, or
// `fieldErrors.<code>`, one line that is fixed until the next Save.
export function reorderMessages(
  errors: Readonly<Record<string, readonly string[]>>,
  snapshot: Snapshot,
): Placed {
  const placed: Placed = {
    causes: new Map(),
    fixed: new Map(),
    hint: new Map(),
    mode: undefined,
    list: [],
  }
  const entryLevel = new Map<number, Message>()
  const causes = (id: number) => {
    let set = placed.causes.get(id)
    if (set === undefined) {
      set = new Set()
      placed.causes.set(id, set)
    }
    return set
  }
  for (const [path, codes] of Object.entries(errors)) {
    const code = firstCode(codes)
    if (code === undefined) continue
    if (path === 'payload.mode') {
      placed.mode ??= modeMessage(code)
      continue
    }
    const match = ENTRIES.exec(path)
    if (!match) continue
    const [, at, field] = match
    if (at === undefined) {
      for (const each of codes)
        addOnce(placed.list, listMessage(each, snapshot))
      continue
    }
    const entry = snapshot.entries[Number(at)]
    if (entry === undefined) continue
    if (field === 'hint') {
      placed.hint.set(entry.id, hintMessage(code))
    } else if (field === undefined) {
      entryLevel.set(entry.id, generic(code))
    } else if (field === 'units') {
      const held = causesOf(entry.units, snapshot.mode)
      if (code === 'TOO_LONG') {
        const lines = (['tooMany', 'unitOver'] as const).filter((cause) =>
          held.has(cause),
        )
        for (const cause of lines) causes(entry.id).add(cause)
        if (lines.length === 0) placed.fixed.set(entry.id, generic(code))
      } else {
        const cause = CAUSE_OF_CODE[code]
        if (cause !== undefined && held.has(cause)) causes(entry.id).add(cause)
        else if (cause !== undefined) {
          placed.fixed.set(entry.id, ownUnitsMessage(code))
        } else placed.fixed.set(entry.id, generic(code))
      }
    } else if (
      code === 'TOO_LONG' &&
      causesOf(entry.units, snapshot.mode).has('unitOver')
    ) {
      // `units[j]`: a unit over the limit
      causes(entry.id).add('unitOver')
    } else {
      placed.fixed.set(entry.id, generic(code))
    }
  }
  for (const [id, message] of entryLevel) {
    if (!placed.causes.has(id) && !placed.fixed.has(id)) {
      placed.fixed.set(id, message)
    }
  }
  return placed
}
