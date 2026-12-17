import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { Button } from '../../ui/Button'
import { Choice } from '../../ui/Choice'
import { AlertIcon } from '../../ui/icons'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import { isBlank } from '../isBlank'
import { PlainText } from '../PlainText'
import type { EditorProps } from '../registry'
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

// The reorder Editor (web-item-reorder R2): the mode, 1 to 25 entries of a text that is split
// into units by the mode and shown as chips with a count, an optional hint, "Up", "Down" and
// "Remove entry" behind a dialog. It holds the rows itself, each with a local id and the typed
// text, and emits `{mode, entries}` on each change, never on mount; the rows are re-derived from
// the payload only when the payload no longer matches them (Discard, "Load saved version").
export function ReorderEditor({
  payload,
  onChange,
  lang,
}: EditorProps<ReorderPayload>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const hintId = `${base}-hint`
  const modeHintId = `${base}-mode-hint`
  const [mode, setModeState] = useState<Mode>(() => plainFrom(payload).mode)
  const [rows, setRows] = useState(() =>
    withIds(plainFrom(payload).entries, plainFrom(payload).mode),
  )
  const [removing, setRemoving] = useState<{
    id: number
    opener: HTMLElement | null
  } | null>(null)
  // Resync during the render, as React advises for state derived from a prop: the rows are
  // compared with the payload as they would read it, so a stored payload whose units the
  // splitter cuts differently does not loop and does not rewrite the entries.
  const derived = plainFrom(payload)
  if (!jsonEqual(emit(derived.mode, derived.entries), emit(mode, rows))) {
    setModeState(derived.mode)
    setRows(withIds(derived.entries, derived.mode, rows))
    // ids are reused by position, so a dialog opened over the old rows must not outlive them
    if (removing !== null) setRemoving(null)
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
  const register = (name: string) => (element: HTMLElement | null) => {
    if (element === null) controls.current.delete(name)
    else controls.current.set(name, element)
  }

  const format = new Intl.NumberFormat(i18n.language)

  function change(
    next: Row[],
    nextMode: Mode = mode,
    focus: string | null = null,
  ) {
    focusNext.current = focus
    setRows(next)
    setModeState(nextMode)
    onChange(emit(nextMode, next))
  }

  function editRow(id: number, edit: (row: Row) => Row) {
    change(rows.map((row) => (row.id === id ? edit(row) : row)))
  }

  function setMode(next: Mode) {
    if (next === mode) return
    change(
      rows.map((row) => ({ ...row, units: splitUnits(row.text, next) })),
      next,
    )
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
              {MODES.map((each) => (
                <Choice
                  key={each}
                  type="radio"
                  name={`${base}-mode`}
                  checked={mode === each}
                  onChange={(on) => {
                    if (on) setMode(each)
                  }}
                >
                  {t(`items.reorder.mode.${each}`)}
                </Choice>
              ))}
            </div>
          </fieldset>
          <p id={modeHintId} className={styles.hint}>
            {t(`items.reorder.mode.hint.${mode}`, {
              max: MAX_UNIT_LENGTH[mode],
            })}
          </p>
        </div>
        <ol ref={listRef} className={styles.entries}>
          {rows.map((row, index) => {
            const number = format.format(index + 1)
            const heading = t('items.reorder.entryHeading', { number })
            const headingId = `${base}-h-${row.id}`
            const tooMany = row.units.length > MAX_UNITS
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
                    onChange={(value) =>
                      editRow(row.id, (each) => ({
                        ...each,
                        text: value,
                        units: splitUnits(value, mode),
                      }))
                    }
                  />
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
                    onChange={(value) =>
                      editRow(row.id, (each) => ({ ...each, hint: value }))
                    }
                  />
                </div>
              </li>
            )
          })}
        </ol>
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
