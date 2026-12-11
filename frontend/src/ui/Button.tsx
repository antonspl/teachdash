import type { MouseEvent, ReactNode, Ref } from 'react'
import styles from './Button.module.css'
import { icons, type IconName } from './icons'

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  disabled,
  busy,
  busyLabel,
  ariaDisabled,
  reserveLabel,
  icon,
  rowAction,
  fullWidth,
  ariaLabel,
  ariaPressed,
  ariaExpanded,
  ariaControls,
  ref,
}: {
  children: ReactNode
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  type?: 'button' | 'submit'
  variant?:
    'primary' | 'secondary' | 'quiet' | 'dangerText' | 'muted' | 'danger'
  disabled?: boolean
  // A request is in flight: native disabled, aria-busy and the busy label. Idle, only
  // the idle label is in the DOM; busy, both share one grid cell (the idle one hidden),
  // so the button never gets narrower and grows only when the busy label is longer.
  busy?: boolean
  busyLabel?: string
  // Not natively disabled, so focus stays on the button: dimmed and aria-disabled (no aria-busy);
  // the caller ignores the presses.
  ariaDisabled?: boolean
  // The label this button shows at other times (a toggle's other word). It shares one
  // grid cell with the shown label (hidden, as generated text), so the button keeps the width of the longer.
  // For a button that is never busy with a busyLabel; rowAction and the busy label win.
  reserveLabel?: string
  icon?: IconName
  rowAction?: boolean
  fullWidth?: boolean
  ariaLabel?: string
  ariaPressed?: boolean
  ariaExpanded?: boolean
  ariaControls?: string
  ref?: Ref<HTMLButtonElement>
}) {
  const Icon = icon ? icons[icon] : null
  const showBusyLabel = busy && busyLabel !== undefined
  const classes = [styles.button, styles[variant]]
  if (Icon) classes.push(styles.withIcon)
  if (rowAction) classes.push(styles.rowAction)
  if (fullWidth) classes.push(styles.fullWidth)
  // The shown label of the grid branches dims with the aria-disabled button, as the plain one.
  const dimmedLabel = ariaDisabled
    ? `${styles.label} ${styles.dimmed}`
    : styles.label
  return (
    <button
      ref={ref}
      type={type}
      className={classes.join(' ')}
      disabled={disabled || busy}
      aria-busy={busy ? true : undefined}
      aria-disabled={ariaDisabled ? true : undefined}
      aria-label={showBusyLabel ? undefined : ariaLabel}
      aria-pressed={ariaPressed}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      onClick={onClick}
    >
      {Icon && <Icon />}
      {showBusyLabel ? (
        <span className={styles.labels}>
          <span className={styles.inactive} aria-hidden="true">
            {children}
          </span>
          <span className={styles.label}>{busyLabel}</span>
        </span>
      ) : rowAction ? (
        <span className={styles.labels}>
          <span className={dimmedLabel}>{children}</span>
          {busyLabel && (
            <span
              aria-hidden="true"
              className={styles.busyReserve}
              data-label={busyLabel}
            />
          )}
        </span>
      ) : reserveLabel !== undefined ? (
        <span className={styles.labels}>
          <span className={dimmedLabel}>{children}</span>
          <span
            aria-hidden="true"
            className={styles.reserve}
            data-label={reserveLabel}
          />
        </span>
      ) : ariaDisabled ? (
        <span className={styles.dimmed}>{children}</span>
      ) : (
        children
      )}
    </button>
  )
}
