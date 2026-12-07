import type { ReactNode } from 'react'
import { AlertIcon, CheckIcon, InfoIcon } from './icons'
import styles from './StatusMessage.module.css'

export type StatusTone = 'neutral' | 'success' | 'danger'

const toneIcon = { neutral: InfoIcon, success: CheckIcon, danger: AlertIcon }

export function StatusMessage({
  tone,
  children,
}: {
  tone: StatusTone
  children: ReactNode
}) {
  const Icon = toneIcon[tone]
  return (
    <p
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`${styles.status} ${styles[tone]}`}
    >
      <Icon />
      <span>{children}</span>
    </p>
  )
}
