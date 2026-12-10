import type { ReactNode } from 'react'
import { AlertIcon, CheckIcon, InfoIcon } from './icons'
import styles from './StatusMessage.module.css'

export type StatusTone = 'neutral' | 'success' | 'danger'

const toneIcon = { neutral: InfoIcon, success: CheckIcon, danger: AlertIcon }

export function StatusMessage({
  tone,
  id,
  children,
}: {
  tone: StatusTone
  // For a field that names the message in `aria-describedby`.
  id?: string
  children: ReactNode
}) {
  const Icon = toneIcon[tone]
  return (
    <p
      id={id}
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`${styles.status} ${styles[tone]}`}
    >
      <Icon />
      <span>{children}</span>
    </p>
  )
}
