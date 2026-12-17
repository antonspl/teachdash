import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { Dialog, DialogActions } from '../../ui/Dialog'
import { Text } from '../../ui/Text'

// "Remove statement n?" (web-item-true-false R2): asked before a statement and its answer go.
// "Keep statement" comes first and takes focus, the danger "Remove statement" second. "Keep
// statement", Escape and the close button call `onCancel`, and the dialog gives the focus back
// to `opener`, the button that opened it. Nothing is sent: the Editor removes the statement
// itself on `onConfirm`. When the opener is gone or disabled by then (a resync shrank the list),
// `fallbackFocus` gets the focus, so it never falls to the page. The third copy of the dialog
// of the test and numeric editors, with its own body (D21); #753 extracts them.
export function RemoveStatementDialog({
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
      title={t('items.trueFalse.removeDialog.title', { number })}
      returnFocusTo={opener}
      fallbackFocus={fallbackFocus}
      initialFocus={keep}
      onCancel={onCancel}
      onClose={onCancel}
    >
      <Text>{t('items.trueFalse.removeDialog.body', { number })}</Text>
      <DialogActions>
        <Button ref={keep} variant="secondary" onClick={onCancel}>
          {t('items.trueFalse.removeDialog.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {t('items.trueFalse.removeDialog.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
