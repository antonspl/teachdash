import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { Button } from '../../ui/Button'
import { Choice } from '../../ui/Choice'
import { TextArea } from '../../ui/TextArea'
import type { EditorProps } from '../registry'
import { MAX_STATEMENT_LENGTH, MAX_STATEMENTS, MIN_STATEMENTS } from './limits'
import type { Statement } from './messages'
import { RemoveStatementDialog } from './RemoveStatementDialog'
import styles from './Editor.module.css'

export type TrueFalsePayload = {
  allowNotStated?: unknown
  statements?: unknown
}

// The ids of the statements: a counter, never sent and never in the DOM as data. Module-level,
// so a resync during the render can make new ones.
let lastId = 0
const newId = () => (lastId += 1)

type Plain = { text: string; answer: string }
type PlainPayload = { allowNotStated: boolean; statements: Plain[] }

const ANSWERS = ['true', 'false', 'not-stated'] as const
const ANSWER_KEYS = {
  true: 'items.trueFalse.answer.true',
  false: 'items.trueFalse.answer.false',
  'not-stated': 'items.trueFalse.answer.notStated',
} as const

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

// The payload as the Editor reads it (design.md decision 2): `allowNotStated` is true only for
// the boolean `true`; a non-array `statements` gives none, a non-object statement an empty one,
// a non-string text an empty text; an answer outside the three reads as `""` (no answer), and
// so does `not-stated` while `allowNotStated` is not true, since no such radio exists.
function plainFrom(payload: TrueFalsePayload | null | undefined): PlainPayload {
  const allowNotStated = payload?.allowNotStated === true
  const statements = payload?.statements
  return {
    allowNotStated,
    statements: Array.isArray(statements)
      ? statements.map((statement) => {
          const { text, answer } = objectOf(statement)
          return {
            text: typeof text === 'string' ? text : '',
            answer:
              typeof answer === 'string' &&
              (ANSWERS as readonly string[]).includes(answer) &&
              (answer !== 'not-stated' || allowNotStated)
                ? answer
                : '',
          }
        })
      : [],
  }
}

// The statements of some plain ones; a position that `before` already has keeps its id, so a
// payload that only changes texts leaves the inputs mounted and the focus where it is.
const withIds = (
  plain: Plain[],
  before: readonly Statement[] = [],
): Statement[] =>
  plain.map((statement, at) => ({
    id: before[at]?.id ?? newId(),
    ...statement,
  }))

// What the Editor emits: `{allowNotStated, statements}` in row order, `answer` always a string
// (`""` for none, D4).
const plainOf = (
  allowNotStated: boolean,
  rows: readonly Statement[],
): PlainPayload => ({
  allowNotStated,
  statements: rows.map(({ text, answer }) => ({ text, answer })),
})

// The control that takes the focus after the next render, by part and id.
const key = (part: string, id: number) => `${part}:${id}`

