import { useId, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { LiveStatus } from '../../ui/LiveStatus'
import { catalogueRowOf } from '../catalogue'
import { isBlank } from '../isBlank'
import { shuffledRights } from '../matching/shuffle'
import { PlainText } from '../PlainText'
import type { ItemTypeEntry, Lang, ViewProps } from '../registry'
import { ReorderEditor, type ReorderPayload } from './Editor'
import { isMode, type Mode } from './limits'
import { joinUnits } from './split'
import { nextStatus } from './status'
import styles from './entry.module.css'

// The content of a reorder item for a student: the mode and, per entry with at least 2 usable
// units, the units shuffled (never in the stored order) and the hint when it has one (web-item-
// reorder R1-S2).
export type ReorderContent = {
  mode: Mode
  entries: { units: string[]; hint?: string }[]
}

const objectOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null

// The units that are texts and not blank, in order. Total over unknown data.
function usableUnits(units: unknown): string[] {
  if (!Array.isArray(units)) return []
  return units.filter(
    (unit): unit is string => typeof unit === 'string' && !isBlank(unit),
  )
}

// The mode as the item's own when it is one of the three, else words.
const modeOf = (value: unknown): Mode => {
  const mode = objectOf(value)?.mode
  return isMode(mode) ? mode : 'words'
}

// The entries that are objects with at least 2 usable units, with the hint only when it is a
// text that is not blank. Total over `null`, a non-object and a non-array `entries`.
function usableEntries(value: unknown): { units: string[]; hint?: string }[] {
  const entries = objectOf(value)?.entries
  if (!Array.isArray(entries)) return []
  const kept: { units: string[]; hint?: string }[] = []
  for (const entry of entries) {
    const fields = objectOf(entry)
    const units = usableUnits(fields?.units)
    if (units.length < 2) continue
    const hint = fields?.hint
    kept.push(
      typeof hint === 'string' && !isBlank(hint) ? { units, hint } : { units },
    )
  }
  return kept
}

// `{mode, entries: [{units, hint?}]}`: per usable entry the units shuffled by the sorted units
// alone (the same units give the same order, whatever the stored order is), rotated by one place
// when the shuffle equals the stored order, so an entry with 2 distinct units is never shown in
// the correct order (D12, R1-S2). Not the backend's generator: the preview's order may differ
// from the student's.
function project(payload: ReorderPayload | null): ReorderContent {
  return {
    mode: modeOf(payload),
    entries: usableEntries(payload).map(({ units, hint }) => {
      let shuffled = shuffledRights([], units)
      if (shuffled.every((unit, at) => unit === units[at])) {
        shuffled = [...shuffled.slice(1), shuffled[0]]
      }
      return hint === undefined
        ? { units: shuffled }
        : { units: shuffled, hint }
    }),
  }
}

// The row's text: the usable units of the first entry that is an object, joined by the display
// rule (sentences by a space); empty for no unit, `null` and unknown data. Never throws, never
// clamps (R1-S3).
function outlineText(payload: ReorderPayload | null): string {
  const entries = objectOf(payload)?.entries
  if (!Array.isArray(entries)) return ''
  const first = entries.map(objectOf).find((entry) => entry !== null)
  const units = usableUnits(first?.units)
  const mode = modeOf(payload)
  return mode === 'sentences' ? units.join(' ') : joinUnits(units, mode)
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((unit, at) => unit === b[at])

// A unit button: the text as written, wrapping anywhere in its own button.
function Unit({
  text,
  lang,
  tile,
  space = false,
  onPress,
  buttonRef,
}: {
  text: string
  lang: Lang
  tile: boolean
  // A space before the unit, so the line reads "c a" as text (R3-S10); a flex item, it draws
  // nothing.
  space?: boolean
  onPress: () => void
  buttonRef: Ref<HTMLButtonElement>
}) {
  return (
    <li>
      {space ? ' ' : null}
      <button
        ref={buttonRef}
        type="button"
        className={tile ? `${styles.unit} ${styles.tile}` : styles.unit}
        onClick={onPress}
      >
        <PlainText text={text} lang={lang || undefined} />
      </button>
    </li>
  )
}

// Where focus goes after a press: a unit of the line or of the bank, by its slot.
type Target = { part: 'line' | 'bank'; slot: number }

// One exercise: the answer line, the hint, the bank and "Start again". The state is the slots
// placed, in line order (indexes into the received units, so equal texts stay apart), dropped
// during the render when the received units change.
function Exercise({
  number,
  count,
  mode,
  units,
  hint,
  lang,
  announce,
}: {
  number: number
  count: number
  mode: Mode
  units: string[]
  hint?: string
  lang: Lang
  announce: (text: string) => void
}) {
  const { t, i18n } = useTranslation()
  const captionId = useId()
  const emptyId = useId()
  const [seen, setSeen] = useState(units)
  const [picked, setPicked] = useState<readonly number[]>([])
  const nodes = useRef(new Map<string, HTMLButtonElement>())
  const target = useRef<Target | null>(null)

  // State derived from props is settled during the render, as React advises: a changed list of
  // received units no longer names the same unit by a slot, so the picks go.
  const unchanged = sameList(seen, units)
  if (!unchanged) {
    setSeen(units)
    setPicked([])
  }
  const placed = unchanged ? picked : []
  const bank = units.map((_, slot) => slot).filter((s) => !placed.includes(s))

  // Focus goes to the control the press computed, once the DOM holds it; a slot the content no
  // longer holds falls back to the first unit that is left, never to `<body>`.
  useLayoutEffect(() => {
    const goal = target.current
    if (goal === null) return
    target.current = null
    const node =
      nodes.current.get(`${goal.part}-${goal.slot}`) ??
      nodes.current.values().next().value
    node?.focus()
  })

  const format = new Intl.NumberFormat(i18n.language)
  const say = (text: string) =>
    announce(
      count > 1
        ? t('items.reorder.view.live.withExercise', {
            number: format.format(number),
            text,
          })
        : text,
    )
  const register =
    (part: Target['part'], slot: number) =>
    (node: HTMLButtonElement | null) => {
      const key = `${part}-${slot}`
      if (node) nodes.current.set(key, node)
      else nodes.current.delete(key)
    }

  const place = (slot: number) => {
    const at = bank.indexOf(slot)
    const next = bank[at + 1] ?? bank[at - 1]
    target.current =
      next === undefined ? { part: 'line', slot } : { part: 'bank', slot: next }
    const after = [...placed, slot]
    setPicked(after)
    const text = t('items.reorder.view.live.placed', {
      position: after.length,
      total: units.length,
    })
    say(
      after.length === units.length
        ? `${text} ${t(`items.reorder.view.live.allPlaced.${mode}`)}`
        : text,
    )
  }
  const take = (slot: number) => {
    const at = placed.indexOf(slot)
    const near = placed[at + 1] ?? placed[at - 1]
    target.current =
      near === undefined ? { part: 'bank', slot } : { part: 'line', slot: near }
    const after = placed.filter((s) => s !== slot)
    setPicked(after)
    say(
      t('items.reorder.view.live.taken', {
        count: after.length,
        total: units.length,
      }),
    )
  }
  const startAgain = () => {
    target.current = { part: 'bank', slot: 0 }
    setPicked([])
    say(t('items.reorder.view.live.reset', { total: units.length }))
  }

  const letters = mode === 'letters'
  const body = (
    <>
      <div className={styles.answer}>
        <div className={styles.box}>
          <ol
            className={
              letters ? `${styles.line} ${styles.joined}` : styles.line
            }
            aria-label={t('items.reorder.view.answerName')}
            aria-describedby={placed.length === 0 ? emptyId : undefined}
          >
            {placed.map((slot, at) => (
              <Unit
                key={slot}
                text={units[slot]}
                lang={lang}
                tile={letters}
                space={at > 0 && !letters}
                onPress={() => take(slot)}
                buttonRef={register('line', slot)}
              />
            ))}
          </ol>
          {placed.length === 0 ? (
            <p id={emptyId} className={styles.placeholder}>
              {t('items.reorder.view.answerEmpty')}
            </p>
          ) : null}
        </div>
        {hint === undefined ? null : (
          <p className={styles.note}>
            <PlainText text={hint} lang={lang || undefined} />
          </p>
        )}
      </div>
      <ul
        className={styles.bank}
        aria-label={t(`items.reorder.view.bankName.${mode}`)}
      >
        {bank.map((slot) => (
          <Unit
            key={slot}
            text={units[slot]}
            lang={lang}
            tile={letters}
            onPress={() => place(slot)}
            buttonRef={register('bank', slot)}
          />
        ))}
      </ul>
      <div className={styles.start}>
        <Button
          variant="quiet"
          disabled={placed.length === 0}
          onClick={startAgain}
        >
          {t('items.reorder.view.startAgain')}
        </Button>
      </div>
    </>
  )

  return count > 1 ? (
    <div role="group" aria-labelledby={captionId} className={styles.exercise}>
      <p id={captionId} className={styles.caption}>
        {t('items.reorder.view.exercise', { number: format.format(number) })}
      </p>
      {body}
    </div>
  ) : (
    <div className={styles.exercise}>{body}</div>
  )
}

// The View of a reorder item (web-item-reorder R3): per entry an answer line, the hint, the
// units to choose from as native buttons in the order received, and "Start again". A press on a
// bank unit appends it to the line, a press on a line unit takes it back; the state is local and
// nothing is sent. It has no controlled mode until the answer issue (#537), so it ignores
// `answer`, `onAnswer`, `disabled` and `errors`. One hidden polite status says each action; the
// instruction line is static.
function ReorderView({ content, lang }: ViewProps<ReorderContent, unknown>) {
  const { t, i18n } = useTranslation()
  const [status, setStatus] = useState('')
  const mode = modeOf(content)
  const entries = usableEntries(content)

  if (entries.length === 0) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  return (
    <div className={styles.view}>
      <p className={styles.hint}>{t(`items.reorder.view.hint.${mode}`)}</p>
      <div className={styles.exercises}>
        {entries.map((entry, at) => (
          <Exercise
            key={at}
            number={at + 1}
            count={entries.length}
            mode={mode}
            units={entry.units}
            hint={entry.hint}
            lang={lang}
            announce={(text) => setStatus((before) => nextStatus(before, text))}
          />
        ))}
      </div>
      <LiveStatus message={status} />
    </div>
  )
}

const REORDER = catalogueRowOf('reorder')

export const reorderEntry: ItemTypeEntry<
  ReorderPayload,
  ReorderContent,
  unknown
> = {
  code: REORDER.code,
  names: REORDER.names,
  icon: REORDER.icon,
  // No valid payload exists before two units are written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ mode: 'words', entries: [{ units: [] }] }),
  outlineText,
  Editor: ReorderEditor,
  project,
  View: ReorderView,
}
