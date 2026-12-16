import { useId, type ReactNode, type Ref } from 'react'
import styles from './Field.module.css'
import { FieldError } from './FieldError'

export type TextInputProps = {
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'password'
  autoComplete?: string
  error?: string
  required?: boolean
  disabled?: boolean
  // Keeps focus and the value but refuses typing, for a form whose request is running.
  readOnly?: boolean
  // Turns off spell checking, for an email address.
  spellCheck?: boolean
  // Marks the field invalid with a message shown elsewhere, and the id of that message.
  invalid?: boolean
  describedBy?: string
  // Extra control shown beside the input (used by PasswordInput).
  adornment?: ReactNode
  // Lets a form move the focus to the input.
  inputRef?: Ref<HTMLInputElement>
  // The language of the typed text when it is content, not UI (an item title).
  lang?: string
  // Drops the bottom margin, for a field whose parent spaces it with a gap.
  flush?: boolean
}

export function TextInput({
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  error,
  required,
  disabled,
  readOnly,
  spellCheck,
  invalid,
  describedBy,
  adornment,
  inputRef,
  lang,
  flush,
}: TextInputProps) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className={flush ? `${styles.field} ${styles.flush}` : styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.row}>
        <input
          ref={inputRef}
          id={id}
          className={`${styles.input} ${error || invalid ? styles.invalid : ''}`}
          type={type}
          value={value}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          spellCheck={spellCheck}
          lang={lang}
          aria-invalid={error || invalid ? true : undefined}
          aria-describedby={
            [error ? errorId : undefined, describedBy]
              .filter(Boolean)
              .join(' ') || undefined
          }
          onChange={(event) => onChange(event.target.value)}
        />
        {adornment}
      </div>
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  )
}
