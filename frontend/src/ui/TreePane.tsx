import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from './IconButton'
import { LiveStatus } from './LiveStatus'
import { scrollCurrentIntoView } from './scrollToCurrent'
import styles from './TreePane.module.css'

// The lesson tree in place: the rail-coloured pane beside the outline, from 80rem.
export function TreePane({
  id,
  children,
}: {
  id: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <nav id={id} aria-label={t('tree.label')} className={styles.pane}>
      {children}
    </nav>
  )
}

// The lesson tree as a modal drawer, from 64rem to 79.999rem. Mount it to open it, unmount it
// to close it. Escape, a press on the backdrop and the close button call `onClose`; the owner
// puts focus back (it knows whether a pick moved it), so nothing here returns focus.
// The page behind the drawer is inert, so the drawer has a hidden status region of its own,
// in the drawer and empty from the moment it opens; the owner writes `status` into it.
export function TreeDrawer({
  id,
  onClose,
  initialFocus,
  status = '',
  children,
}: {
  id: string
  onClose: () => void
  // Gets focus when the drawer opens: the current lesson's link.
  initialFocus: RefObject<HTMLElement | null>
  status?: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    scrollCurrentIntoView(initialFocus.current)
    initialFocus.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [initialFocus])

  return (
    <dialog
      id={id}
      ref={ref}
      aria-label={t('tree.label')}
      className={styles.drawer}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={(event) => {
        // The browser closed it by itself (a second Escape cannot be prevented in Chrome):
        // a drawer that is still mounted is closed by the owner.
        if (!event.currentTarget.open && event.currentTarget.isConnected) {
          onClose()
        }
      }}
      onClick={(event) => {
        // The drawer has no padding, so a press on the dialog itself is the backdrop.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div ref={body} className={styles.drawerBody}>
        <div className={styles.close}>
          <IconButton
            icon="close"
            labelKey="tree.close"
            avoidBelow={body}
            onClick={onClose}
          />
        </div>
        {children}
        <LiveStatus message={status} />
      </div>
    </dialog>
  )
}
