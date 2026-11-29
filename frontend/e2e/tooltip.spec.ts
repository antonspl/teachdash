import { expect, test, type Locator, type Page } from '@playwright/test'
import { build } from 'vite'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }

function tooltip(trigger: Locator) {
  return trigger.locator('xpath=following-sibling::*[1]')
}

async function expectAlignedPunctuation(page: Page) {
  const label = (await page.locator('#lesson-label').boundingBox())!
  const button = (await page.locator('#compact button').boundingBox())!
  const punctuation = page.locator('#lesson-punctuation')
  await expect(punctuation).toHaveText('.')
  const dot = (await punctuation.boundingBox())!
  expect(dot.y).toBeCloseTo(label.y, 0)
  expect(dot.x).toBeCloseTo(button.x + button.width, 0)
}

async function mountFixture(page: Page) {
  const bundle = await build({
    configFile: false,
    root: decodeURIComponent(new URL('../', import.meta.url).pathname),
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      lib: {
        entry: decodeURIComponent(
          new URL('./fixtures/tooltip.tsx', import.meta.url).pathname,
        ),
        name: 'TooltipFixture',
        formats: ['iife'],
      },
    },
  })
  const files = [bundle].flat().flatMap((result) => {
    if ('output' in result) return result.output
    throw new Error('Expected a built tooltip fixture')
  })
  const css = files.find(
    (file) => file.type === 'asset' && file.fileName.endsWith('.css'),
  )
  const script = files.find((file) => file.type === 'chunk')
  if (!css || css.type !== 'asset' || !script) {
    throw new Error('Expected tooltip fixture CSS and JavaScript')
  }
  await page.setContent(
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
  )
  await page.addStyleTag({ content: css.source.toString() })
  await page.addScriptTag({ content: script.code })
  const trigger = page.locator('#middle button')
  await expect(trigger).toBeVisible()
  return {
    trigger,
    tip: tooltip(trigger),
    count: page.getByLabel('Activations'),
  }
}

test('[web-client/R33-S1] The live tooltip translation also starts the native button name', async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'An attached hover-capable keyboard context is required')
  const { trigger, tip, count } = await mountFixture(page)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAccessibleName(`${en.ui.closeDialog}: Lesson`)
  await expect(trigger).not.toHaveAttribute('title')
  await expect(tip).toHaveAttribute('aria-hidden', 'true')
  await expect(tip).toHaveText(en.ui.closeDialog)
  await expect(tip).toBeVisible()
  await page.evaluate(() =>
    document.dispatchEvent(new Event('fixture-language')),
  )
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAccessibleName(`${ru.ui.closeDialog}: Lesson`)
  await expect(tip).toHaveText(ru.ui.closeDialog)
  await page.keyboard.press('Enter')
  await expect(count).toHaveText('1')
  await page.keyboard.press('Space')
  await expect(count).toHaveText('2')
})

test('[web-client/R33-S2] Disabling an icon button hides its tooltip and prevents activation', async ({
  page,
  hasTouch,
}) => {
  test.skip(
    hasTouch,
    'The fixture first reveals the tooltip with a hover-capable input',
  )
  const { trigger, tip, count } = await mountFixture(page)
  await trigger.hover()
  await expect(tip).toBeVisible()
  await page.evaluate(() =>
    document.dispatchEvent(new Event('fixture-disable')),
  )
  await expect(trigger).toBeDisabled()
  await expect(tip).toBeHidden()
  await trigger.hover()
  await trigger.evaluate((element) => {
    const button = element as HTMLButtonElement
    button.focus()
    button.click()
  })
  await expect(trigger).not.toBeFocused()
  await expect(count).toHaveText('0')
  await expect(tip).toBeHidden()
})

test('[web-client/R34-S1] Pointer tooltip waits, persists through its hover path, and rearms after Escape', async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'The primary input must support hover')
  const { trigger, tip } = await mountFixture(page)
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 1000))
  await trigger.hover()
  await page.clock.runFor(399)
  await expect(tip).toBeHidden()
  await page.mouse.move(0, 200)
  await page.clock.runFor(500)
  await expect(tip).toBeHidden()
  await trigger.hover()
  await page.clock.runFor(400)
  await expect(tip).toBeVisible()

  const anchor = (await trigger.boundingBox())!
  const target = (await tip.boundingBox())!
  const x = anchor.x + anchor.width / 2
  await page.mouse.move(x, target.y + target.height / 2, { steps: 12 })
  await expect(tip).toBeVisible()
  await page.mouse.move(0, 200)
  await expect(tip).toBeHidden()

  await trigger.hover()
  await page.clock.runFor(400)
  await expect(tip).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tip).toBeHidden()
  await expect(trigger).not.toBeFocused()
  await page.clock.runFor(500)
  await expect(tip).toBeHidden()
  await page.mouse.move(0, 200)
  await trigger.hover()
  await page.clock.runFor(400)
  await expect(tip).toBeVisible()
})

