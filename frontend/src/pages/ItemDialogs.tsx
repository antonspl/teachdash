import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { Dialog, DialogActions } from '../ui/Dialog'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { useRefocusAfterError, useSubmit } from './useSubmit'

// The plain delete confirmation of an item (R3-S14 to R3-S20): "Keep item" first and focused,
// the danger "Delete item" after it. The body is the position line, then the text. The
// dialog only sends; what follows an answer (the removal, the reload, the focus) is the
// page's, which closes the dialog by calling `onCancel` once it has the answer. A failure
// stays in the dialog, and the confirm button, disabled while busy, takes focus back.
export function DeleteItemDialog({
  heading,
  position,
  total,
  partTitle,
  opener,
  fallbackFocus,
  send,
  onCancel,
}: {
  heading: string
  position: number
  total: number
  partTitle: string
  opener: HTMLElement | null
  fallbackFocus?: RefObject<HTMLElement | null>
  send: () => Promise<void>
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const keep = useRef<HTMLButtonElement>(null)
  const confirm = useRef<HTMLButtonElement>(null)
  const { error, submitting, inFlight, run } = useSubmit()
  useRefocusAfterError(confirm, error, submitting)

  function onConfirm() {
    // Any failure shows `errors.generic`, as a failed add or move does (a 404 never gets here).
    void run(
      async () => {
        try {
          await send()
        } catch {
          throw new Error('The item request failed')
        }
      },
      () => false,
    )
  }

  return (
    <Dialog
      title={t('items.delete.title', { title: heading })}
      returnFocusTo={opener}
      fallbackFocus={fallbackFocus}
      initialFocus={keep}
      onCancel={() => {
        if (!inFlight.current) onCancel()
      }}
      onClose={onCancel}
      busy={submitting}
    >
      <Text>
        {t('items.editor.position', { position, total, part: partTitle })}
      </Text>
      <Text>{t('items.delete.body')}</Text>
      {error ? <StatusMessage tone="danger">{error}</StatusMessage> : null}
      <DialogActions>
        <Button
          ref={keep}
          variant="secondary"
          disabled={submitting}
          onClick={onCancel}
        >
          {t('items.delete.cancel')}
        </Button>
        <Button
          ref={confirm}
          variant="danger"
          busy={submitting}
          busyLabel={t('items.delete.confirming')}
          onClick={onConfirm}
        >
          {t('items.delete.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
