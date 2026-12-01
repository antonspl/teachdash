import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import styles from './Toolbar.module.css'

// A bar under the header, its content on the right edge. `inMain`: it sits inside the
// page's `<main>` instead, with no bar spacing of its own. `focusHandoverRef` is shared by
// the bar's two placements: a layout switch remounts the bar, and when focus was inside
// the old one (its cleanup still sees the old DOM), the new bar's first button takes it.
export function Toolbar({
  children,
  inMain,
  focusHandoverRef,
}: {
  children: ReactNode
  inMain?: boolean
  focusHandoverRef?: RefObject<boolean>
}) {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = bar.current
    if (focusHandoverRef?.current) {
      focusHandoverRef.current = false
      node?.querySelector('button')?.focus()
    }
    return () => {
      if (focusHandoverRef) {
        focusHandoverRef.current =
          node?.contains(document.activeElement) ?? false
      }
    }
  }, [focusHandoverRef])
  return (
    <div
      ref={bar}
      className={inMain ? `${styles.toolbar} ${styles.inMain}` : styles.toolbar}
    >
      {children}
    </div>
  )
}
