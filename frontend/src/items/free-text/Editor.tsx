import { useEffect, useMemo, useRef, useState, type FocusEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import type { EditorProps } from '../registry'
import { cleanLimit, emittedLimit, MAX_LIMIT, MIN_LIMIT } from './limits'
import {
  freeTextErrors,
  freeTextMessages,
  type Message,
  type Snapshot,
} from './messages'
import styles from './Editor.module.css'

export type FreeTextPayload = {
  prompt: unknown
  minLength?: unknown
  maxLength?: unknown
}

// The three fields as typed (all strings).
type Fields = { prompt: string; minLength: string; maxLength: string }
type LimitField = 'minLength' | 'maxLength'

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

// A limit of a payload as the field shows it: a number as its decimal text, a string as it is
// (a raw string the check will refuse), anything else (missing, `null`) empty.
function limitText(value: unknown): string {
  if (typeof value === 'number') return String(value)
  return typeof value === 'string' ? value : ''
}

// The fields of a payload: a non-string prompt counts as empty.
function fieldsFrom(payload: FreeTextPayload | null | undefined): Fields {
  const { prompt, minLength, maxLength } = objectOf(payload)
  return {
    prompt: typeof prompt === 'string' ? prompt : '',
    minLength: limitText(minLength),
    maxLength: limitText(maxLength),
  }
}

// What the fields emit (design.md decision 2): the prompt as typed, a limit key only when its
// text is not blank, the value a number when all digits and the cleaned text otherwise.
function emittedOf({ prompt, minLength, maxLength }: Fields): FreeTextPayload {
  const min = emittedLimit(minLength)
  const max = emittedLimit(maxLength)
  return {
    prompt,
    ...(min === undefined ? {} : { minLength: min }),
    ...(max === undefined ? {} : { maxLength: max }),
  }
}

// What Save would send, as the texts the check reads.
const snapshotOf = ({ prompt, minLength, maxLength }: Fields): Snapshot => ({
  prompt,
  minLength: cleanLimit(minLength),
  maxLength: cleanLimit(maxLength),
})

const NO_MESSAGES: Partial<Record<keyof Fields, string>> = {}

// The Written answer Editor: the Task (Markdown prompt) in a text area and two optional limit
// inputs (web-item-free-text R1). It holds the three texts itself and emits
// `{prompt, minLength?, maxLength?}` on each change, never on mount; the texts are re-derived
// from the payload only when it no longer matches them by their emitted form (Discard, "Load
// saved version"), so `007`, the caret and the focus stay. The registered check validates the
// payload Save would send; the messages are built once, when the errors arrive, from the
// snapshot of the Save press (R2).
export function FreeTextEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<FreeTextPayload>) {
  const { t, i18n } = useTranslation()
  const [fields, setFields] = useState(() => fieldsFrom(payload))
  // Resync during the render, as React advises for state derived from a prop.
  const derived = fieldsFrom(payload)
  if (!jsonEqual(emittedOf(derived), emittedOf(fields))) setFields(derived)

  const latest = useRef(fields)
  const snapshot = useRef<Snapshot | undefined>(undefined)
  useEffect(() => {
    latest.current = fields
  })
  useEffect(() => {
    registerCheck(() => {
      // what Save would send, whether or not a blur has trimmed the fields yet
      snapshot.current = snapshotOf(latest.current)
      return freeTextErrors(snapshot.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])

  const inputs = useRef<Record<LimitField, HTMLInputElement | null>>({
    minLength: null,
    maxLength: null,
  })

  // Built once per set of errors (and UI language); a later edit changes nothing (R2-S6). A
  // code with no message of its own and none of `fieldErrors` shows nothing.
  const shown = useMemo(() => {
    if (Object.keys(errors).length === 0) return NO_MESSAGES
    const text = (message: Message | undefined) =>
      message === undefined || !i18n.exists(message.key)
        ? undefined
        : t(message.key, message.values)
    // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
    const pressed = snapshot.current ?? snapshotOf(latest.current)
    const placed = freeTextMessages(errors, pressed)
    return {
      prompt: text(placed.prompt),
      minLength: text(placed.minLength),
      maxLength: text(placed.maxLength),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors, i18n.language])

  function change(next: Fields) {
    latest.current = next
    setFields(next)
    onChange(emittedOf(next))
  }

  // Blur shows a limit with its outer whitespace off. A trim alone emits nothing, because the
  // emitted form trims anyway.
  function trimOnBlur(event: FocusEvent) {
    for (const field of ['minLength', 'maxLength'] as const) {
      if (inputs.current[field] !== event.target) continue
      const cleaned = cleanLimit(latest.current[field])
      if (cleaned === latest.current[field]) return
      const next = { ...latest.current, [field]: cleaned }
      latest.current = next
      setFields(next)
    }
  }

  return (
    <div className={styles.editor}>
      <TextArea
        flush
        rows={6}
        label={t('items.freeText.promptLabel')}
        value={fields.prompt}
        lang={lang}
        error={shown.prompt}
        onChange={(prompt) => change({ ...fields, prompt })}
      />
      <div className={styles.fields} onBlur={trimOnBlur}>
        <div className={styles.grid}>
          {(['minLength', 'maxLength'] as const).map((field) => (
            <TextInput
              key={field}
              flush
              label={t(
                field === 'minLength'
                  ? 'items.freeText.minLabel'
                  : 'items.freeText.maxLabel',
              )}
              hint={t(
                field === 'minLength'
                  ? 'items.freeText.minHint'
                  : 'items.freeText.maxHint',
                { min: MIN_LIMIT, max: MAX_LIMIT },
              )}
              value={fields[field]}
              inputMode="numeric"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              inputRef={(element) => {
                inputs.current[field] = element
              }}
              error={shown[field]}
              onChange={(value) => change({ ...fields, [field]: value })}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
