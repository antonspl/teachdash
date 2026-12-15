import { AlertIcon } from './icons'
import styles from './Field.module.css'

// The list of messages under a control: one row per message in the look of `FieldError` (the
// alert icon, the danger text), `--space-adjacent` apart. A list, not a live region: no `role`,
// so a message is read once, when the control is focused (accessibility.md, Error handling).
// `id` is what the control's `aria-describedby` names; nothing is rendered for no message.
export function FieldErrors({
  id,
  messages,
}: {
  id: string
  messages: readonly string[]
}) {
  if (messages.length === 0) return null
  return (
    <ul id={id} className={styles.errorList}>
      {messages.map((message, index) => (
        <li key={index} className={styles.error}>
          <AlertIcon size="small" />
          {message}
        </li>
      ))}
    </ul>
  )
}
