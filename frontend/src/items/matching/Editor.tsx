import {
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { Button } from '../../ui/Button'
import { FieldErrors } from '../../ui/FieldErrors'
import { IconButton } from '../../ui/IconButton'
import { TextInput } from '../../ui/TextInput'
import type { EditorProps } from '../registry'
import { isBlank } from '../isBlank'
import { MAX_PAIRS, MAX_TEXT_LENGTH, MIN_PAIRS } from './limits'
import {
  matchingErrors,
  matchingMessages,
  type Message,
  type Row,
} from './messages'
import styles from './Editor.module.css'

export type MatchingPayload = { pairs: unknown }

type Part = 'left' | 'up' | 'down'

// The ids of the rows: a counter, never sent and never in the DOM as data. Module-level, so a
// resync during the render can make new ones.
let lastId = 0
const newId = () => (lastId += 1)

type Pair = { left: string; right: string }

// The pairs of a payload; a non-array gives none, a non-object pair or a non-string side an
// empty text.
function pairsFrom(payload: MatchingPayload | null | undefined): Pair[] {
  const pairs = payload?.pairs
  if (!Array.isArray(pairs)) return []
  return pairs.map((pair) => {
    const { left, right } = (
      typeof pair === 'object' && pair !== null ? pair : {}
    ) as { left?: unknown; right?: unknown }
    return {
      left: typeof left === 'string' ? left : '',
      right: typeof right === 'string' ? right : '',
    }
  })
}

// The rows of some pairs; a position that `before` already has keeps its id, so a payload that
// only changes texts leaves the inputs mounted and the focus where it is (R1-S9).
const withIds = (pairs: Pair[], before: readonly Row[] = []): Row[] =>
  pairs.map((pair, at) => ({ id: before[at]?.id ?? newId(), ...pair }))

const pairsOf = (rows: readonly Row[]): Pair[] =>
  rows.map(({ left, right }) => ({ left, right }))

// The matching Editor: a list of 2 to 25 rows of a left and a right text with "Up", "Down" and
// "Remove pair", and "Add pair" under it (web-item-matching R1). It holds the rows itself, each
// with a local id, and emits the pairs on each change, never on mount; the rows are re-derived
// from the payload only when the payload no longer matches them (Discard, "Load saved
// version"), so the caret and the focus stay (R1-S9). The registered check validates the
// payload Save would send; the messages are built once, when the errors arrive, from the
// snapshot of the Save press and kept by row id (R2).
export function MatchingEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<MatchingPayload>) {
  const { t, i18n } = useTranslation()
  const hintId = useId()
  const listId = useId()
  const [rows, setRows] = useState(() => withIds(pairsFrom(payload)))
  // Resync during the render, as React advises for state derived from a prop: the rows are
  // compared with the payload as they would read it, so a stored payload of another shape
  // (a null pair) settles on its own rows and does not loop.
  const derived = pairsFrom(payload)
  if (!jsonEqual(derived, pairsOf(rows))) setRows(withIds(derived, rows))

  const latest = useRef(rows)
  const snapshot = useRef<readonly Row[] | undefined>(undefined)
  useEffect(() => {
    latest.current = rows
  })
  useEffect(() => {
    registerCheck(() => {
      snapshot.current = latest.current
      return matchingErrors(latest.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])

  // The controls of the rows by part and row id, and the one that takes the focus after the next
  // render (Add, Remove, Up, Down).
  const controls = useRef(new Map<string, HTMLElement>())
  const focusNext = useRef<{ id: number; part: Part } | null>(null)
  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    focusNext.current = null
    controls.current.get(`${target.part}:${target.id}`)?.focus()
  })
  // Add focuses its new row in the commit that renders it: a passive effect can run after a
  // later flush has moved the page on (the Remove and Move focus stays passive, a closing
  // dialog hands focus back first).
  const focusAdded = useRef<{ id: number; part: Part } | null>(null)
  useLayoutEffect(() => {
    const target = focusAdded.current
    if (target === null) return
    focusAdded.current = null
    controls.current.get(`${target.part}:${target.id}`)?.focus()
  })

  // Built once per set of errors (and UI language); a later edit changes nothing (R2-S8). A
  // code with no message of its own and none of `fieldErrors` shows nothing.
  const shown = useMemo(() => {
    const number = new Intl.NumberFormat(i18n.language)
    const text = (message: Message | undefined) => {
      if (message === undefined || !i18n.exists(message.key)) return undefined
      const values = { ...message.values }
      for (const name of ['max', 'min']) {
        if (values[name] !== undefined) {
          values[name] = number.format(Number(values[name]))
        }
      }
      return t(message.key, values)
    }
    if (Object.keys(errors).length === 0) {
      return {
        left: new Map<number, string>(),
        right: new Map<number, string>(),
        list: [] as string[],
      }
    }
    // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
    const placed = matchingMessages(errors, snapshot.current ?? latest.current)
    const each = (messages: Map<number, Message>) =>
      new Map(
        [...messages].flatMap(([id, message]) => {
          const shownText = text(message)
          return shownText === undefined ? [] : [[id, shownText] as const]
        }),
      )
    return {
      left: each(placed.left),
      right: each(placed.right),
      list: placed.list.flatMap((message) => {
        const shownText = text(message)
        return shownText === undefined ? [] : [shownText]
      }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors, i18n.language])

  const format = new Intl.NumberFormat(i18n.language)

  function change(next: Row[], focus?: { id: number; part: Part }) {
    focusNext.current = focus ?? null
    setRows(next)
    onChange({ pairs: pairsOf(next) })
  }

  function edit(id: number, side: 'left' | 'right', value: string) {
    change(rows.map((row) => (row.id === id ? { ...row, [side]: value } : row)))
  }

  function add() {
    const row = { id: newId(), left: '', right: '' }
    focusAdded.current = { id: row.id, part: 'left' }
    change([...rows, row])
  }

  function remove(index: number) {
    const next = rows.filter((_, at) => at !== index)
    // the row that took its place, else (the last one went) the one before it
    const target = next[index] ?? next[index - 1]
    change(
      next,
      target === undefined ? undefined : { id: target.id, part: 'left' },
    )
  }

  // Up and Down: the same button of the moved row; a row that reaches the first position gets
  // the focus on its "Down" and one that reaches the last on its "Up", since the button just
  // pressed is now disabled (web-content-items R3-S8 and R3-S9).
  function move(index: number, by: -1 | 1, part: 'up' | 'down') {
    const at = index + by
    const next = [...rows]
    ;[next[index], next[at]] = [next[at], next[index]]
    const target: Part =
      at === 0 ? 'down' : at === next.length - 1 ? 'up' : part
    change(next, { id: rows[index].id, part: target })
  }

  const register =
    (part: Part, id: number) => (element: HTMLElement | null) => {
      if (element === null) controls.current.delete(`${part}:${id}`)
      else controls.current.set(`${part}:${id}`, element)
    }

  return (
    <fieldset className={styles.group} aria-describedby={hintId}>
      <legend className={styles.legend}>{t('items.matching.label')}</legend>
      <div className={styles.body}>
        <p id={hintId} className={styles.hint}>
          {t('items.matching.hint', {
            min: format.format(MIN_PAIRS),
            max: format.format(MAX_PAIRS),
            length: format.format(MAX_TEXT_LENGTH),
          })}
        </p>
        <div className={styles.list}>
          <div className={styles.grid}>
            <div className={styles.headings} aria-hidden="true">
              <span className={styles.heading}>
                {t('items.matching.leftHeading')}
              </span>
              <span className={styles.heading}>
                {t('items.matching.rightHeading')}
              </span>
            </div>
            <ol className={styles.rows}>
              {rows.map((row, index) => {
                const number = format.format(index + 1)
                const pairName = t('items.matching.pairName', { number })
                return (
                  <li key={row.id} className={styles.row}>
                    <TextInput
                      flush
                      label={t('items.matching.leftName', { number })}
                      value={row.left}
                      lang={lang}
                      autoComplete="off"
                      inputRef={register('left', row.id)}
                      error={shown.left.get(row.id)}
                      onChange={(value) => edit(row.id, 'left', value)}
                    />
                    <TextInput
                      flush
                      label={t('items.matching.rightName', { number })}
                      value={row.right}
                      lang={lang}
                      autoComplete="off"
                      error={shown.right.get(row.id)}
                      onChange={(value) => edit(row.id, 'right', value)}
                    />
                    <div className={styles.actions}>
                      <Button
                        variant="muted"
                        ref={register('up', row.id)}
                        ariaLabel={t('items.move.upFor', { title: pairName })}
                        disabled={index === 0}
                        onClick={() => move(index, -1, 'up')}
                      >
                        {t('items.move.up')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register('down', row.id)}
                        ariaLabel={t('items.move.downFor', {
                          title: pairName,
                        })}
                        disabled={index === rows.length - 1}
                        onClick={() => move(index, 1, 'down')}
                      >
                        {t('items.move.down')}
                      </Button>
                      <IconButton
                        icon="close"
                        compact
                        labelKey="items.matching.remove"
                        labelContext={isBlank(row.left) ? pairName : row.left}
                        disabled={rows.length <= MIN_PAIRS}
                        onClick={() => remove(index)}
                      />
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
        <div className={styles.addRow}>
          <Button
            variant="quiet"
            icon="plus"
            disabled={rows.length >= MAX_PAIRS}
            onClick={add}
          >
            {t('items.matching.add')}
          </Button>
          <span className={styles.counter}>
            {t('items.matching.counter', {
              count: format.format(rows.length),
              max: format.format(MAX_PAIRS),
            })}
          </span>
        </div>
        <FieldErrors id={listId} messages={shown.list} />
      </div>
    </fieldset>
  )
}
