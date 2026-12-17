import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { Button } from '../../ui/Button'
import { Choice } from '../../ui/Choice'
import { FieldErrors } from '../../ui/FieldErrors'
import { AlertIcon } from '../../ui/icons'
import { LiveStatus } from '../../ui/LiveStatus'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import { isBlank } from '../isBlank'
import { PlainText } from '../PlainText'
import type { EditorProps, PayloadErrors } from '../registry'
import {
  isMode,
  isOverLength,
  MAX_ENTRIES,
  MAX_HINT_LENGTH,
  MAX_TOTAL_UNITS,
  MAX_UNIT_LENGTH,
  MAX_UNITS,
  MIN_ENTRIES,
  MODES,
  type Mode,
} from './limits'
import {
  CAUSE_ORDER,
  causeMessage,
  causesOf,
  reorderErrors,
  reorderMessages,
  type Cause,
  type Message,
  type Snapshot,
} from './messages'
import { RemoveEntryDialog } from './RemoveEntryDialog'
import { joinUnits, splitUnits } from './split'
import styles from './Editor.module.css'

export type ReorderPayload = {
  mode?: unknown
  entries?: unknown
}

// An entry of the editor: a local id (never sent), the text the teacher typed, the hint as
// typed and the units the editor emits for it (the stored ones until the first edit of its text,
// then the cut of the text, design.md decision 2).
export type Row = { id: number; text: string; hint: string; units: string[] }

let lastId = 0
const newId = () => (lastId += 1)

type Plain = { units: string[]; hint: string }

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

// The payload as the Editor reads it: a mode that is none of the three reads as words, a
// non-array `entries` gives none, a non-array `units` or a non-string unit gives no unit, a
// non-string hint none.
function plainFrom(payload: ReorderPayload | null | undefined): {
  mode: Mode
  entries: Plain[]
} {
  const fields = objectOf(payload)
  const entries = fields.entries
  return {
    mode: isMode(fields.mode) ? fields.mode : 'words',
    entries: Array.isArray(entries)
      ? entries.map((entry) => {
          const { units, hint } = objectOf(entry)
          return {
            units: Array.isArray(units)
              ? units.filter((unit): unit is string => typeof unit === 'string')
              : [],
            hint: typeof hint === 'string' ? hint : '',
          }
        })
      : [],
  }
}

// What the Editor emits: `{mode, entries: [{units, hint?}]}` in row order; the hint only when it
// is not blank, as typed, never `""`.
function emit(
  mode: Mode,
  entries: readonly Plain[],
): { mode: Mode; entries: { units: string[]; hint?: string }[] } {
  return {
    mode,
    entries: entries.map(({ units, hint }) =>
      isBlank(hint) ? { units } : { units, hint },
    ),
  }
}

// The rows of some entries; a position that `before` already has keeps its id, so a payload that
// only changes a text leaves the inputs mounted and the focus where it is.
const withIds = (
  entries: readonly Plain[],
  mode: Mode,
  before: readonly Row[] = [],
): Row[] =>
  entries.map(({ units, hint }, at) => ({
    id: before[at]?.id ?? newId(),
    text: joinUnits(units, mode),
    hint,
    units,
  }))

// The control that takes the focus after the next render, by part and id.
const key = (part: string, id: number) => `${part}:${id}`

// What the check and the mapper read: the rows by id with the units they emit.
const snapshotOf = (mode: Mode, rows: readonly Row[]): Snapshot => ({
  mode,
  entries: rows.map(({ id, units }) => ({ id, units })),
})

// The entries (by id) that show lines about their units, with the causes they show (D19): a
// cause is dropped, for good, the moment it no longer holds, and nothing is ever added by typing.
type Flags = ReadonlyMap<number, ReadonlySet<Cause>>
const NO_FLAGS: Flags = new Map()

// The causes that make an entry "not fit the mode" (the line under the mode group, D21).
const doesNotFit = (set: ReadonlySet<Cause> | undefined) =>
  set !== undefined && (set.has('tooMany') || set.has('unitOver'))

// The flags with every cause that no longer holds for the rows and the mode dropped, and every
// entry that is gone.
function prune(flags: Flags, rows: readonly Row[], mode: Mode): Flags {
  let next: Map<number, ReadonlySet<Cause>> | undefined
  for (const [id, set] of flags) {
    const row = rows.find((each) => each.id === id)
    const holds = row === undefined ? undefined : causesOf(row.units, mode)
    const kept = [...set].filter((cause) => holds?.has(cause))
    if (kept.length === set.size) continue
    next ??= new Map(flags)
    if (kept.length === 0) next.delete(id)
    else next.set(id, new Set(kept))
  }
  return next ?? flags
}

