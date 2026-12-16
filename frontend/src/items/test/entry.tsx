import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChoiceInput } from '../../ui/Choice'
import { catalogueRowOf } from '../catalogue'
import { isBlank } from '../isBlank'
import { PlainText } from '../PlainText'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { firstLine } from '../text'
import { TestEditor, type TestPayload } from './Editor'
import styles from './entry.module.css'

// The content of a test item for a student: the questions in the stored order, each with its
// text, its kind and its options' texts, and no sign of which option is right (web-item-test
// R3-S4).
export type TestContent = {
  questions: { text: string; multiple: boolean; options: { text: string }[] }[]
}

const objectOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null

// The usable options of a question: texts that are not blank, an option that repeats an
// earlier text of the question left out (exact match). Total over unknown data.
function usableOptions(options: unknown): { text: string }[] {
  if (!Array.isArray(options)) return []
  const seen = new Set<string>()
  const kept: { text: string }[] = []
  for (const option of options) {
    const text = objectOf(option)?.text
    if (typeof text !== 'string' || isBlank(text) || seen.has(text)) continue
    seen.add(text)
    kept.push({ text })
  }
  return kept
}

// `{questions: [{text, multiple, options: [{text}]}]}` in the stored order, never shuffled and
// with no `correct`: a question with a blank or non-string text, a `null` question and a
// question left with no option are left out (D19). Total over `null` and unknown data.
function project(payload: TestPayload | null): TestContent {
  const questions = objectOf(payload)?.questions
  const kept: TestContent['questions'] = []
  if (!Array.isArray(questions)) return { questions: kept }
  for (const question of questions) {
    const fields = objectOf(question)
    if (!fields) continue
    const { text, multiple } = fields
    if (typeof text !== 'string' || isBlank(text)) continue
    const options = usableOptions(fields.options)
    if (options.length === 0) continue
    kept.push({ text, multiple: multiple === true, options })
  }
  return { questions: kept }
}

// The row's text: the first non-blank line of the first question that is an object; empty when
// that text is blank or not a text. Never throws, never clamps (R4-S3).
function outlineText(payload: TestPayload | null): string {
  const questions = objectOf(payload)?.questions
  if (!Array.isArray(questions)) return ''
  const first = questions.map(objectOf).find((question) => question !== null)
  return typeof first?.text === 'string' ? firstLine(first.text) : ''
}

// The questions of the content as the View reads them: a question that is not an object or
// holds no text, and an option with no text, count as nothing usable and are skipped.
function questionsOf(content: unknown) {
  const questions = objectOf(content)?.questions
  if (!Array.isArray(questions)) return []
  return questions.flatMap((question) => {
    const fields = objectOf(question)
    if (!fields || typeof fields.text !== 'string') return []
    const options = Array.isArray(fields.options)
      ? fields.options.map((option) => {
          const text = objectOf(option)?.text
          return typeof text === 'string' ? text : ''
        })
      : []
    return [{ text: fields.text, multiple: fields.multiple === true, options }]
  })
}

// The View of a test item (web-item-test R3): a fieldset per question with the question as its
// legend, a hint and a list of full-width label rows holding a native radio, or a checkbox when
// the question takes several answers. The state is local, the picks of a question in the order
// they were made by option index (a radio shows the last one), and nothing is sent: it has no
// controlled mode until the answer issue (#533), so it ignores `answer`, `onAnswer`,
// `disabled` and `errors`. A pick whose question or option is gone is dropped during the render,
// and does not come back. The native controls announce themselves, so it has no live region.
function TestView({ content, lang }: ViewProps<TestContent, unknown>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const questions = questionsOf(content)
  const [picks, setPicks] = useState<
    Readonly<Record<number, readonly number[]>>
  >({})

  // State derived from props is settled during the render, as React advises.
  const live: Record<number, readonly number[]> = {}
  for (const [key, list] of Object.entries(picks)) {
    const question = questions[Number(key)]
    const kept = question
      ? list.filter((option) => option < question.options.length)
      : []
    if (kept.length > 0) live[Number(key)] = kept
  }
  const changed =
    Object.keys(live).length !== Object.keys(picks).length ||
    Object.entries(live).some(
      ([key, list]) => list.length !== picks[Number(key)].length,
    )
  if (changed) setPicks(live)

  if (questions.length === 0) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  const choose = (question: number, option: number, many: boolean) => {
    const own = live[question] ?? []
    const next = !many
      ? [option]
      : own.includes(option)
        ? own.filter((other) => other !== option)
        : [...own, option]
    setPicks({ ...live, [question]: next })
  }

  return (
    <div className={styles.view}>
      {questions.map((question, q) => {
        const own = live[q] ?? []
        const hintId = `${base}-hint-${q}`
        return (
          <fieldset
            key={q}
            className={styles.question}
            aria-describedby={hintId}
          >
            <legend className={styles.legend}>
              <PlainText text={question.text} lang={lang || undefined} />
            </legend>
            <p
              id={hintId}
              className={styles.hint}
              lang={i18n.resolvedLanguage ?? i18n.language}
            >
              {t(
                question.multiple
                  ? 'items.test.view.hintMany'
                  : 'items.test.view.hintOne',
              )}
            </p>
            <ul className={styles.options}>
              {question.options.map((text, o) => (
                <li key={o}>
                  <label className={styles.row}>
                    <ChoiceInput
                      type={question.multiple ? 'checkbox' : 'radio'}
                      name={question.multiple ? undefined : `${base}-${q}`}
                      checked={
                        question.multiple
                          ? own.includes(o)
                          : own[own.length - 1] === o
                      }
                      onChange={() => choose(q, o, question.multiple)}
                    />
                    <PlainText text={text} lang={lang || undefined} />
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )
      })}
    </div>
  )
}

const TEST = catalogueRowOf('test')

export const testEntry: ItemTypeEntry<TestPayload, TestContent, unknown> = {
  code: TEST.code,
  names: TEST.names,
  icon: TEST.icon,
  // No valid payload exists before a question is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({
    questions: [
      {
        text: '',
        multiple: false,
        options: [
          { text: '', correct: false },
          { text: '', correct: false },
        ],
      },
    ],
  }),
  outlineText,
  Editor: TestEditor,
  project,
  View: TestView,
}
