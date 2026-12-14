import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { Dialog, DialogActions } from '../ui/Dialog'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { DeleteImpactLine } from './DeleteImpactLine'
import { useDeleteImpact, type DeleteImpactRead } from './useDeleteImpact'
import { useRefocusAfterError, useSubmit } from './useSubmit'

// The delete confirmation of an item (R3-S14 to R3-S20): "Keep item" first and focused, the
// danger "Delete item" after it. The body is the position line, the text, then the line of
// the affected students, read with `read` when the dialog opens (web-content-structure R13);
// the count never blocks the delete, and its 404 calls `onGone`. The dialog only sends; what
// follows an answer (the removal, the reload, the focus) is the page's, which closes the
// dialog once it has the answer. A failure stays in the dialog, and the confirm button,
// disabled while busy, takes focus back.
export function DeleteItemDialog({
  heading,
  position,
  total,
  partTitle,
  opener,
  fallbackFocus,
  read,
  send,
  onCancel,
  onGone,
}: {
  heading: string
  position: number
  total: number
  partTitle: string
  opener: HTMLElement | null
  fallbackFocus?: RefObject<HTMLElement | null>
  read: DeleteImpactRead
  // Resolves once the page has the delete's answer and closes the dialog, or with 'ignored'
  // at once when another item or part request holds the page and nothing was sent.
  send: () => Promise<'ignored' | void>
  onCancel: () => void
  // The count answered 404: the item is gone, and the page runs its gone path.
  onGone: () => void
}) {
  const { t } = useTranslation()
  const keep = useRef<HTMLButtonElement>(null)
  const confirm = useRef<HTMLButtonElement>(null)
  const { error, submitting, inFlight, run } = useSubmit()
  const count = useDeleteImpact(read, onGone)
  useRefocusAfterError(confirm, error, submitting)

  async function onConfirm() {
    if (inFlight.current) {
      return
    }
    // The count's answer waits while the delete runs. The page closes the dialog on the
    // delete's success or 404 and the answer goes with it; when the delete failed or the
    // page ignored the press, the dialog stays open and the answer shows (or its 404 runs
    // `onGone`), so the line never stays on "Counting students…".
    let closes = false
    count.hold()
    // Any failure shows `errors.generic`, as a failed add or move does (a 404 never gets here).
    await run(
      async () => {
        try {
          closes = (await send()) !== 'ignored'
        } catch {
          throw new Error('The item request failed')
        }
      },
      () => false,
    )
    if (!closes) {
      count.release()
    }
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
      <DeleteImpactLine impact={count.impact} pluralKey="items.delete.impact" />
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
          onClick={() => void onConfirm()}
        >
          {t('items.delete.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

// "Discard changes?" (web-content-items R8-S10 to R8-S12): asked before the unsaved changes
// of the open item are dropped. "Keep editing" comes first and takes focus, the danger
// "Discard changes" second. "Keep editing", Escape and the close button call `onCancel`, and
// focus goes back to `opener`, or to `fallbackFocus` when the opener has left the page (the
// window crossed 64rem). No request is sent: what "Discard changes" drops and where focus
// goes then is the page's (`onConfirm`).
export function DiscardChangesDialog({
  opener,
  fallbackFocus,
  onCancel,
  onConfirm,
}: {
  opener: HTMLElement | null
  fallbackFocus?: RefObject<HTMLElement | null>
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  const keep = useRef<HTMLButtonElement>(null)
  return (
    <Dialog
      title={t('items.discard.title')}
      returnFocusTo={opener}
      fallbackFocus={fallbackFocus}
      initialFocus={keep}
      onCancel={onCancel}
      onClose={onCancel}
    >
      <Text>{t('items.discard.body')}</Text>
      <DialogActions>
        <Button ref={keep} variant="secondary" onClick={onCancel}>
          {t('items.discard.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {t('items.discard.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
