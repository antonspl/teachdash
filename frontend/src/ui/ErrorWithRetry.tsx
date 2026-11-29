import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import styles from './ErrorWithRetry.module.css'
import { StatusMessage } from './StatusMessage'

export function ErrorWithRetry({
  message,
  onRetry,
  retryVariant = 'primary',
}: {
  message: string
  onRetry: () => void
  retryVariant?: 'primary' | 'secondary'
}) {
  const { t } = useTranslation()
  return (
    <div className={styles.box}>
      <StatusMessage tone="danger">{message}</StatusMessage>
      <Button variant={retryVariant} onClick={onRetry}>
        {t('ui.tryAgain')}
      </Button>
    </div>
  )
}
