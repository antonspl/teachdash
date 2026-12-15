import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import styles from './EditorFooter.module.css'
import { CheckIcon } from './icons'

// The footer of the item editor form (web-content-items R8): "Save" (the form's submit
// button), "Discard" and the status note. The note is plain text, not a live region: "Saved"
// with the `check` icon, "Unsaved changes", or "Wait for the upload to finish" while the
// type's Editor is busy. "Save" is natively disabled while the Editor is busy and shows
// "Saving…" while a Save runs (the note keeps its text); "Discard" is natively disabled with
// nothing to discard and while a Save runs. A failed Save's banner sits at the top of the
// footer, above the buttons and the note, from 64rem; below 64rem (`bannerInFlow`) it sits in
// the flow directly before the footer, so the footer keeps its two lines (design.md decision 9).
// The banner's own buttons (the version conflict's) sit on a row under it, `--space-group`
// below, and `--space-block` above the footer's buttons, so they read as the banner's group.
// A draft (`draft`, a first Save not yet made) shows the note "Not saved yet" with no icon
// whatever is typed, and its "Discard" is always enabled (a draft with nothing typed can be
// closed), except while the first Save runs.
// `buttonsHidden` (the item no longer exists) leaves out "Save" and "Discard": the footer holds
// the banner and the note, and the form has no submit button.
export function EditorFooter({
  unsaved,
  draft = false,
  editorBusy,
  saving = false,
  onDiscard,
  buttonsHidden = false,
  banner,
  bannerActions,
  bannerInFlow = false,
}: {
  unsaved: boolean
  // The footer of a draft that has no saved item yet.
  draft?: boolean
  editorBusy: boolean
  saving?: boolean
  // Gets the pressed "Discard", the control focus returns to when the teacher keeps editing.
  onDiscard?: (opener: HTMLButtonElement) => void
  buttonsHidden?: boolean
  // The danger banner of a failed Save.
  banner?: ReactNode
  // The banner's buttons, on a row of their own under it.
  bannerActions?: ReactNode
  bannerInFlow?: boolean
}) {
  const { t } = useTranslation()
  const bannerBlock = banner ? (
    <div
      className={
        (bannerInFlow ? styles.flowBanner : styles.banner) +
        (bannerActions ? ` ${styles.withActions}` : '')
      }
    >
      {banner}
      {bannerActions ? (
        <div className={styles.bannerActions}>{bannerActions}</div>
      ) : null}
    </div>
  ) : null
  return (
    <>
      {bannerInFlow ? bannerBlock : null}
      <footer className={styles.footer}>
        {bannerInFlow ? null : bannerBlock}
        {buttonsHidden ? null : (
          <div className={styles.buttons}>
            <Button
              type="submit"
              busy={saving}
              busyLabel={t('items.editor.saving')}
              reserveLabel={t('items.editor.saving')}
              disabled={editorBusy}
            >
              {t('items.editor.save')}
            </Button>
            <Button
              variant="secondary"
              disabled={(!draft && !unsaved) || saving}
              onClick={(event) => onDiscard?.(event.currentTarget)}
            >
              {t('items.editor.discard')}
            </Button>
          </div>
        )}
        <p className={styles.note}>
          {editorBusy ? (
            t('items.editor.note.busy')
          ) : draft ? (
            t('items.draft.notSaved')
          ) : unsaved || buttonsHidden ? (
            // The item no longer exists: nothing of it is saved whatever the draft says (R8-S19).
            t('items.editor.note.unsaved')
          ) : (
            <>
              <CheckIcon size="small" />
              {t('items.editor.note.saved')}
            </>
          )}
        </p>
      </footer>
    </>
  )
}
