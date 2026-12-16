import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldErrors } from '../../ui/FieldErrors'
import { TextArea } from '../../ui/TextArea'
import type { EditorProps } from '../registry'
import { jsonEqual } from '../../pages/useItemDraft'
import { parseGapMarkup, toMarkup } from '../gapFill/markup'
import { segmentsOf, typeOf } from '../segments'
import {
  MAX_GAPS,
  MAX_OPTION_LENGTH,
  MAX_OPTIONS,
  MAX_TEXT_LENGTH,
  MIN_OPTIONS,
} from './limits'
import {
  STAR_CODES,
  SYNTAX_CODES,
  dropdownMessages,
  optionErrors,
  snapshotOf,
  type Snapshot,
} from './messages'

export type DropdownPayload = { segments: unknown[] }

const FORM = 'dropdown'

// The dropdown Editor: one text area of gap markup in the dropdown form `[is/was*/are]`
// (web-item-dropdown R1). It holds the text itself and emits the parsed segments on each
// change, never on mount; the text is re-derived from the payload only when the payload no
// longer matches what the text parses to (Discard, "Load saved version"), so the caret and the
// spacing stay (R1-S4, R1-S5). The registered check validates the payload Save would send; the
// messages are built once, when the errors arrive, from the snapshot of the Save press (R2).
export function DropdownEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<DropdownPayload>) {
  const { t, i18n } = useTranslation()
  const listId = useId()
  const [text, setText] = useState(() => toMarkup(payload, FORM))
  // Resync during the render, as React advises for state derived from a prop.
  const parsed = parseGapMarkup(text, FORM).segments
  if (!jsonEqual(segmentsOf(payload), parsed)) {
    const derived = toMarkup(payload, FORM)
    if (derived !== text) setText(derived)
  }

  const latest = useRef({ text, payload })
  const snapshot = useRef<Snapshot | undefined>(undefined)
  useEffect(() => {
    latest.current = { text, payload }
  })
  useEffect(() => {
    registerCheck(() => {
      const { text: pressed, payload: carried } = latest.current
      const segments = segmentsOf(carried)
      snapshot.current = snapshotOf(pressed, segments)
      const found: Record<string, string[]> = {}
      const codes = snapshot.current.errors
        .map((error) => error.code)
        .filter(
          (code) => SYNTAX_CODES.includes(code) || STAR_CODES.includes(code),
        )
      if (codes.length > 0) found['payload.segments'] = [...new Set(codes)]
      Object.assign(found, optionErrors(segments))
      return Object.keys(found).length > 0 ? found : null
    })
    return () => registerCheck(null)
  }, [registerCheck])

  // Built once per set of errors (and UI language); a later edit changes nothing (R2-S8). A
  // code with no message of its own and none of `fieldErrors` shows nothing.
  const shown = useMemo(() => {
    if (Object.keys(errors).length === 0) return []
    // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
    const taken = snapshot.current ?? snapshotOf(text, segmentsOf(payload))
    const number = new Intl.NumberFormat(i18n.language)
    return dropdownMessages(errors, taken).flatMap(({ key, values }) => {
      if (!i18n.exists(key)) return []
      const formatted = { ...values }
      for (const name of ['number', 'max', 'min']) {
        if (formatted[name] !== undefined) {
          formatted[name] = number.format(Number(formatted[name]))
        }
      }
      return [t(key, formatted)]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors, i18n.language])

  const count = parsed.filter((segment) => typeOf(segment) === 'gap').length
  const format = new Intl.NumberFormat(i18n.language)

  return (
    <TextArea
      label={t('items.dropdown.label')}
      hint={t('items.dropdown.hint')}
      limits={t('items.dropdown.limits', {
        count: format.format(count),
        max: format.format(MAX_GAPS),
        min: format.format(MIN_OPTIONS),
        maxOptions: format.format(MAX_OPTIONS),
        length: format.format(MAX_OPTION_LENGTH),
        text: format.format(MAX_TEXT_LENGTH),
      })}
      value={text}
      lang={lang}
      invalid={shown.length > 0}
      describedBy={shown.length > 0 ? listId : undefined}
      onChange={(next) => {
        setText(next)
        onChange({ segments: parseGapMarkup(next, FORM).segments })
      }}
    >
      <FieldErrors id={listId} messages={shown} />
    </TextArea>
  )
}