function withCauses(
  flags: Flags,
  added: ReadonlyMap<number, ReadonlySet<Cause>>,
): Flags {
  if (added.size === 0) return flags
  const next = new Map(flags)
  for (const [id, set] of added) {
    next.set(id, new Set([...(next.get(id) ?? []), ...set]))
  }
  return next
}

// What the errors of the last Save or 400 left that is not re-checked while typing: the line of
// an entry's text area whose cause the snapshot did not hold or that has a generic code, the
// lines under the hint inputs and the mode group, and the lines under the Add row.
type Fixed = {
  text: ReadonlyMap<number, Message>
  hint: ReadonlyMap<number, Message>
  mode: Message | undefined
  list: readonly Message[]
}
const NO_FIXED: Fixed = {
  text: new Map(),
  hint: new Map(),
  mode: undefined,
  list: [],
}

// The reorder Editor (web-item-reorder R2): the mode, 1 to 25 entries of a text that is split
// into units by the mode and shown as chips with a count, an optional hint, "Up", "Down" and
// "Remove entry" behind a dialog. It holds the rows itself, each with a local id and the typed
// text, and emits `{mode, entries}` on each change, never on mount; the rows are re-derived from
// the payload only when the payload no longer matches them (Discard, "Load saved version").
export function ReorderEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<ReorderPayload>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const hintId = `${base}-hint`
  const modeHintId = `${base}-mode-hint`
  const modeErrorId = `${base}-mode-error`
  const listId = `${base}-list`
  const [mode, setModeState] = useState<Mode>(() => plainFrom(payload).mode)
  const [rows, setRows] = useState(() =>
    withIds(plainFrom(payload).entries, plainFrom(payload).mode),
  )
  const [removing, setRemoving] = useState<{
    id: number
    opener: HTMLElement | null
  } | null>(null)
  const [flags, setFlags] = useState<Flags>(NO_FLAGS)
  const [fixed, setFixed] = useState<Fixed>(NO_FIXED)
  // The hidden status (D5, D21): written once by a mode change that leaves an entry not fitting.
  const [status, setStatus] = useState('')
  const [seenErrors, setSeenErrors] = useState<PayloadErrors | undefined>(
    undefined,
  )
  // The mode and rows as the rest of this render sees them (a resync below replaces them).
  let currentMode = mode
  let currentRows = rows
  let currentFlags = flags
  // Resync during the render, as React advises for state derived from a prop: the rows are
  // compared with the payload as they would read it, so a stored payload whose units the
  // splitter cuts differently does not loop and does not rewrite the entries.
  const derived = plainFrom(payload)
  if (!jsonEqual(emit(derived.mode, derived.entries), emit(mode, rows))) {
    currentMode = derived.mode
    currentRows = withIds(derived.entries, derived.mode, rows)
    setModeState(currentMode)
    setRows(currentRows)
    // the flags, the lines and the status belonged to the old rows
    currentFlags = NO_FLAGS
    if (flags.size > 0) setFlags(NO_FLAGS)
    if (fixed !== NO_FIXED) setFixed(NO_FIXED)
    if (status !== '') setStatus('')
    // ids are reused by position, so a dialog opened over the old rows must not outlive them
    if (removing !== null) setRemoving(null)
  }

  const latest = useRef<Snapshot>({ mode, entries: [] })
  const snapshot = useRef<Snapshot | undefined>(undefined)
  useEffect(() => {
    latest.current = snapshotOf(currentMode, currentRows)
  })
  useEffect(() => {
    registerCheck(() => {
      snapshot.current = latest.current
      return reorderErrors(latest.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])
  // New errors (a Save press sends `{}` first): the lines of the last ones go, and what they
  // place is built once, from the snapshot of the Save press, by row id (R2-S32). An entry that
  // shows a line about its units is flagged, so the line follows the typing (D19).
  if (errors !== seenErrors) {
    setSeenErrors(errors)
    if (Object.keys(errors).length === 0) {
      if (fixed !== NO_FIXED) setFixed(NO_FIXED)
    } else {
      // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
      const saved = snapshot.current ?? snapshotOf(currentMode, currentRows)
      const placed = reorderMessages(errors, saved)
      setFixed({
        text: placed.fixed,
        hint: placed.hint,
        mode: placed.mode,
        list: placed.list,
      })
      currentFlags = prune(
        withCauses(currentFlags, placed.causes),
        currentRows,
        currentMode,
      )
      setFlags(currentFlags)
    }
  }

  const controls = useRef(new Map<string, HTMLElement>())
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    focusNext.current = null
    controls.current.get(target)?.focus()
  })
  // Where the focus goes when the dialog closes over an opener that is gone or disabled (a
  // resync shrank the list): the first entry's text.
  const listRef = useRef<HTMLOListElement>(null)
  const fallbackFocus = useMemo(
    () => ({
      get current() {
        return listRef.current?.querySelector('textarea') ?? null
      },
    }),
    [],
  )
  // A marked hint input that takes the focus (the Save check or a 400 puts it there) is in the
  // window, so the browser may scroll nothing, with its message under the sticky footer (WebKit
  // ignores the scroll padding then). The text areas have the shared list of messages that the
  // pane scrolls to; the hint input has one line, so its line is brought clear the same way.
  const revealMessage = (target: EventTarget) => {
    if (!(target instanceof HTMLInputElement)) return
    if (target.getAttribute('aria-invalid') !== 'true') return
    const id = (target.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .find((each) => each.endsWith('-error'))
    document.getElementById(id ?? '')?.scrollIntoView?.({ block: 'nearest' })
  }
  const register = (name: string) => (element: HTMLElement | null) => {
    if (element === null) controls.current.delete(name)
    else controls.current.set(name, element)
  }

  const format = new Intl.NumberFormat(i18n.language)

  // Said by the hidden status; the same text twice in a row would change nothing in the region
  // and stay silent: the repeat takes a trailing no-break space, which the region reads as a
  // change.
  const announce = (message: string) =>
    setStatus((before) => (before === message ? `${message}\u00a0` : message))

  // The names of some entries in one sentence, the numbers ascending: "Entry 3 does not fit this
  // mode.", "Entries 3 and 7 ...", "Entries 3, 7 and 12 ..." (D21).
  function doesNotFitText(numbers: readonly number[]) {
    const named = numbers.map((number) => format.format(number))
    const last = named[named.length - 1]
    const list =
      named.length === 1
        ? last
        : `${named.slice(0, -1).join(', ')} ${t('items.reorder.modeFlag.and')} ${last}`
    return t(
      named.length === 1
        ? 'items.reorder.modeFlag.one'
        : 'items.reorder.modeFlag.other',
      { numbers: list },
    )
  }

  // Every change goes through here: the flags lose the causes that no longer hold.
  function change(
    next: Row[],
    nextMode: Mode = mode,
    focus: string | null = null,
    nextFlags: Flags = flags,
  ) {
    focusNext.current = focus
    setRows(next)
    setModeState(nextMode)
    setFlags(prune(nextFlags, next, nextMode))
    onChange(emit(nextMode, next))
  }

  function editRow(id: number, edit: (row: Row) => Row) {
    change(rows.map((row) => (row.id === id ? edit(row) : row)))
  }

  // Every entry is re-cut from its text by the new mode; the text is never changed. An entry that
  // now has a unit over the limit or more than 25 units is flagged (and none loses a line whose
  // cause remains: `change` drops only the causes that are gone), the line under the mode group
  // follows, and one status names the entries, written only when there is one (D5, D21).
  function setMode(next: Mode) {
    if (next === mode) return
    const cut = rows.map((row) => ({
      ...row,
      units: splitUnits(row.text, next),
    }))
    const added = new Map<number, ReadonlySet<Cause>>()
    const numbers: number[] = []
    cut.forEach((row, at) => {
      const causes = causesOf(row.units, next)
      const over = (['tooMany', 'unitOver'] as const).filter((cause) =>
        causes.has(cause),
      )
      if (over.length === 0) return
      added.set(row.id, new Set(over))
      numbers.push(at + 1)
    })
    change(cut, next, null, withCauses(flags, added))
    if (numbers.length > 0) announce(doesNotFitText(numbers))
  }

  function addEntry() {
    const row: Row = { id: newId(), text: '', hint: '', units: [] }
    change([...rows, row], mode, key('text', row.id))
  }

  function confirmRemove(id: number) {
    const at = rows.findIndex((row) => row.id === id)
    setRemoving(null)
    if (at < 0) return
    const next = rows.filter((row) => row.id !== id)
    // the entry that took its place, else (the last one went) the one before it
    const target = next[at] ?? next[at - 1]
    change(next, mode, target === undefined ? null : key('text', target.id))
  }

  // Up and Down: the same button of the moved entry; an entry that reaches the first position
  // gets the focus on its "Down" and one that reaches the last on its "Up", since the button
  // just pressed is now disabled (web-content-items R3-S8 and R3-S9).
  function move(index: number, by: -1 | 1, part: 'up' | 'down') {
    const at = index + by
    const next = [...rows]
    ;[next[index], next[at]] = [next[at], next[index]]
    const target = at === 0 ? 'down' : at === next.length - 1 ? 'up' : part
    change(next, mode, key(target, rows[index].id))
  }

  // The text of a message; a generic one whose code the bundle does not know shows nothing, so
  // the footer banner says it.
  const text = (message: Message | undefined) =>
    message === undefined ||
    (message.key.startsWith('fieldErrors.') && !i18n.exists(message.key))
      ? undefined
      : t(message.key, message.values)
  const modeLine = text(fixed.mode)
  const listLines = fixed.list.flatMap((message) => text(message) ?? [])
  const flaggedNumbers = rows.flatMap((row, at) =>
    doesNotFit(flags.get(row.id)) ? [at + 1] : [],
  )

  const total = rows.reduce((sum, row) => sum + row.units.length, 0)
  const removingAt =
    removing === null ? -1 : rows.findIndex((row) => row.id === removing.id)
  const contentLang = lang || undefined

  return (
    <fieldset className={styles.group} aria-describedby={hintId}>
      <legend className={styles.legend}>{t('items.reorder.label')}</legend>
      <div className={styles.body}>
        <p id={hintId} className={styles.hint}>
          {t('items.reorder.hint')}
        </p>
        <div className={styles.modeGroup}>
          <fieldset className={styles.mode} aria-describedby={modeHintId}>
            <legend className={styles.modeLegend}>
              {t('items.reorder.mode.legend')}
            </legend>
            <div className={styles.radios}>
              {MODES.map((each, at) => (
                <Choice
                  key={each}
                  type="radio"
                  name={`${base}-mode`}
                  checked={mode === each}
                  describedBy={modeLine === undefined ? undefined : modeErrorId}
                  invalid={modeLine !== undefined && at === 0}
                  onChange={(on) => {
                    if (on) setMode(each)
                  }}
                >
                  {t(`items.reorder.mode.${each}`)}
                </Choice>
              ))}
            </div>
            <div className={styles.messages}>
              <FieldErrors
                id={modeErrorId}
                messages={modeLine === undefined ? [] : [modeLine]}
              />
            </div>
          </fieldset>
          <p id={modeHintId} className={styles.hint}>
            {t(`items.reorder.mode.hint.${mode}`, {
              max: MAX_UNIT_LENGTH[mode],
            })}
          </p>
          {flaggedNumbers.length > 0 ? (
            <p className={styles.hint}>{doesNotFitText(flaggedNumbers)}</p>
          ) : null}
        </div>
        <ol
          ref={listRef}
          className={styles.entries}
          onFocus={(event) => revealMessage(event.target)}
        >
          {rows.map((row, index) => {
            const number = format.format(index + 1)
            const heading = t('items.reorder.entryHeading', { number })
            const headingId = `${base}-h-${row.id}`
            const tooMany = row.units.length > MAX_UNITS
            const linesId = `${base}-e-${row.id}`
            // the lines about the units, derived from the current units while the entry shows
            // them (the count line before the unit line), then the fixed one
            const fixedText = text(fixed.text.get(row.id))
            const fixedLine = fixedText === undefined ? [] : [fixedText]
            const shownCauses = flags.get(row.id)
            const lines = [
              ...CAUSE_ORDER.filter((cause) => shownCauses?.has(cause)).map(
                (cause) => text(causeMessage(cause, row.units, mode)) ?? '',
              ),
              ...fixedLine,
            ]
            const hintLine = text(fixed.hint.get(row.id))
            return (
              <li key={row.id} className={styles.entry}>
                <div
                  role="group"
                  aria-labelledby={headingId}
                  className={styles.block}
                >
                  <div className={styles.head}>
                    <h3 id={headingId} className={styles.heading}>
                      {heading}
                    </h3>
                    <div className={styles.actions}>
                      <Button
                        variant="muted"
                        ref={register(key('up', row.id))}
                        ariaLabel={t('items.move.upFor', { title: heading })}
                        disabled={index === 0}
                        onClick={() => move(index, -1, 'up')}
                      >
                        {t('items.move.up')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('down', row.id))}
                        ariaLabel={t('items.move.downFor', { title: heading })}
                        disabled={index === rows.length - 1}
                        onClick={() => move(index, 1, 'down')}
                      >
                        {t('items.move.down')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('remove', row.id))}
                        ariaLabel={t('items.reorder.removeEntryFor', {
                          number,
                        })}
                        disabled={rows.length <= MIN_ENTRIES}
                        onClick={(event) =>
                          setRemoving({
                            id: row.id,
                            opener: event.currentTarget,
                          })
                        }
                      >
                        {t('items.reorder.removeEntry')}
                      </Button>
                    </div>
                  </div>
                  <TextArea
                    flush
                    hideLabel
                    rows={3}
                    label={t('items.reorder.textName', { number })}
                    value={row.text}
                    lang={contentLang}
                    textareaRef={register(key('text', row.id))}
                    invalid={lines.length > 0}
                    describedBy={lines.length > 0 ? linesId : undefined}
                    onChange={(value) =>
                      editRow(row.id, (each) => ({
                        ...each,
                        text: value,
                        units: splitUnits(value, mode),
                      }))
                    }
                  >
                    <FieldErrors id={linesId} messages={lines} />
                  </TextArea>
                  <div className={styles.units}>
                    {row.units.length > 0 ? (
                      <ol
                        className={styles.chips}
                        aria-label={t('items.reorder.chipsName', { number })}
                        lang={contentLang}
                      >
                        {row.units.map((unit, at) =>
                          isOverLength(unit, mode) ? (
                            <li
                              key={at}
                              className={`${styles.chip} ${styles.chipOver}`}
                            >
                              <AlertIcon size="small" />
                              <PlainText text={unit} />
                              <span className={styles.hidden}>
                                {t('items.reorder.chipTooLong')}
                              </span>
                            </li>
                          ) : (
                            <li key={at} className={styles.chip}>
                              <PlainText text={unit} />
                            </li>
                          ),
                        )}
                      </ol>
                    ) : null}
                    <p
                      className={`${styles.count} ${tooMany ? styles.over : ''}`}
                    >
                      {tooMany ? <AlertIcon size="small" /> : null}
                      {t('items.reorder.unitCount', {
                        count: row.units.length,
                        max: MAX_UNITS,
                      })}
                    </p>
                  </div>
                  <TextInput
                    flush
                    label={t('items.reorder.hintLabel')}
                    hint={t('items.reorder.hintNote', {
                      max: MAX_HINT_LENGTH,
                    })}
                    value={row.hint}
                    lang={contentLang}
                    error={hintLine}
                    onChange={(value) =>
                      editRow(row.id, (each) => ({ ...each, hint: value }))
                    }
                  />
                </div>
              </li>
            )
          })}
        </ol>
        <div className={styles.listEnd}>
          <div className={styles.addRow}>
            <Button
              variant="quiet"
              icon="plus"
              disabled={rows.length >= MAX_ENTRIES}
              onClick={addEntry}
            >
              {t('items.reorder.addEntry')}
            </Button>
            <span className={styles.counter}>
              {t('items.reorder.entryCounter', {
                count: rows.length,
                max: MAX_ENTRIES,
              })}
            </span>
            <span
              className={`${styles.counter} ${total > MAX_TOTAL_UNITS ? styles.over : ''}`}
            >
              {total > MAX_TOTAL_UNITS ? <AlertIcon size="small" /> : null}
              {t('items.reorder.totalCounter', {
                count: total,
                max: MAX_TOTAL_UNITS,
              })}
            </span>
          </div>
          <FieldErrors id={listId} messages={listLines} />
          <LiveStatus message={status} />
        </div>
      </div>
      {removing !== null && removingAt >= 0 ? (
        <RemoveEntryDialog
          number={format.format(removingAt + 1)}
          opener={removing.opener}
          fallbackFocus={fallbackFocus}
          onCancel={() => setRemoving(null)}
          onConfirm={() => confirmRemove(removing.id)}
        />
      ) : null}
    </fieldset>
  )
}
