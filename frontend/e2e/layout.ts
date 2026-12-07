import { expect, type Locator, type Page } from '@playwright/test'

type Box = { x: number; y: number; width: number; height: number }

// Waits until fonts are loaded and two frames have been painted, so a layout
// read after a viewport change or a menu open sees the settled layout.
export async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        void document.fonts.ready.then(() => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        })
      }),
  )
}

// The element's box once two consecutive reads are equal. Not for endlessly
// animated elements (skeletons, spinners): they never reach a stable box.
export async function stableBox(locator: Locator): Promise<Box> {
  let previous: Box | null = null
  let stable: Box | null = null
  await expect
    .poll(async () => {
      const box = await locator.boundingBox()
      const same =
        box !== null &&
        previous !== null &&
        box.x === previous.x &&
        box.y === previous.y &&
        box.width === previous.width &&
        box.height === previous.height
      previous = box
      if (same) stable = box
      return same
    })
    .toBe(true)
  return stable!
}
