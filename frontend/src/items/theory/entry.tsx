import { useTranslation } from 'react-i18next'
import i18n from '../../i18n'
import { Content } from '../../ui/Content'
import { TextArea } from '../../ui/TextArea'
import type { EditorProps, ItemTypeEntry, ViewProps } from '../registry'
import { firstLine, payloadText } from '../text'

// The payload of a theory item: Markdown with `$…$` formulas (items R5). A student sees it
// unchanged (student-content R3).
export type TheoryPayload = { text: string }

// The Theory editor: the Markdown text in a plain textarea "Text" of 12 rows, in the content
// language (web-content-items R7-S10). Nothing is checked on the client (M18): an error at
// `payload.text` comes from the backend and shows at the textarea, the message of its first
// code being the editor's own ("Enter the text.") or else the shared field message; a code
// with neither marks nothing, so the footer banner shows it (R7-S11, R7-S13).
function TheoryEditor({
  payload,
  onChange,
  errors,
  lang,
}: EditorProps<TheoryPayload>) {
  const { t, i18n } = useTranslation()
  const code = errors['payload.text']?.[0]
  const messageKey =
    code === undefined
      ? undefined
      : [`items.theory.errors.${code}`, `fieldErrors.${code}`].find((key) =>
          i18n.exists(key),
        )
  return (
    <TextArea
      label={t('items.theory.textLabel')}
      value={payloadText(payload) ?? ''}
      lang={lang}
      error={messageKey === undefined ? undefined : t(messageKey)}
      onChange={(text) => onChange({ ...payload, text })}
    />
  )
}

// Placeholder until group 6 of #119 adds the line for a blank text.
function TheoryView({ content, lang }: ViewProps<TheoryPayload, unknown>) {
  return <Content text={content.text} lang={lang} headingLevel={4} />
}

export const theoryEntry: ItemTypeEntry<TheoryPayload, TheoryPayload> = {
  code: 'theory',
  names: {
    short: 'items.types.theory.short',
    full: 'items.types.theory.full',
    description: 'items.types.theory.description',
  },
  icon: 'tTheory',
  // The starting text is in the UI language whatever the content language is (M7, R2-S13).
  initialPayload: () => ({ text: i18n.t('items.placeholder.theory') }),
  outlineText: (payload) => firstLine(payloadText(payload)),
  Editor: TheoryEditor,
  project: (payload) => payload,
  View: TheoryView,
}
