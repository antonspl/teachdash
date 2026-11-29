import { useLayoutEffect, useRef, type RefObject } from 'react'
import {
  clampOverlayStart,
  fitsOverlay,
  watchOverlayPosition,
  type OverlayBounds,
  type OverlayPlacement,
} from './overlayPosition'
import styles from './Tooltip.module.css'

function avoidsRow(
  placement: OverlayPlacement,
  overlay: DOMRectReadOnly,
  row?: OverlayBounds,
) {
  return (
    !row ||
    placement.left >= row.right ||
    placement.top >= row.bottom ||
    placement.left + overlay.width <= row.left ||
    placement.top + overlay.height <= row.top
  )
}

function readDelay(anchor: HTMLElement) {
  const duration = getComputedStyle(anchor)
    .getPropertyValue('--tooltip-delay')
    .trim()
  return parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000)
}

export function Tooltip({
  triggerRef,
  text,
  disabled,
  avoidBelow,
}: {
  triggerRef: RefObject<HTMLElement | null>
  text: string
  disabled?: boolean
  avoidBelow?: RefObject<HTMLElement | null>
}) {
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const hasText = Boolean(text)

  useLayoutEffect(() => {
    const anchor = triggerRef.current
    const tooltip = tooltipRef.current
    if (
      !anchor ||
      !tooltip ||
      disabled ||
      !hasText ||
      typeof window.matchMedia !== 'function'
    )
      return

    const hover = window.matchMedia('(hover: hover)')
    let pointerReady = false
    let pointerDismissed = false
    let focusDismissed = false
    let timer: number | undefined
    let stopPositioning: (() => void) | undefined

    function update() {
      if (!anchor || !tooltip) return
      const focused = anchor.matches(':focus-visible')
      const show =
        hover.matches &&
        ((focused && !focusDismissed) || (pointerReady && !pointerDismissed))
      if (!show) {
        stopPositioning?.()
        stopPositioning = undefined
        return
      }
      if (stopPositioning) return

      const rootStyle = getComputedStyle(document.documentElement)
      const gap =
        parseFloat(rootStyle.getPropertyValue('--focus-offset')) +
        parseFloat(rootStyle.getPropertyValue('--border-width-strong'))
      stopPositioning = watchOverlayPosition(
        anchor,
        tooltip,
        (input) => {
          const { anchor: box, overlay, viewport } = input
          const centeredLeft = clampOverlayStart(
            box.left + (box.width - overlay.width) / 2,
            overlay.width,
            viewport.left,
            viewport.right,
          )
          const centeredTop = clampOverlayStart(
            box.top + (box.height - overlay.height) / 2,
            overlay.height,
            viewport.top,
            viewport.bottom,
          )
          const row = avoidBelow?.current?.getBoundingClientRect()
          return [
            {
              side: 'above',
              left: centeredLeft,
              top: box.top - overlay.height - gap,
            },
            { side: 'below', left: centeredLeft, top: box.bottom + gap },
            { side: 'right', left: box.right + gap, top: centeredTop },
            {
              side: 'left',
              left: box.left - overlay.width - gap,
              top: centeredTop,
            },
          ].find(
            (placement) =>
              fitsOverlay(placement, input) &&
              avoidsRow(placement, overlay, row),
          )
        },
        avoidBelow?.current,
      )
    }

    function onPointerEnter(event: PointerEvent) {
      if (
        !anchor ||
        event.pointerType === 'touch' ||
        !hover.matches ||
        pointerReady ||
        pointerDismissed ||
        timer !== undefined
      )
        return
      timer = window.setTimeout(() => {
        timer = undefined
        pointerReady = true
        update()
      }, readDelay(anchor))
    }

    function onPointerLeave(event: PointerEvent) {
      if (
        event.relatedTarget instanceof Node &&
        (anchor?.contains(event.relatedTarget) ||
          tooltip?.contains(event.relatedTarget))
      )
        return
      window.clearTimeout(timer)
      timer = undefined
      pointerReady = false
      pointerDismissed = false
      update()
    }

    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !tooltip?.dataset.side || !anchor) return
      const focusedOverlay =
        event.target instanceof Element
          ? event.target.closest('[role="menu"], dialog:modal')
          : null
      // An unrelated tooltip must leave Escape to the focused overlay.
      if (focusedOverlay && !focusedOverlay.contains(anchor)) return
      focusDismissed = anchor.matches(':focus-visible')
      pointerDismissed = pointerReady || timer !== undefined
      window.clearTimeout(timer)
      timer = undefined
      event.preventDefault()
      event.stopPropagation()
      update()
    }

    function onBlur() {
      focusDismissed = false
      update()
    }

    anchor.addEventListener('pointerenter', onPointerEnter)
    anchor.addEventListener('pointerleave', onPointerLeave)
    anchor.addEventListener('focus', update)
    anchor.addEventListener('blur', onBlur)
    tooltip.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('keydown', dismiss, true)
    hover.addEventListener('change', update)
    update()

    return () => {
      window.clearTimeout(timer)
      stopPositioning?.()
      anchor.removeEventListener('pointerenter', onPointerEnter)
      anchor.removeEventListener('pointerleave', onPointerLeave)
      anchor.removeEventListener('focus', update)
      anchor.removeEventListener('blur', onBlur)
      tooltip.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('keydown', dismiss, true)
      hover.removeEventListener('change', update)
    }
  }, [triggerRef, disabled, avoidBelow, hasText])

  return (
    <span ref={tooltipRef} className={styles.tooltip} aria-hidden="true">
      {text}
    </span>
  )
}
