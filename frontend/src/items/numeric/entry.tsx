import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { InlineAnswerInput } from '../../ui/InlineAnswerInput'
import { catalogueRowOf } from '../catalogue'
import { isBlank } from '../isBlank'
import { PlainText } from '../PlainText'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { firstLine } from '../text'
import { NumericEditor, type NumericPayload } from './Editor'
import styles from './entry.module.css'

// The content of a numeric item for a student: the questions in the stored order, each with
// its text and, when it has one, its unit; never an answer or a tolerance (web-item-numeric
// R3-S4).
export type NumericContent = { questions: { text: string; unit?: string }[] }

const objectOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null

// `{questions: [{text, unit?}]}` in the stored order, with no `answer` and no `tolerance`: a
// question with a blank or non-string text and a `null` question are left out, and a unit that
// is absent, blank or not a text gives no `unit` key. Total over `null` and unknown data.
function project(payload: NumericPayload | null): NumericContent {
  const questions = objectOf(payload)?.questions
  const kept: NumericContent['questions'] = []
  if (!Array.isArray(questions)) return { questions: kept }
  for (const question of questions) {
    const fields = objectOf(question)
    if (!fields) continue
    const { text, unit } = fields
    if (typeof text !== 'string' || isBlank(text)) continue
    kept.push(
      typeof unit === 'string' && !isBlank(unit) ? { text, unit } : { text },
    )
  }
  return { questions: kept }
}

// The row's text: the first non-blank line of the first question that is an object; empty when
// that text is blank or not a text. Never throws, never clamps (R4-S3).
function outlineText(payload: NumericPayload | null): string {
  const questions = objectOf(payload)?.questions
  if (!Array.isArray(questions)) return ''
  const first = questions.map(objectOf).find((question) => question !== null)
  return typeof first?.text === 'string' ? firstLine(first.text) : ''
}

// The questions of the content as the View reads them: a question that is not an object or
// holds no text counts as nothing usable and is skipped.
function questionsOf(content: unknown) {
  const questions = objectOf(content)?.questions
  if (!Array.isArray(questions)) return []
  return questions.flatMap((question) => {
    const fields = objectOf(question)
    if (!fields || typeof fields.text !== 'string') return []
    const unit =
      typeof fields.unit === 'string' && !isBlank(fields.unit)
        ? fields.unit
        : undefined
    return [{ text: fields.text, unit }]
  })
}

// The View of a numeric item (web-item-numeric R3): per question its text as the label of a
// text input, with the unit as a suffix after the input. The typed text is local, by question
// index and kept as typed, and nothing is sent: it has no controlled mode until the answer
// issue (#534), so it ignores `answer`, `onAnswer`, `disabled` and `errors`. A value whose
// question is gone is dropped during the render and does not come back. The native input
// announces itself, so it has no live region.
function NumericView({ content, lang }: ViewProps<NumericContent, unknown>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const questions = questionsOf(content)
  const [typed, setTyped] = useState<readonly string[]>([])

  // State derived from props is settled during the render, as React advises.
  const live = typed.slice(0, questions.length)
  if (live.length !== typed.length) setTyped(live)

  if (questions.length === 0) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  const type = (index: number, value: string) => {
    const next = [...live]
    while (next.length < index) next.push('')
    next[index] = value
    setTyped(next)
  }

  return (
    <div className={styles.view}>
      {questions.map((question, q) => {
        const inputId = `${base}-input-${q}`
        const textId = `${base}-text-${q}`
        const unitId = `${base}-unit-${q}`
        return (
          <div key={q} className={styles.question}>
            <label id={textId} htmlFor={inputId} className={styles.text}>
              <PlainText text={question.text} lang={lang || undefined} />
            </label>
            <div className={styles.row}>
              <InlineAnswerInput
                id={inputId}
                labelledBy={question.unit ? `${textId} ${unitId}` : textId}
                inputMode="text"
                tabularNumbers
                value={live[q] ?? ''}
                onChange={(value) => type(q, value)}
                lang={lang || undefined}
              />
              {question.unit && (
                <span
                  id={unitId}
                  className={styles.unit}
                  lang={lang || undefined}
                >
                  {question.unit}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const NUMERIC = catalogueRowOf('numeric')

export const numericEntry: ItemTypeEntry<
  NumericPayload,
  NumericContent,
  unknown
> = {
  code: NUMERIC.code,
  names: NUMERIC.names,
  icon: NUMERIC.icon,
  // No valid payload exists before a question is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({
    questions: [{ text: '', answer: '', tolerance: '0' }],
  }),
  outlineText,
  Editor: NumericEditor,
  project,
  View: NumericView,
}
