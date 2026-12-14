import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import styles from './EditorFooter.module.css'
import { CheckIcon } from './icons'

// The footer of the item editor form (web-content-items R8): "Save" (the form's submit
// button), "Discard" and the status note. The note is plain text, not a live region: "Saved"
// with the `check` icon, "Unsaved changes", or "Wait for the upload to finish" while the
// type's Editor is busy. "Save" is natively disabled while the Editor is busy and shows
// "Saving…" while a Save runs (the note keeps its text); "Discard" is natively disabled with
// nothing to discard and while a Save runs.
export function EditorFooter({
  unsaved,
  editorBusy,
  saving = false,
  onDiscard,
}: {
  unsaved: boolean
  editorBusy: boolean
  saving?: boolean
  // Gets the pressed "Discard", the control focus returns to when the teacher keeps editing.
  onDiscard?: (opener: HTMLButtonElement) => void
}) {
  const { t } = useTranslation()
  return (
    <footer className={styles.footer}>
      <div className={styles.buttons}>
        <Button
          type="submit"
          busy={saving}
          busyLabel={t('items.editor.saving')}
          disabled={editorBusy}
        >
          {t('items.editor.save')}
        </Button>
        <Button
          variant="secondary"
          disabled={!unsaved || saving}
          onClick={(event) => onDiscard?.(event.currentTarget)}
        >
          {t('items.editor.discard')}
        </Button>
      </div>
      <p className={styles.note}>
        {editorBusy ? (
          t('items.editor.note.busy')
        ) : unsaved ? (
          t('items.editor.note.unsaved')
        ) : (
          <>
            <CheckIcon size="small" />
            {t('items.editor.note.saved')}
          </>
        )}
      </p>
    </footer>
  )
}
