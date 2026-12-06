import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { KeyboardEvent, MouseEvent, ComponentType, RefObject } from 'react'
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
  /** Language of the label, when it differs from the page's. */
  lang?: string
} & (
  | {
      kind?: 'item'
      icon: IconName
    }
  | { kind: 'radio'; checked: boolean; icon?: never; href?: never }
) &
  (
    | { href: string; onSelect?: ActionHandler }
    | { href?: never; onSelect: ActionHandler }
  )

/** A group with a `label` is a `role="group"` named by that visible label. */
type MenuGroup = { id: string; label?: string; actions: MenuAction[] }

/** What a custom trigger must spread onto its native `<button>`. */
export type MenuTriggerProps = {
  ref: RefObject<HTMLButtonElement | null>
  'aria-haspopup': 'menu'
  'aria-expanded': boolean
  'aria-controls': string
  onClick: () => void
}

function isModifiedClick(event: MouseEvent<HTMLElement>) {
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  )
}

function menuItems(menu: HTMLElement) {
  return Array.from(
    menu.querySelectorAll<HTMLElement>(
      '[role="menuitem"], [role="menuitemradio"]',
    ),
  )
}

export function Menu({
  label,
  trigger: Trigger,
  tooltip,
  name,
  roleLabel,
  groups,
  placement,
}: {
  /** Text of the default trigger; unused when `trigger` is given. */
  label?: string
  /** A custom opener component: it must render a native `<button>` with these props. */
  trigger?: ComponentType<MenuTriggerProps>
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
        const maxHeight = above
          ? Math.max(0, anchor.top - gap - viewport.top)
          : undefined
        const height = Math.min(overlay.height, maxHeight ?? Infinity)
        const left = above ? anchor.right - overlay.width : anchor.right + gap
        const top = above ? anchor.top - height - gap : anchor.top
        return {
          side: placement,
          maxHeight,
          left: clampOverlayStart(
            left,
            overlay.width,
            viewport.left,
            viewport.right,
          ),
          top: clampOverlayStart(top, height, viewport.top, viewport.bottom),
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

    // A link item (role "menuitem") does not answer Space natively, a button does.
    if (
      event.key === ' ' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      event.target instanceof HTMLAnchorElement
    ) {
      event.preventDefault()
      event.target.click()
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
    const radio = action.kind === 'radio'
    const Icon = radio ? icons.check : icons[action.icon]
    const children = (
      <>
        {radio && !action.checked ? <span aria-hidden="true" /> : <Icon />}
        <span>{action.label}</span>
      </>
    )
    function select(event: MouseEvent<HTMLElement>) {
      setExpanded(false)
      if (action.href !== undefined && isModifiedClick(event)) {
        // The browser handles it (new tab or window); the caller's handler is skipped.
        opener.current?.focus({ preventScroll: true })
        return
      }
      if (opener.current) action.onSelect?.(opener.current, event)
    }

    const actionProps = {
      role: radio ? 'menuitemradio' : 'menuitem',
      'aria-checked': radio ? action.checked : undefined,
      lang: action.lang,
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

  const triggerProps: MenuTriggerProps = {
    ref: opener,
    'aria-haspopup': 'menu',
    'aria-expanded': expanded,
    'aria-controls': id,
    onClick: () => {
      if (expanded) opener.current?.focus({ preventScroll: true })
      setExpanded(!expanded)
    },
  }

  return (
    <>
      {Trigger ? (
        <Trigger {...triggerProps} />
      ) : (
        <button
          {...triggerProps}
          type="button"
          className={`${buttonStyles.button} ${buttonStyles.quiet}`}
        >
          {label}
        </button>
      )}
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
            {group.label === undefined ? (
              group.actions.map(renderAction)
            ) : (
              <div role="group" aria-labelledby={`${id}-${group.id}-label`}>
                <div
                  className={styles.groupLabel}
                  id={`${id}-${group.id}-label`}
                >
                  {group.label}
                </div>
                {group.actions.map(renderAction)}
              </div>
            )}
          </Fragment>
        ))}
      </div>
    </>
  )
}
