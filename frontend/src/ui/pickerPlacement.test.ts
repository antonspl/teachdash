import { describe, expect, it } from 'vitest'
import { placePicker } from './pickerPlacement'

const inset = 8
const gap = 4
const panel = { width: 320, height: 65 }
const button = (top: number, left = 100) => ({
  left,
  top,
  right: left + 120,
  bottom: top + 40,
})

describe('placePicker', () => {
  it('opens right of the anchor, top aligned, when there is room below', () => {
    expect(
      placePicker({
        anchor: button(200),
        panel,
        viewport: { width: 1280, height: 800 },
        inset,
        gap,
      }),
    ).toEqual({ left: 224, top: 200, side: 'below' })
  })

  it('flips up, its bottom edge level with the anchor bottom, when it would pass the inset', () => {
    const placement = placePicker({
      anchor: button(740),
      panel,
      viewport: { width: 1280, height: 800 },
      inset,
      gap,
    })
    expect(placement).toEqual({ left: 224, top: 715, side: 'above' })
    expect(placement.top + panel.height).toBe(780)
  })

  it('[web-content-items/R2-S4] a panel taller than the viewport minus twice the inset scrolls inside and is held in the viewport', () => {
    const placement = placePicker({
      anchor: button(30),
      panel: { width: 320, height: 300 },
      viewport: { width: 1280, height: 120 },
      inset,
      gap,
    })
    expect(placement.maxHeight).toBe(120 - 2 * inset)
    expect(placement.top).toBe(inset)
    expect(placement.top + (placement.maxHeight ?? 0)).toBe(120 - inset)
  })

  it('[web-content-items/R2-S5] a panel that would pass the right edge is clamped to the right inset, its top as in R2-S2 or R2-S3', () => {
    const below = placePicker({
      anchor: button(200, 900),
      panel,
      viewport: { width: 1100, height: 800 },
      inset,
      gap,
    })
    expect(below.left + panel.width).toBe(1100 - inset)
    expect(below.top).toBe(200)
    const above = placePicker({
      anchor: button(740, 900),
      panel,
      viewport: { width: 1100, height: 800 },
      inset,
      gap,
    })
    expect(above.left + panel.width).toBe(1100 - inset)
    expect(above).toMatchObject({ side: 'above', top: 715 })
  })

  it('[web-content-items/R2-S21] a panel that fits neither below nor above is flipped, then clamped to the top inset', () => {
    const placement = placePicker({
      anchor: { left: 100, top: 80, right: 220, bottom: 120 },
      panel: { width: 320, height: 150 },
      viewport: { width: 1280, height: 200 },
      inset,
      gap,
    })
    expect(placement.side).toBe('above')
    expect(placement.top).toBe(inset)
    expect(placement.top + 150).toBeLessThanOrEqual(200 - inset)
    expect(placement.maxHeight).toBeUndefined()
  })
})