// The true-false Editor: 1 to 25 statements of a text and a "Correct answer" group of native
// radios, with "Up", "Down" and "Remove statement" (web-item-true-false R2). It holds the
// statements itself, each with a local id, and emits `{allowNotStated, statements}` on each
// change, never on mount; the rows are re-derived from the payload only when the payload no
// longer matches them (Discard, "Load saved version"), so the caret and the focus stay (R2-S11).
export function TrueFalseEditor({
  payload,
  onChange,
  lang,
}: EditorProps<TrueFalsePayload>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const hintId = `${base}-hint`
  const settingHintId = `${base}-setting`
  const [allowNotStated, setAllowNotStated] = useState(
    () => plainFrom(payload).allowNotStated,
  )
  const [rows, setRows] = useState(() => withIds(plainFrom(payload).statements))
  const [removing, setRemoving] = useState<{
    id: number
    opener: HTMLElement | null
  } | null>(null)
  // Resync during the render, as React advises for state derived from a prop: the rows are
  // compared with the payload as they would read it, so a stored payload of another shape (no
  // `allowNotStated`, an answer read as `""`) settles on its own rows and does not loop.
  const derived = plainFrom(payload)
  if (!jsonEqual(derived, plainOf(allowNotStated, rows))) {
    setAllowNotStated(derived.allowNotStated)
    setRows(withIds(derived.statements, rows))
    // ids are reused by position, so a dialog opened over the old rows must not outlive them
    if (removing !== null) setRemoving(null)
  }

  // The controls by part and id, and the one that takes the focus after the next render (Add,
  // Remove, Up, Down).
  const controls = useRef(new Map<string, HTMLElement>())
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    focusNext.current = null
    controls.current.get(target)?.focus()
  })
  // Where the focus goes when the "Remove statement" dialog closes over an opener that is gone
  // or disabled (a resync shrank the list): the first statement's text.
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

  function change(next: Statement[], allow = allowNotStated, focus?: string) {
    focusNext.current = focus ?? null
    setRows(next)
    setAllowNotStated(allow)
    onChange(plainOf(allow, next))
  }

  function editStatement(
    id: number,
    edit: (statement: Statement) => Statement,
  ) {
    change(
      rows.map((statement) =>
        statement.id === id ? edit(statement) : statement,
      ),
    )
  }

  function addStatement() {
    const statement: Statement = { id: newId(), text: '', answer: 'true' }
    change([...rows, statement], allowNotStated, key('text', statement.id))
  }

  function confirmRemove(id: number) {
    const at = rows.findIndex((statement) => statement.id === id)
    setRemoving(null)
    if (at < 0) return
    const next = rows.filter((statement) => statement.id !== id)
    // the statement that took its place, else (the last one went) the one before it
    const target = next[at] ?? next[at - 1]
    change(
      next,
      allowNotStated,
      target === undefined ? undefined : key('text', target.id),
    )
  }

  // Up and Down: the same button of the moved statement; a statement that reaches the first
  // position gets the focus on its "Down" and one that reaches the last on its "Up", since the
  // button just pressed is now disabled (web-content-items R3-S8 and R3-S9).
  function move(index: number, by: -1 | 1, part: 'up' | 'down') {
    const at = index + by
    const next = [...rows]
    ;[next[index], next[at]] = [next[at], next[index]]
    const target = at === 0 ? 'down' : at === next.length - 1 ? 'up' : part
    change(next, allowNotStated, key(target, rows[index].id))
  }

  // The setting; its switch-off notes and announcement are the next slice's (2.4). Off, the
  // answers set to "Not stated" are cleared, so the emitted payload stays one the backend takes.
  function setAllow(on: boolean) {
    change(
      on
        ? rows
        : rows.map((statement) =>
            statement.answer === 'not-stated'
              ? { ...statement, answer: '' }
              : statement,
          ),
      on,
    )
  }

  const removingAt =
    removing === null
      ? -1
      : rows.findIndex((statement) => statement.id === removing.id)
  const choices = allowNotStated ? ANSWERS : ANSWERS.slice(0, 2)

  return (
    <fieldset className={styles.group} aria-describedby={hintId}>
      <legend className={styles.legend}>{t('items.trueFalse.label')}</legend>
      <div className={styles.body}>
        <p id={hintId} className={styles.hint}>
          {t('items.trueFalse.hint', {
            min: MIN_STATEMENTS,
            max: MAX_STATEMENTS,
            textLength: MAX_STATEMENT_LENGTH,
          })}
        </p>
        <div className={styles.setting}>
          <Choice
            type="checkbox"
            checked={allowNotStated}
            describedBy={settingHintId}
            onChange={setAllow}
          >
            {t('items.trueFalse.allowNotStated')}
          </Choice>
          <p id={settingHintId} className={styles.hint}>
            {t('items.trueFalse.allowNotStatedHint')}
          </p>
        </div>
        <ol ref={listRef} className={styles.statements}>
          {rows.map((statement, index) => {
            const number = format.format(index + 1)
            const heading = t('items.trueFalse.statementHeading', { number })
            const headingId = `${base}-h-${statement.id}`
            const legendId = `${base}-l-${statement.id}`
            return (
              <li key={statement.id} className={styles.statement}>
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
                        ref={register(key('up', statement.id))}
                        ariaLabel={t('items.move.upFor', { title: heading })}
                        disabled={index === 0}
                        onClick={() => move(index, -1, 'up')}
                      >
                        {t('items.move.up')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('down', statement.id))}
                        ariaLabel={t('items.move.downFor', { title: heading })}
                        disabled={index === rows.length - 1}
                        onClick={() => move(index, 1, 'down')}
                      >
                        {t('items.move.down')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('remove', statement.id))}
                        ariaLabel={t('items.trueFalse.removeStatementFor', {
                          number,
                        })}
                        disabled={rows.length <= MIN_STATEMENTS}
                        onClick={(event) =>
                          setRemoving({
                            id: statement.id,
                            opener: event.currentTarget,
                          })
                        }
                      >
                        {t('items.trueFalse.removeStatement')}
                      </Button>
                    </div>
                  </div>
                  <TextArea
                    flush
                    hideLabel
                    rows={2}
                    label={t('items.trueFalse.statementName', { number })}
                    value={statement.text}
                    lang={lang}
                    textareaRef={register(key('text', statement.id))}
                    onChange={(value) =>
                      editStatement(statement.id, (each) => ({
                        ...each,
                        text: value,
                      }))
                    }
                  />
                  <fieldset
                    className={styles.answer}
                    aria-labelledby={`${legendId} ${headingId}`}
                  >
                    <legend id={legendId} className={styles.answerLegend}>
                      {t('items.trueFalse.answerLegend')}
                    </legend>
                    <div className={styles.radios}>
                      {choices.map((answer) => (
                        <Choice
                          key={answer}
                          type="radio"
                          name={`${base}-${statement.id}`}
                          checked={statement.answer === answer}
                          onChange={(on) => {
                            if (on) {
                              editStatement(statement.id, (each) => ({
                                ...each,
                                answer,
                              }))
                            }
                          }}
                        >
                          {t(ANSWER_KEYS[answer])}
                        </Choice>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </li>
            )
          })}
        </ol>
        <div className={styles.addRow}>
          <Button
            variant="quiet"
            icon="plus"
            disabled={rows.length >= MAX_STATEMENTS}
            onClick={addStatement}
          >
            {t('items.trueFalse.addStatement')}
          </Button>
          <span className={styles.counter}>
            {t('items.trueFalse.statementCounter', {
              count: rows.length,
              max: MAX_STATEMENTS,
            })}
          </span>
        </div>
      </div>
      {removing !== null && removingAt >= 0 ? (
        <RemoveStatementDialog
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
