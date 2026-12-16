import type { MouseEvent, ReactNode, Ref } from 'react'
import { Link } from 'react-router'
import buttonStyles from './Button.module.css'
import styles from './ButtonLink.module.css'
import { icons, type IconName } from './icons'

// A link in the look of the quiet Button (icon and word, `--control-height`, the hover fill
// under `@media (hover: hover)`, the global focus ring). It is a real `a`, so a modified or
// middle click opens a new tab; the caller's `onClick` must not intercept those. `muted` takes
// the muted look of the Button instead (muted text, the text colour on hover): for a secondary
// action beside a plain title.
export function ButtonLink({
  to,
  state,
  children,
  icon,
  ariaLabel,
  muted,
  onClick,
  ref,
}: {
  to: string
  state?: unknown
  children: ReactNode
  icon?: IconName
  ariaLabel?: string
  muted?: boolean
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
  ref?: Ref<HTMLAnchorElement>
}) {
  const Icon = icon ? icons[icon] : null
  const classes = [
    buttonStyles.button,
    muted ? buttonStyles.muted : buttonStyles.quiet,
    styles.link,
  ]
  if (Icon) classes.push(buttonStyles.withIcon)
  return (
    <Link
      ref={ref}
      to={to}
      state={state}
      className={classes.join(' ')}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {Icon && <Icon />}
      {children}
    </Link>
  )
}
