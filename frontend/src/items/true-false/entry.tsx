import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChoiceInput } from '../../ui/Choice'
import { catalogueRowOf } from '../catalogue'
import { isBlank } from '../isBlank'
import { PlainText } from '../PlainText'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { firstLine } from '../text'
import { TrueFalseEditor, type TrueFalsePayload } from './Editor'
import styles from './entry.module.css'

// The content of a true-false item for a student: whether "Not stated" is offered and the
// statements in the stored order, with no sign of the answers (web-item-true-false R1-S2).
export type TrueFalseContent = {
  allowNotStated: boolean
  statements: { text: string }[]
}

const objectOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null

// The statements that are objects with a string text that is not blank, as `{text}`; repeats
// are kept as typed. Total over unknown data.
function usableStatements(statements: unknown): { text: string }[] {
  if (!Array.isArray(statements)) return []
  const kept: { text: string }[] = []
  for (const statement of statements) {
    const text = objectOf(statement)?.text
    if (typeof text === 'string' && !isBlank(text)) kept.push({ text })
  }
  return kept
}

// `{allowNotStated, statements: [{text}]}` in the stored order, never shuffled and never with
// the answer; `allowNotStated` is true only for the boolean `true` (D13). Total over `null`
// and unknown payloads.
function project(payload: TrueFalsePayload | null): TrueFalseContent {
  const fields = objectOf(payload)
  return {
    allowNotStated: fields?.allowNotStated === true,
    statements: usableStatements(fields?.statements),
  }
}

// The row's text: the first non-blank line of the first statement that is an object; empty
// when that text is blank or not a text. Never throws, never clamps (R1-S3).
function outlineText(payload: TrueFalsePayload | null): string {
  const statements = objectOf(payload)?.statements
  if (!Array.isArray(statements)) return ''
  const first = statements.map(objectOf).find((statement) => statement !== null)
  return typeof first?.text === 'string' ? firstLine(first.text) : ''
}

const ANSWERS = [
  ['true', 'items.trueFalse.answer.true'],
  ['false', 'items.trueFalse.answer.false'],
  ['not-stated', 'items.trueFalse.answer.notStated'],
] as const

type Answer = (typeof ANSWERS)[number][0]
type Pick = { text: string; answer: Answer }

// The View of a true-false item (web-item-true-false R4): a fieldset per statement with the
// statement as its legend and a wrapping row of option boxes, each a label holding a native
// radio. The state is local: one pick per statement index, made on the text it shows (D23);
// nothing is sent. It has no controlled mode until the answer issue (#536), so it ignores
// `answer`, `onAnswer`, `disabled` and `errors`. A pick whose statement is gone, has another
// text or no longer has the answer is dropped during the render and does not come back. The
// native radios announce themselves and move with the arrows, so it has no live region and no
// key handler.
function TrueFalseView({
  content,
  lang,
}: ViewProps<TrueFalseContent, unknown>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const fields = objectOf(content)
  const statements = usableStatements(fields?.statements)
  const allowNotStated = fields?.allowNotStated === true
  const [picks, setPicks] = useState<Readonly<Record<number, Pick>>>({})

  // State derived from props is settled during the render, as React advises.
  const live: Record<number, Pick> = {}
  for (const [key, pick] of Object.entries(picks)) {
    const statement = statements[Number(key)]
    if (
      statement?.text === pick.text &&
      (pick.answer !== 'not-stated' || allowNotStated)
    ) {
      live[Number(key)] = pick
    }
  }
  if (Object.keys(live).length !== Object.keys(picks).length) setPicks(live)

  if (statements.length === 0) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  return (
    <div className={styles.view}>
      {statements.map((statement, index) => (
        <fieldset key={index} className={styles.statement}>
          <legend className={styles.legend}>
            <PlainText text={statement.text} lang={lang || undefined} />
          </legend>
          <div className={styles.options}>
            {ANSWERS.filter(
              ([answer]) => answer !== 'not-stated' || allowNotStated,
            ).map(([answer, key]) => (
              <label key={answer} className={styles.box}>
                <ChoiceInput
                  type="radio"
                  name={`${base}-${index}`}
                  checked={live[index]?.answer === answer}
                  onChange={() =>
                    setPicks({
                      ...live,
                      [index]: { text: statement.text, answer },
                    })
                  }
                />
                <span lang={i18n.resolvedLanguage ?? i18n.language}>
                  {t(key)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

const TRUE_FALSE = catalogueRowOf('true-false')

export const trueFalseEntry: ItemTypeEntry<
  TrueFalsePayload,
  TrueFalseContent,
  unknown
> = {
  code: TRUE_FALSE.code,
  names: TRUE_FALSE.names,
  icon: TRUE_FALSE.icon,
  // No valid payload exists before a statement is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({
    allowNotStated: false,
    statements: [{ text: '', answer: 'true' }],
  }),
  outlineText,
  Editor: TrueFalseEditor,
  project,
  View: TrueFalseView,
}
