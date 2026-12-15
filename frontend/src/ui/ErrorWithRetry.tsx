import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import styles from './ErrorWithRetry.module.css'
import { StatusMessage } from './StatusMessage'

export function ErrorWithRetry({
  message,
  onRetry,
  retryVariant = 'primary',
  busy,
  retryRef,
  retryLabel,
}: {
  message: string
  onRetry: () => void
  retryVariant?: 'primary' | 'secondary'
  // A retry is pending: the error and the button stay, the button keeps its label and focus, is
  // aria-disabled (not native disabled, which drops focus to <body>) and ignores presses.
  busy?: boolean
  // For a page that puts focus back on the button after a failed retry.
  retryRef?: Ref<HTMLButtonElement>
  // A button that is not "Try again" (the "Reload" of a changed item).
  retryLabel?: string
}) {
  const { t } = useTranslation()
  return (
    <div className={styles.box}>
      <StatusMessage tone="danger">{message}</StatusMessage>
      <Button
        ref={retryRef}
        variant={retryVariant}
        ariaDisabled={busy}
        onClick={() => {
          if (!busy) onRetry()
        }}
      >
        {retryLabel ?? t('ui.tryAgain')}
      </Button>
    </div>
  )
}
