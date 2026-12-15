import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { InlineAnswerInput } from '../../ui/InlineAnswerInput'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { firstLine } from '../text'
import { GapFillEditor, type GapFillPayload } from './Editor'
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

// The student's view of a gap-fill item (web-content-items R11): the text as plain
// `pre-wrap` text and one input per gap, "Gap n". The typed values are local state by gap
// index and are sent nowhere (the teacher's preview); the pane mounts the View per item and
// per reset, so Discard, "Load saved version" and another item start empty (R11-S3, D22).
// A text with no gap and no visible text shows the muted line of an empty Theory text.
function GapFillView({ content, lang }: ViewProps<GapFillContent, unknown>) {
  const { t, i18n } = useTranslation()
  const [values, setValues] = useState<string[]>([])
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
  let gap = 0
  return (
    <p className={styles.text}>
      {content.segments.map((segment, index) => {
        if (segment.type === 'text') {
          return <Fragment key={index}>{segment.text}</Fragment>
        }
        const at = gap++
        return (
          <InlineAnswerInput
            key={index}
            label={t('items.gapFill.gapLabel', { number: at + 1 })}
            value={values[at] ?? ''}
            lang={lang}
            onChange={(value) =>
              setValues((current) => {
                const next = [...current]
                while (next.length < at) next.push('')
                next[at] = value
                return next
              })
            }
          />
        )
      })}
    </p>
  )
}

export const gapFillEntry: ItemTypeEntry<GapFillPayload, GapFillContent> = {
  code: 'gap-fill',
  names: {
    short: 'items.types.gapFill.short',
    full: 'items.types.gapFill.full',
    description: 'items.types.gapFill.description',
  },
  icon: 'tType',
  // No valid payload exists before a gap is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ segments: [] }),
  outlineText,
  Editor: GapFillEditor,
  project,
  View: GapFillView,
}
