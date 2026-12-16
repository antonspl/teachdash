import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '../../ui/FieldError'
import { RightIcon, WrongIcon } from '../../ui/icons'
import { InlineAnswerInput } from '../../ui/InlineAnswerInput'
import type { AnswerResultProps, ItemTypeEntry, ViewProps } from '../registry'
import { catalogueRowOf } from '../catalogue'
import { firstLine } from '../text'
import { GapFillEditor, type GapFillPayload } from './Editor'
import { MAX_TYPED_ANSWER_LENGTH } from './limits'
import styles from './entry.module.css'

// The content of a gap-fill item for a student: the text segments and a gap with no answers
// (web-content-items R9-S3; the mirror of item-gap-fill R1-S8 and R1-S9).
export type GapFillContent = {
  segments: ({ type: 'text'; text: string } | { type: 'gap' })[]
}

function segmentsOf(payload: unknown): unknown[] {
  const segments =
    typeof payload === 'object' && payload !== null
      ? (payload as { segments?: unknown }).segments
      : undefined
  return Array.isArray(segments) ? segments : []
}

function typeOf(segment: unknown): unknown {
  return typeof segment === 'object' && segment !== null
    ? (segment as { type?: unknown }).type
    : undefined
}

// The row's text: the segments joined with each gap as `___`, then the first non-blank line;
// a corrupt payload or segment never throws (R11-S6).
function outlineText(payload: GapFillPayload | null): string {
  return firstLine(
    segmentsOf(payload)
      .map((segment) =>
        typeOf(segment) === 'gap'
          ? '___'
          : typeOf(segment) === 'text' &&
              typeof (segment as { text?: unknown }).text === 'string'
            ? (segment as { text: string }).text
            : '',
      )
      .join(''),
  )
}

function project(payload: GapFillPayload | null): GapFillContent {
  const segments: GapFillContent['segments'] = []
  for (const segment of segmentsOf(payload)) {
    if (typeOf(segment) === 'gap') {
      segments.push({ type: 'gap' })
    } else if (
      typeOf(segment) === 'text' &&
      typeof (segment as { text?: unknown }).text === 'string'
    ) {
      segments.push({ type: 'text', text: (segment as { text: string }).text })
    }
  }
  return { segments }
}

function gapCount(content: GapFillContent): number {
  const segments = Array.isArray(content?.segments) ? content.segments : []
  return segments.filter((segment) => typeOf(segment) === 'gap').length
}

// The answer as one string per gap: the first answers, then empty strings (extra answers are
// ignored; an element that is not a string is empty).
function fitted(answer: unknown, gaps: number): string[] {
  const given = Array.isArray(answer) ? answer : []
  return Array.from({ length: gaps }, (_, at) =>
    typeof given[at] === 'string' ? (given[at] as string) : '',
  )
}

function fitsAlready(answer: unknown, gaps: number): boolean {
  return (
    Array.isArray(answer) &&
    answer.length === gaps &&
    answer.every((value) => typeof value === 'string')
  )
}

// The student's view of a gap-fill item. Without `onAnswer` it is the teacher's preview
// (web-content-items R11): the text as plain `pre-wrap` text and one input per gap, "Gap n";
// the typed values are local state by gap index and are sent nowhere, since the pane mounts
// the View per item and per reset (R11-S3, D22). With `onAnswer` it is controlled by the
// answer frame (web-student-content R4-S2): the inputs show `answer` fitted to the gap count
// and keep no value of their own, a change reports the whole fitted array, and the fitted
// array is reported when the View mounts and when the gap count changes, so a send with
// nothing typed has "" for each gap. `errors` marks units by index and draws their messages
// under the text. A text with no gap and no visible text shows the muted line of an empty
// Theory text.
function GapFillView({
  content,
  lang,
  answer,
  onAnswer,
  disabled,
  errors,
}: ViewProps<GapFillContent, string[]>) {
  const { t, i18n } = useTranslation()
  const [values, setValues] = useState<string[]>([])
  const messageId = useId()
  const gaps = gapCount(content)
  const latest = useRef({ answer, onAnswer })
  useEffect(() => {
    latest.current = { answer, onAnswer }
  })
  const controlled = onAnswer !== undefined
  useEffect(() => {
    const { answer: current, onAnswer: report } = latest.current
    if (report && !fitsAlready(current, gaps)) report(fitted(current, gaps))
  }, [gaps, controlled])
  const blank = content.segments.every(
    (segment) => segment.type === 'text' && segment.text.trim() === '',
  )
  if (blank) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }
  const shown = controlled ? fitted(answer, gaps) : values
  const messages: { id: string; text: string }[][] = Array.from(
    { length: gaps },
    () => [],
  )
  if (controlled && errors) {
    const number = new Intl.NumberFormat(i18n.language)
    for (let at = 0; at < gaps; at += 1) {
      const codes = Array.isArray(errors[at]) ? errors[at] : []
      codes.forEach((code, order) => {
        const known = i18n.exists(`fieldErrors.${code}`)
        messages[at].push({
          id: `${messageId}-${at}-${order}`,
          text:
            code === 'TOO_LONG'
              ? t('items.gapFill.unitErrors.TOO_LONG', {
                  number: at + 1,
                  max: number.format(MAX_TYPED_ANSWER_LENGTH),
                })
              : t('items.gapFill.unitErrors.other', {
                  number: at + 1,
                  message: t(
                    known
                      ? `fieldErrors.${code}`
                      : 'fieldErrors.INVALID_FORMAT',
                  ),
                }),
        })
      })
    }
  }
  let gap = 0
  const text = (
    <p className={styles.text} lang={lang}>
      {content.segments.map((segment, index) => {
        if (segment.type === 'text') {
          return <Fragment key={index}>{segment.text}</Fragment>
        }
        const at = gap++
        const own = messages[at] ?? []
        return (
          <InlineAnswerInput
            key={index}
            label={t('items.gapFill.gapLabel', { number: at + 1 })}
            value={shown[at] ?? ''}
            lang={lang}
            disabled={controlled ? disabled : undefined}
            invalid={own.length > 0}
            describedBy={
              own.length > 0 ? own.map((m) => m.id).join(' ') : undefined
            }
            onChange={(value) => {
              if (onAnswer) {
                const next = fitted(answer, gaps)
                next[at] = value
                onAnswer(next)
                return
              }
              setValues((current) => {
                const next = [...current]
                while (next.length < at) next.push('')
                next[at] = value
                return next
              })
            }}
          />
        )
      })}
    </p>
  )
  const rows = messages.flat()
  if (rows.length === 0) return text
  return (
    <>
      {text}
      <div className={styles.messages}>
        {rows.map((message) => (
          <FieldError key={message.id} id={message.id}>
            {message.text}
          </FieldError>
        ))}
      </div>
    </>
  )
}

