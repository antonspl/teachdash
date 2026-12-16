import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { InlineSelect } from '../../ui/InlineSelect'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { catalogueRowOf } from '../catalogue'
import { outlineText, segmentsOf, typeOf } from '../segments'
import { DropdownEditor, type DropdownPayload } from './Editor'
import styles from './entry.module.css'

// The content of a dropdown item for a student: the text segments and, for each gap, its
// options in the stored order and no mark of the right one (web-item-dropdown R3-S3; the mirror
// of item-dropdown R1-S8 and R1-S9).
export type DropdownContent = {
  segments: (
    { type: 'text'; text: string } | { type: 'gap'; options: string[] }
  )[]
}

function project(payload: DropdownPayload | null): DropdownContent {
  const segments: DropdownContent['segments'] = []
  for (const segment of segmentsOf(payload)) {
    if (typeOf(segment) === 'gap') {
      const options = (segment as { options?: unknown }).options
      segments.push({
        type: 'gap',
        options: Array.isArray(options)
          ? options.filter(
              (option): option is string => typeof option === 'string',
            )
          : [],
      })
    } else if (
      typeOf(segment) === 'text' &&
      typeof (segment as { text?: unknown }).text === 'string'
    ) {
      segments.push({ type: 'text', text: (segment as { text: string }).text })
    }
  }
  return { segments }
}

// The student's view of a dropdown item (web-item-dropdown R3 and R4): the text as plain
// `pre-wrap` text and one select per gap, "Gap n". The picks are local state by gap index and
// are sent nowhere; the pane and the pages mount the View per item and per reset. A pick whose
// index no option of its gap has counts as "Choose". The View ignores `answer`, `onAnswer`,
// `disabled` and `errors` until the answer issue (#531). A text with no gap and no visible
// text shows the muted line of an empty Theory text.
function DropdownView({ content, lang }: ViewProps<DropdownContent, string[]>) {
  const { t, i18n } = useTranslation()
  const [picked, setPicked] = useState<string[]>([])
  const segments = Array.isArray(content?.segments) ? content.segments : []
  const blank = segments.every(
    (segment) => segment.type === 'text' && segment.text.trim() === '',
  )
  if (blank) {
    const ui = i18n.resolvedLanguage ?? i18n.language
    return (
      <p className={styles.empty} lang={ui}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }
  const ui = i18n.resolvedLanguage ?? i18n.language
  let gap = 0
  return (
    <p className={styles.text} lang={lang || undefined}>
      {segments.map((segment, index) => {
        if (segment.type === 'text') {
          return <Fragment key={index}>{segment.text}</Fragment>
        }
        const at = gap++
        const options = Array.isArray(segment.options) ? segment.options : []
        const own = picked[at] ?? ''
        const value =
          own !== '' && Number(own) < options.length && Number(own) >= 0
            ? own
            : ''
        return (
          <InlineSelect
            key={index}
            label={t('items.gapFill.gapLabel', { number: at + 1 })}
            value={value}
            options={options}
            placeholder={t('items.dropdown.choose')}
            lang={lang || undefined}
            placeholderLang={ui}
            onChange={(next) =>
              setPicked((current) => {
                const copy = [...current]
                while (copy.length < at) copy.push('')
                copy[at] = next
                return copy
              })
            }
          />
        )
      })}
    </p>
  )
}

const DROPDOWN = catalogueRowOf('dropdown')

export const dropdownEntry: ItemTypeEntry<
  DropdownPayload,
  DropdownContent,
  string[]
> = {
  code: DROPDOWN.code,
  names: DROPDOWN.names,
  icon: DROPDOWN.icon,
  // No valid payload exists before a gap is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ segments: [] }),
  outlineText,
  Editor: DropdownEditor,
  project,
  View: DropdownView,
}
