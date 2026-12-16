import { useId, type ReactNode, type Ref } from 'react'
import styles from './Field.module.css'
import { FieldError } from './FieldError'

// A labelled native multi-line field in the look of the other fields: `rows` visible lines,
// resized vertically only, no `maxLength` (a limit would cut a pasted text without a word; the
// backend reports a text that is too long). The page adds no key handler: Enter and Tab stay
// native. A `hint` stands under the control; `invalid` and `describedBy` mark it with messages
// shown elsewhere (a `FieldErrors` list, given as `children`, which stands under the hint).
export function TextArea({
  label,
  value,
  onChange,
  rows = 12,
  lang,
  error,
  hint,
  limits,
  invalid,
  describedBy,
  textareaRef,
  flush,
  hideLabel,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  // The language of the text when it is content, not UI (the course language).
  lang?: string
  error?: string
  hint?: string
  // The limits of the text, a muted line under the hint; always part of the description.
  limits?: string
  // Marks the field invalid with messages shown elsewhere, and the id of those messages.
  invalid?: boolean
  describedBy?: string
  textareaRef?: Ref<HTMLTextAreaElement>
  // Drops the bottom margin, for a field whose parent spaces it with a gap.
  flush?: boolean
  // Keeps the label for assistive technology but hides it visually.
  hideLabel?: boolean
  children?: ReactNode
}) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const limitsId = `${id}-limits`
  const marked = Boolean(error) || invalid === true
  const described = [
    error ? errorId : undefined,
    hint ? hintId : undefined,
    limits ? limitsId : undefined,
    describedBy,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div className={flush ? `${styles.field} ${styles.flush}` : styles.field}>
      <label
        htmlFor={id}
        className={`${styles.label} ${hideLabel ? styles.visuallyHidden : ''}`}
      >
        {label}
      </label>
      <textarea
        ref={textareaRef}
        id={id}
        className={`${styles.input} ${styles.textarea} ${marked ? styles.invalid : ''}`}
        rows={rows}
        value={value}
        lang={lang}
        aria-invalid={marked ? true : undefined}
        aria-describedby={described || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {limits ? (
        <p id={limitsId} className={`${styles.hint} ${styles.limits}`}>
          {limits}
        </p>
      ) : null}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
      {children}
    </div>
  )
}
