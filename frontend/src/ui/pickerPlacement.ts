// Where the item type picker floats (64rem and wider): right of its button, top aligned,
// flipped up when the bottom would pass the viewport inset, held inside the viewport.
// Pure: every number is a CSS pixel in viewport coordinates.

export type PickerRect = Readonly<{
  left: number
  top: number
  right: number
  bottom: number
}>

export type PickerPlacement = {
  left: number
  top: number
  // Set when the panel is taller than the viewport minus twice the inset: it scrolls inside.
  maxHeight?: number
  // `above`: flipped up, the panel's bottom edge is level with the button's.
  side: 'below' | 'above'
}

export function placePicker({
  anchor,
  panel,
  viewport,
  inset,
  gap,
}: {
  anchor: PickerRect
  panel: Readonly<{ width: number; height: number }>
  viewport: Readonly<{ width: number; height: number }>
  // The viewport inset (`--space-inline`) the panel keeps from every edge.
  inset: number
  // The space between the button and the panel (`--space-adjacent`).
  gap: number
}): PickerPlacement {
  const room = Math.max(0, viewport.height - 2 * inset)
  const tall = panel.height > room
  const height = tall ? room : panel.height

  // PK1 below the top edge of the button; PK2 flipped up when the bottom would pass the inset.
  let top = anchor.top
  let side: PickerPlacement['side'] = 'below'
  if (top + height > viewport.height - inset) {
    top = anchor.bottom - height
    side = 'above'
  }
  // PK2b and PK3: held inside the top and the bottom inset.
  top = Math.max(inset, Math.min(top, viewport.height - inset - height))

  // PK4: held inside the right inset (and never past the left one).
  const left = Math.max(
    inset,
    Math.min(anchor.right + gap, viewport.width - inset - panel.width),
  )

  return { left, top, side, ...(tall ? { maxHeight: room } : {}) }
}