const MARKS = ['correct', 'wrong']

function isMarkList(value: unknown, gaps: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length === gaps &&
    value.every((mark) => typeof mark === 'string' && MARKS.includes(mark))
  )
}

function isAcceptedList(value: unknown, gaps: number): value is string[][] {
  return (
    Array.isArray(value) &&
    value.length === gaps &&
    value.every(
      (list) =>
        Array.isArray(list) && list.every((word) => typeof word === 'string'),
    )
  )
}

// Joins the right answers with the format of the content language; a malformed language
// (a RangeError) falls back to the UI language (web-student-content R5-S8).
function listOf(words: string[], lang: string, ui: string): string {
  try {
    return new Intl.ListFormat(lang, { type: 'disjunction' }).format(words)
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    return new Intl.ListFormat(ui, { type: 'disjunction' }).format(words)
  }
}

// A character no text holds, standing for the span of the right answers inside the sentence.
const SLOT = ''

// The per-gap result of a gap-fill answer (web-student-content R5-S2 to R5-S4, R5-S8): a row
// for each gap whatever the result is. Units that do not line up with the content, or an
// element of the wrong type, render nothing, so the page shows the item result alone.
function GapFillAnswerResult({
  content,
  answer,
  marks,
  acceptedAnswers,
  lang,
}: AnswerResultProps<GapFillContent, string[]>) {
  const { t, i18n } = useTranslation()
  const gaps = gapCount(content)
  if (
    !isMarkList(marks, gaps) ||
    !isAcceptedList(acceptedAnswers, gaps) ||
    !Array.isArray(answer) ||
    answer.length !== gaps ||
    !answer.every((value) => typeof value === 'string')
  ) {
    return null
  }
  const ui = i18n.resolvedLanguage ?? i18n.language
  // An empty `lang` means "no content language" (the results page when the course read
  // failed): no `lang` attribute, lists in the UI language.
  const own = lang === '' ? undefined : lang
  return (
    <ol className={styles.result} aria-label={t('items.gapFill.result.perGap')}>
      {marks.map((mark, at) => {
        const right = mark === 'correct'
        const sentence = right
          ? ''
          : t('items.gapFill.result.rightAnswer', { answers: SLOT })
        const [before, after = ''] = sentence.split(SLOT)
        return (
          <li key={at} className={styles.row}>
            <span className={right ? styles.rightMark : styles.wrongMark}>
              {right ? <RightIcon size="small" /> : <WrongIcon size="small" />}
            </span>
            <div className={styles.rowBody}>
              <span className={styles.visuallyHidden}>
                {t(
                  right
                    ? 'studentLesson.result.correct'
                    : 'studentLesson.result.wrong',
                )}
              </span>
              <span className={styles.gapName}>
                {t('items.gapFill.gapLabel', { number: at + 1 })}
              </span>
              {answer[at] !== '' && (
                <>
                  {' '}
                  <span lang={own} className={styles.sent}>
                    {answer[at]}
                  </span>
                </>
              )}
              {!right && (
                <p className={styles.rightAnswer}>
                  {before}
                  <span lang={own}>
                    {listOf(acceptedAnswers[at], own ?? ui, ui)}
                  </span>
                  {after}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

const GAP_FILL = catalogueRowOf('gap-fill')

export const gapFillEntry: ItemTypeEntry<
  GapFillPayload,
  GapFillContent,
  string[]
> = {
  code: GAP_FILL.code,
  names: GAP_FILL.names,
  icon: GAP_FILL.icon,
  // No valid payload exists before a gap is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ segments: [] }),
  outlineText,
  Editor: GapFillEditor,
  project,
  View: GapFillView,
  AnswerResult: GapFillAnswerResult,
}
