import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import styles from './Dialog.module.css'
import { IconButton } from './IconButton'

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
  fallbackFocus,
  initialFocus,
}: {
  title: string
  children: ReactNode
  onCancel: () => void
  onClose: () => void
  // A request is running: the dialog must stay visible, even if the browser closes it.
  busy?: boolean
  returnFocusTo?: HTMLElement | null
  // Gets focus instead when `returnFocusTo` is no longer in the document (its screen was
  // rebuilt while the dialog was open, as on a layout switch) or took no focus (it was disabled
  // meanwhile). Must keep its identity.
  fallbackFocus?: RefObject<HTMLElement | null>
  initialFocus: RefObject<HTMLElement | null>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const lastFocused = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog) openModal(dialog, initialFocus.current)
    return () => {
      if (dialog?.open) {
        dialog.close()
      }
      if (returnFocusTo?.isConnected) returnFocusTo.focus()
      // the opener is gone, or it is disabled now and took no focus
      if (
        !returnFocusTo?.isConnected ||
        document.activeElement !== returnFocusTo
      ) {
        // eslint-disable-next-line react-hooks/exhaustive-deps -- read when the dialog closes: the screen may have been rebuilt since it opened
        fallbackFocus?.current?.focus()
      }
    }
  }, [initialFocus, returnFocusTo, fallbackFocus])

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
        <IconButton
          icon="close"
          labelKey="ui.closeDialog"
          disabled={busy}
          onClick={onCancel}
          avoidBelow={contentRef}
        />
      </div>
      <div ref={contentRef} className={styles.content}>
        {children}
      </div>
    </dialog>
  )
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>
}
