import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { Dialog, DialogActions } from '../../ui/Dialog'
import { Text } from '../../ui/Text'

// "Remove entry n?" (web-item-reorder R2): asked before an entry and its units go. "Keep entry"
// comes first and takes focus, the danger "Remove entry" second. "Keep entry", Escape and the
// close button call `onCancel`, and the dialog gives the focus back to `opener`, the button that
// opened it. Nothing is sent: the Editor removes the entry itself on `onConfirm`. When the opener
// is gone or disabled by then (a resync shrank the list), `fallbackFocus` gets the focus, so it
// never falls to the page. The fourth copy of the remove dialog of the test, numeric and
// true-false editors, with its own body (D1); #753 extracts them.
export function RemoveEntryDialog({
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
      title={t('items.reorder.removeDialog.title', { number })}
      returnFocusTo={opener}
      fallbackFocus={fallbackFocus}
      initialFocus={keep}
      onCancel={onCancel}
      onClose={onCancel}
    >
      <Text>{t('items.reorder.removeDialog.body', { number })}</Text>
      <DialogActions>
        <Button ref={keep} variant="secondary" onClick={onCancel}>
          {t('items.reorder.removeDialog.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {t('items.reorder.removeDialog.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
