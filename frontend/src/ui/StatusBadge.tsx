import type { ReactNode } from 'react'
import type { StatusTone } from './StatusMessage'
import styles from './StatusBadge.module.css'
import { icons, type IconName } from './icons'

export function StatusBadge({
  tone,
  icon,
  children,
}: {
  tone: StatusTone
  icon: IconName
  children: ReactNode
}) {
  const Icon = icons[icon]
  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      <Icon size="small" />
      {children}
    </span>
  )
}
