import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './Dialog.module.css'
import { CloseIcon } from './icons'

function openModal(dialog: HTMLDialogElement, target?: HTMLElement | null) {
  // Set the native autofocus target before entering the top layer, so the
  // browser does not first focus the header's Close button.
  const hadAutofocus = target?.hasAttribute('autofocus')
  target?.setAttribute('autofocus', '')
  dialog.showModal()
  if (target) {
    if (!hadAutofocus) target.removeAttribute('autofocus')
    if (document.activeElement !== target) target.focus()
  }
}

// A modal dialog on the native <dialog>. Mount it to open it, unmount it to close it.
// Escape (the native "cancel") calls onCancel. If the browser closes the <dialog> by itself
// anyway (a second Escape without user activation cannot be prevented in Chrome), the native
// "close" calls onClose so the owner can unmount it, or, while `busy`, opens it again. A "close"
// from the component's own unmount or remount (StrictMode) is ignored: that dialog is detached
// or open again. Focus starts at the owning screen's first field or safe action
// and goes back to `returnFocusTo` (the element that opened it;
// browsers like Safari do not focus a clicked button, so activeElement cannot be trusted).
export function Dialog({
  title,
  children,
  onCancel,
  onClose,
  busy = false,
  returnFocusTo,
  initialFocus,
}: {
  title: string
  children: ReactNode
  onCancel: () => void
  onClose: () => void
  // A request is running: the dialog must stay visible, even if the browser closes it.
  busy?: boolean
  returnFocusTo?: HTMLElement | null
  initialFocus: RefObject<HTMLElement | null>
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const lastFocused = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog) openModal(dialog, initialFocus.current)
    return () => {
      if (dialog?.open) {
        dialog.close()
      }
      if (returnFocusTo?.isConnected) {
        returnFocusTo.focus()
      }
    }
  }, [initialFocus, returnFocusTo])

  useEffect(() => {
    const dialog = ref.current
    // Disabling the focused submit button can move focus to the body.
    if (!busy && dialog?.open && !dialog.contains(document.activeElement)) {
      initialFocus.current?.focus()
    }
  }, [busy, initialFocus])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onFocus={(event) => {
        lastFocused.current = event.target
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
      onClose={(event) => {
        const dialog = event.currentTarget
        if (dialog.open || !dialog.isConnected) {
          return
        }
        if (busy) {
          const previous = lastFocused.current
          openModal(
            dialog,
            previous &&
              previous !== dialog &&
              dialog.contains(previous) &&
              !previous.matches(':disabled')
              ? previous
              : undefined,
          )
        } else {
          onClose()
        }
      }}
    >
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <button
          type="button"
          className={styles.close}
          aria-label={t('ui.closeDialog')}
          disabled={busy}
          onClick={onCancel}
        >
          <CloseIcon />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>
}
