import { useId, type Ref } from 'react'
import styles from './Field.module.css'
import { FieldError } from './FieldError'

// A labelled native multi-line field in the look of the other fields: `rows` visible lines,
// resized vertically only, no `maxLength` (a limit would cut a pasted text without a word; the
// backend reports a text that is too long). The page adds no key handler: Enter and Tab stay
// native.
export function TextArea({
  label,
  value,
  onChange,
  rows = 12,
  lang,
  error,
  textareaRef,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  // The language of the text when it is content, not UI (the course language).
  lang?: string
  error?: string
  textareaRef?: Ref<HTMLTextAreaElement>
}) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <textarea
        ref={textareaRef}
        id={id}
        className={`${styles.input} ${styles.textarea} ${error ? styles.invalid : ''}`}
        rows={rows}
        value={value}
        lang={lang}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  )
}
