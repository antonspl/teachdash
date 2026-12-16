import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { Dialog, DialogActions } from '../../ui/Dialog'
import { Text } from '../../ui/Text'

// "Remove question n?" (web-item-test R1-S11): asked before a question and its options go.
// "Keep question" comes first and takes focus, the danger "Remove question" second. "Keep
// question", Escape and the close button call `onCancel`, and the dialog gives the focus back
// to `opener`, the button that opened it. Nothing is sent: the Editor removes the question
// itself on `onConfirm`. When the opener is gone or disabled by then (a resync shrank the list),
// `fallbackFocus` gets the focus, so it never falls to the page.
export function RemoveQuestionDialog({
  number,
  opener,
  fallbackFocus,
  onCancel,
  onConfirm,
}: {
  number: string
  opener: HTMLElement | null
  fallbackFocus: RefObject<HTMLElement | null>
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  const keep = useRef<HTMLButtonElement>(null)
  return (
    <Dialog
      title={t('items.test.removeDialog.title', { number })}
      returnFocusTo={opener}
      fallbackFocus={fallbackFocus}
      initialFocus={keep}
      onCancel={onCancel}
      onClose={onCancel}
    >
      <Text>{t('items.test.removeDialog.body')}</Text>
      <DialogActions>
        <Button ref={keep} variant="secondary" onClick={onCancel}>
          {t('items.test.removeDialog.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {t('items.test.removeDialog.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
