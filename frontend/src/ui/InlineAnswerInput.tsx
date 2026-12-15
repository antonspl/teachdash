import styles from './InlineAnswerInput.module.css'

// A short input standing inside a line of text: a gap of the student preview and, later, of
// the homework (design-code.md, Homework). `--answer-width` wide and `--control-height` high.
// It holds what is typed in its own state of the caller; nothing is sent. Spell checking and
// autocorrect are off, since a red squiggle or a corrected word would reveal or change an
// answer; a gap answer is not personal data, so it takes no autocomplete token.
export function InlineAnswerInput({
  label,
  value,
  onChange,
  lang,
  disabled,
  invalid,
  describedBy,
}: {
  // The accessible name, for example "Gap 1".
  label: string
  value: string
  onChange: (value: string) => void
  // The language of the answer (the course language).
  lang?: string
  disabled?: boolean
  // The strong danger border (it moves no text) and `aria-invalid`.
  invalid?: boolean
  // The id of the message that describes the input (`aria-describedby`).
  describedBy?: string
}) {
  return (
    <input
      type="text"
      className={invalid ? `${styles.input} ${styles.invalid}` : styles.input}
      aria-label={label}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={describedBy}
      value={value}
      lang={lang}
      disabled={disabled}
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}
