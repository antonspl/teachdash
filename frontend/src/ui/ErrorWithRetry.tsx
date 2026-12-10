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
}: {
  message: string
  onRetry: () => void
  retryVariant?: 'primary' | 'secondary'
  // A retry is pending: the error and the button stay, the button is busy.
  busy?: boolean
  // For a page that puts focus back on the button after a failed retry.
  retryRef?: Ref<HTMLButtonElement>
}) {
  const { t } = useTranslation()
  return (
    <div className={styles.box}>
      <StatusMessage tone="danger">{message}</StatusMessage>
      <Button
        ref={retryRef}
        variant={retryVariant}
        busy={busy}
        onClick={onRetry}
      >
        {t('ui.tryAgain')}
      </Button>
    </div>
  )
}
