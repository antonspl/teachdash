import i18n from '../../i18n'
import { Content } from '../../ui/Content'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { firstLine, payloadText } from '../text'

// The payload of a theory item: Markdown with `$…$` formulas (items R5). A student sees it
// unchanged (student-content R3).
export type TheoryPayload = { text: string }

// Placeholder until group 2 of #119 builds the textarea: it takes the props of
// `EditorProps<TheoryPayload>` and renders nothing yet.
function TheoryEditor() {
  return null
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