test('[web-client/R34-S2] Keyboard tooltip appears without the hover delay and Escape keeps focus', async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'The primary input must support hover')
  const { trigger, tip } = await mountFixture(page)
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 1000))
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await expect(tip).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(tip).toBeHidden()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await expect(tip).toBeVisible()
  await trigger.hover()
  await page.keyboard.press('Escape')
  await page.clock.runFor(500)
  await expect(trigger).toBeFocused()
  await expect(tip).toBeHidden()
})

test('[web-client/R34-S3] A touch-only primary input suppresses keyboard and tap tooltips at both widths', async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, 'Run with a touch project')
  await page.setViewportSize({ width: 360, height: 800 })
  const { trigger, tip, count } = await mountFixture(page)
  for (const [index, width] of [360, 1100].entries()) {
    await page.setViewportSize({ width, height: 800 })
    await expectAlignedPunctuation(page)
    expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(
      true,
    )
    await page.getByRole('button', { name: 'Before' }).focus()
    await page.keyboard.press('Tab')
    // Safari may skip buttons in sequential navigation with its default
    // keyboard settings. Focus the trigger in the resulting keyboard modality.
    await trigger.focus()
    await expect(trigger).toBeFocused()
    expect(
      await trigger.evaluate((element) => element.matches(':focus-visible')),
    ).toBe(true)
    await expect(tip).toBeHidden()
    await expect(trigger).toHaveAccessibleName(`${en.ui.closeDialog}: Lesson`)
    await trigger.tap({ timeout: 5000 })
    await expect(count).toHaveText(String(index + 1))
    await expect(tip).toBeHidden()
  }
})

test('[web-client/R34-S4] Tooltip placement handles edges, row clearance, scrolling, and resize', async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'The primary input must support hover')
  const { trigger, tip } = await mountFixture(page)
  await trigger.hover()
  await expect(tip).toHaveAttribute('data-side', 'above')
  const anchor = (await trigger.boundingBox())!
  const overlay = (await tip.boundingBox())!
  expect(overlay.x + overlay.width / 2).toBeCloseTo(
    anchor.x + anchor.width / 2,
    0,
  )
  expect(overlay.y + overlay.height).toBeLessThanOrEqual(anchor.y - 4)
  const edge = page.locator('#top button')
  const edgeTip = tooltip(edge)
  await page.keyboard.press('Tab')
  await edge.focus()
  await expect(edge).toHaveCSS('outline-style', 'solid')
  const edgeAnchor = (await edge.boundingBox())!
  const focusExtent = await edge.evaluate((element) => {
    const style = getComputedStyle(element)
    return parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
  })
  expect(edgeAnchor.y).toBeGreaterThanOrEqual(focusExtent)
  expect(edgeAnchor.x + edgeAnchor.width + focusExtent).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  )
  await expect(edgeTip).toHaveAttribute('data-side', 'below')
  const edgeBox = (await edgeTip.boundingBox())!
  expect(edgeBox.x + edgeBox.width).toBeLessThanOrEqual(
    page.viewportSize()!.width - 8,
  )

  const compact = page.locator('#compact button')
  const compactTip = tooltip(compact)
  await compact.hover()
  await expect(compactTip).toHaveAttribute('data-side', 'right')
  const compactBox = (await compact.boundingBox())!
  const sideBox = (await compactTip.boundingBox())!
  const row = (await page.locator('#lower').boundingBox())!
  expect(compactBox.width).toBe(32)
  expect(sideBox.x).toBeGreaterThanOrEqual(compactBox.x + compactBox.width + 4)
  expect(
    sideBox.x + sideBox.width <= row.x ||
      sideBox.x >= row.x + row.width ||
      sideBox.y + sideBox.height <= row.y,
  ).toBe(true)
  await expectAlignedPunctuation(page)
  await page.keyboard.press('Tab')
  await compact.focus()
  await expect(compact).toHaveCSS('outline-offset', '-2px')
  await expect(compact).toBeFocused()
  await page.setViewportSize({ width: 550, height: 600 })
  await expect(compactTip).toHaveAttribute('data-side', 'left')
  await expect(compact).toBeFocused()
  await page.setViewportSize({
    width: Math.ceil(compactBox.x + compactBox.width / 2),
    height: 600,
  })
  await expect(compactTip).toHaveAttribute('data-side', 'left')
  await page.locator('#scroll').evaluate((element) => {
    element.scrollTop = 100
  })
  await expect(compactTip).toBeHidden()
  await expect(compact).toBeFocused()
  await page.setViewportSize({ width: 150, height: 600 })
  await page.locator('#scroll').evaluate((element) => {
    element.scrollTop = 0
  })
  await expect
    .poll(async () => (await compact.boundingBox())!.y)
    .toBeGreaterThanOrEqual(0)
  await expect(compactTip).toBeHidden()
  await expect(compact).toBeFocused()
})
