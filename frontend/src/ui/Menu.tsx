import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import buttonStyles from './Button.module.css'
import { icons, type IconName } from './icons'
import styles from './Menu.module.css'
import { clampOverlayStart, watchOverlayPosition } from './overlayPosition'
import { Tooltip } from './Tooltip'

type ActionHandler = (
  opener: HTMLButtonElement,
  event: MouseEvent<HTMLElement>,
) => void

type MenuAction = {
  id: string
  label: string
  icon: IconName
} & (
  | { href: string; onSelect?: ActionHandler }
  | { href?: never; onSelect: ActionHandler }
)

type MenuGroup = { id: string; actions: MenuAction[] }

function menuItems(menu: HTMLElement) {
  return Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'))
}

export function Menu({
  label,
  tooltip,
  name,
  roleLabel,
  groups,
  placement,
}: {
  label: string
  tooltip?: string
  name: string
  roleLabel: string
  groups: MenuGroup[]
  placement: 'right' | 'above'
}) {
  const id = useId()
  const headingId = `${id}-heading`
  const opener = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)

  useLayoutEffect(() => {
    if (!expanded || !opener.current || !popup.current) return
    const gap = parseFloat(getComputedStyle(popup.current).paddingTop)
    return watchOverlayPosition(
      opener.current,
      popup.current,
      ({ anchor, overlay, viewport }) => {
        const above = placement === 'above'
        const left = above ? anchor.right - overlay.width : anchor.right + gap
        const top = above ? anchor.top - overlay.height - gap : anchor.top
        return {
          side: placement,
          left: clampOverlayStart(
            left,
            overlay.width,
            viewport.left,
            viewport.right,
          ),
          top: clampOverlayStart(
            top,
            overlay.height,
            viewport.top,
            viewport.bottom,
          ),
        }
      },
      undefined,
      () => {
        if (popup.current?.contains(document.activeElement)) {
          // Return focus to its page-order origin without undoing the scroll.
          opener.current?.focus({ preventScroll: true })
        }
        setExpanded(false)
      },
    )
  }, [expanded, placement])

  useLayoutEffect(() => {
    if (expanded && popup.current) menuItems(popup.current)[0]?.focus()
  }, [expanded])

  useEffect(() => {
    if (!expanded) return

    function closeOnOutsidePointer(event: PointerEvent) {
      const target = event.target
      if (
        target instanceof Node &&
        !popup.current?.contains(target) &&
        !opener.current?.contains(target)
      ) {
        setExpanded(false)
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer, true)
    return () =>
      document.removeEventListener('pointerdown', closeOnOutsidePointer, true)
  }, [expanded])

  function handleMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
      }
      // Set the origin for native Tab traversal in either direction.
      opener.current?.focus({ preventScroll: true })
      setExpanded(false)
      return
    }

    const items = menuItems(event.currentTarget)
    const current = items.findIndex((item) => item === document.activeElement)
    let next: number
    switch (event.key) {
      case 'Home':
        next = 0
        break
      case 'End':
        next = items.length - 1
        break
      case 'ArrowDown':
        next = (current + 1) % items.length
        break
      case 'ArrowUp':
        next = (current + items.length - 1) % items.length
        break
      default:
        return
    }
    event.preventDefault()
    items[next]?.focus()
  }

  function renderAction(action: MenuAction) {
    const Icon = icons[action.icon]
    const children = (
      <>
        <Icon />
        <span>{action.label}</span>
      </>
    )
    function select(event: MouseEvent<HTMLElement>) {
      setExpanded(false)
      if (opener.current) action.onSelect?.(opener.current, event)
    }

    const actionProps = {
      role: 'menuitem',
      tabIndex: -1,
      className: styles.action,
      onClick: select,
    }
    return action.href === undefined ? (
      <button key={action.id} type="button" {...actionProps}>
        {children}
      </button>
    ) : (
      <a key={action.id} href={action.href} {...actionProps}>
        {children}
      </a>
    )
  }

  return (
    <>
      <button
        ref={opener}
        type="button"
        className={`${buttonStyles.button} ${buttonStyles.quiet}`}
        aria-haspopup="menu"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => {
          if (expanded) opener.current?.focus({ preventScroll: true })
          setExpanded(!expanded)
        }}
      >
        {label}
      </button>
      {tooltip && (
        <Tooltip triggerRef={opener} text={tooltip} disabled={expanded} />
      )}
      <div
        id={id}
        ref={popup}
        role="menu"
        aria-labelledby={headingId}
        hidden={!expanded}
        className={styles.menu}
        onKeyDown={handleMenuKey}
      >
        <div className={styles.heading} id={headingId}>
          <div className={styles.name}>{name}</div>
          <div className={styles.role}>{roleLabel}</div>
        </div>
        {groups.map((group) => (
          <Fragment key={group.id}>
            <div className={styles.divider} role="separator" />
            {group.actions.map(renderAction)}
          </Fragment>
        ))}
      </div>
    </>
  )
}
