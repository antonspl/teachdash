import { expect, test } from '@playwright/test'
import { mountMenu } from './fixtures/mountMenu'
import { settle, stableBox } from './layout'

test.describe('Menu fixture', () => {
  test.beforeEach(async ({ page }) => {
    await mountMenu(page)
  })

  test('[web-client/R35-S1] The native opener names and opens the menu by click, Enter or Space', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu', { name: 'Anna Petrova Teacher' })
    const first = menu.getByRole('menuitem', { name: 'Keep this view' })

    expect(await opener.evaluate((node) => node.tagName)).toBe('BUTTON')
    await expect(opener).toHaveAttribute('aria-haspopup', 'menu')

    for (const activation of ['click', 'Enter', 'Space']) {
      await expect(opener).toHaveAttribute('aria-expanded', 'false')
      if (activation === 'click') await opener.click()
      else await opener.press(activation)

      await expect(menu).toBeVisible()
      await expect(opener).toHaveAttribute('aria-expanded', 'true')
      await expect(opener).toHaveAttribute(
        'aria-controls',
        (await menu.getAttribute('id'))!,
      )
      const headingId = await menu.getAttribute('aria-labelledby')
      expect(headingId).toBeTruthy()
      const heading = page.locator(`[id="${headingId}"]`)
      await expect(heading).toHaveText(/Anna Petrova.*Teacher/)
      expect(
        await heading.evaluate((node) => (node as HTMLElement).tabIndex),
      ).toBe(-1)
      await expect(first).toBeFocused()
      await page.keyboard.press('Escape')
    }
  })

  test('[web-client/R35-S2] Arrow navigation wraps and Home and End reach the first and last actions', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    const actions = page.getByRole('menuitem')
    const first = actions.first()
    const middle = actions.nth(1)
    const last = actions.last()

    await expect(first).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(last).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(first).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(middle).toBeFocused()
    await page.keyboard.press('End')
    await expect(last).toBeFocused()
    await page.keyboard.press('Home')
    await expect(first).toBeFocused()
    for (const divider of await page.getByRole('separator').all()) {
      expect(
        await divider.evaluate((node) => (node as HTMLElement).tabIndex),
      ).toBe(-1)
    }
  })

  test('[web-client/R35-S3] Tab and Shift+Tab leave a middle action for the next and previous page control', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu')
    const middle = menu.getByRole('menuitem').nth(1)

    for (const [key, destination] of [
      ['Tab', 'After menu'],
      ['Shift+Tab', 'Before menu'],
    ]) {
      await opener.click()
      await page.keyboard.press('ArrowDown')
      await expect(middle).toBeFocused()
      await page.keyboard.press(key)

      await expect(menu).toBeHidden()
      await expect(opener).toHaveAttribute('aria-expanded', 'false')
      await expect(
        page.getByRole('textbox', { name: destination }),
      ).toBeFocused()
    }
  })

  test('[web-client/R35-S4] Escape restores focus to the opener', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu')
    await opener.click()
    await expect(menu.getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('Escape')

    await expect(menu).toBeHidden()
    await expect(opener).toHaveAttribute('aria-expanded', 'false')
    await expect(opener).toBeFocused()
  })

  test('[web-client/R35-S5] An outside click preserves resulting focus', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu')
    const outside = page.getByRole('textbox', { name: 'Before menu' })
    await opener.click()
    await expect(menu).toBeVisible()
    await settle(page)
    await stableBox(outside)
    await outside.click()

    await expect(menu).toBeHidden()
    await expect(opener).toHaveAttribute('aria-expanded', 'false')
    await expect(outside).toBeFocused()
  })

  test('[web-client/R35-S6] Pointer and keyboard selections invoke actions once and follow caller focus', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu')
    const sameView = menu.getByRole('menuitem', { name: 'Keep this view' })
    const nextView = menu.getByRole('menuitem', { name: 'Go to the next view' })
    const fixture = page.getByRole('main')

    for (const [index, activation] of ['click', 'Enter', 'Space'].entries()) {
      await opener.click()
      if (activation === 'click') await sameView.click()
      else await sameView.press(activation)

      await expect(fixture).toHaveAttribute(
        'data-same-view-selections',
        String(index + 1),
      )
      await expect(menu).toBeHidden()
      await expect(opener).toBeFocused()
    }

    for (const [index, activation] of ['click', 'Enter'].entries()) {
      await opener.click()
      if (activation === 'click') await nextView.click()
      else await nextView.press(activation)

      await expect(fixture).toHaveAttribute(
        'data-destination-selections',
        String(index + 1),
      )
      await expect(menu).toBeHidden()
      await expect(
        page.getByRole('heading', { name: 'Next view' }),
      ).toBeFocused()
    }
  })

  test('[web-client/R36-S5] Arrow keys, Home, End and Escape work across the radios', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu')
    const group = menu.getByRole('group', { name: 'Interface language' })
    const radios = group.getByRole('menuitemradio')
    const english = radios.nth(0)
    const russian = radios.nth(1)
    const first = menu.getByRole('menuitem', { name: 'See additional' })
    const last = menu.getByRole('menuitem', { name: 'Go to the next view' })

    await opener.click()
    await first.focus()
    await page.keyboard.press('ArrowDown')
    await expect(english).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(russian).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(last).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    await expect(last).toBeFocused()
    await page.keyboard.press('Home')
    await expect(menu.getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('End')
    await expect(last).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(russian).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(opener).toHaveAttribute('aria-expanded', 'false')
    await expect(opener).toBeFocused()
  })

  test('Radios expose aria-checked, a visible group label and their own lang', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    const menu = page.getByRole('menu')
    const group = menu.getByRole('group', { name: 'Interface language' })
    const labelId = await group.getAttribute('aria-labelledby')
    const label = page.locator(`[id="${labelId}"]`)
    await expect(label).toBeVisible()
    await expect(label).toHaveText('Interface language')
    expect(await label.evaluate((node) => node.tabIndex)).toBe(-1)
    expect(await label.getAttribute('aria-hidden')).toBeNull()

    const english = group.getByRole('menuitemradio', { name: 'English' })
    const russian = group.getByRole('menuitemradio', { name: 'Русский' })
    await expect(english).toHaveAttribute('aria-checked', 'true')
    await expect(russian).toHaveAttribute('aria-checked', 'false')
    await expect(english).toHaveAttribute('lang', 'en')
    await expect(russian).toHaveAttribute('lang', 'ru')
  })

  test('Enter, Space and click on a radio choose it, close the menu and focus the opener', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu')
    const fixture = page.getByRole('main')
    const russian = menu.getByRole('menuitemradio', { name: 'Русский' })

    for (const [index, activation] of ['click', 'Enter', 'Space'].entries()) {
      await opener.click()
      if (activation === 'click') await russian.click()
      else {
        await russian.focus()
        await russian.press(activation)
      }
      await expect(fixture).toHaveAttribute(
        'data-language-selections',
        String(index + 1),
      )
      await expect(fixture).toHaveAttribute('data-language', 'ru')
      await expect(menu).toBeHidden()
      await expect(opener).toBeFocused()
    }
    await opener.click()
    await expect(russian).toHaveAttribute('aria-checked', 'true')
  })

  test('A modified or non-primary click on a link item skips the handler, a plain click runs it', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const menu = page.getByRole('menu')
    const link = menu.getByRole('menuitem', { name: 'Go to the next view' })
    const fixture = page.getByRole('main')
    for (const options of [
      { modifiers: ['Shift' as const] },
      { modifiers: ['Alt' as const] },
      { modifiers: ['ControlOrMeta' as const] },
    ]) {
      await opener.click()
      // Keep the browser from leaving the page for a new window or download.
      await link.evaluate((node) =>
        node.addEventListener('click', (e) => e.preventDefault(), {
          once: true,
        }),
      )
      await link.click(options)
      await expect(menu).toBeHidden()
      await expect(fixture).toHaveAttribute('data-link-selections', '0')
    }
    // A middle click fires no click event, so the handler does not run either.
    await opener.click()
    await link.click({ button: 'middle' })
    await expect(fixture).toHaveAttribute('data-link-selections', '0')
    await link.click()
    await expect(fixture).toHaveAttribute('data-link-selections', '1')
  })

  test('[web-client/R34-S5] The opener tooltip stays hidden while the menu is open', async ({
    page,
  }) => {
    test.skip(
      !(await page.evaluate(() => matchMedia('(hover: hover)').matches)),
      'Requires mouse hover',
    )
    const opener = page.getByRole('button', { name: 'Menu', exact: true })
    const tooltip = page.getByText('Menu actions', { exact: true })
    await page.clock.install()
    await opener.hover()
    await page.clock.runFor(401)
    await expect(tooltip).toBeVisible()

    await opener.click()
    await expect(page.getByRole('menu')).toBeVisible()
    await expect(tooltip).toBeHidden()
    await page.getByRole('menuitem').first().hover()
    await opener.hover()

    await page.clock.runFor(401)
    await expect(tooltip).toBeHidden()
  })
})

for (const width of [1280, 360]) {
  test(`Menu fits the viewport and wraps localized labels at ${width} CSS px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await mountMenu(page, 'ru')
    const opener = page.getByRole('button', { name: 'Меню', exact: true })
    const menu = page.getByRole('menu')
    const label = menu.getByText(
      'Посмотреть дополнительные настройки языка интерфейса',
      { exact: true },
    )
    await opener.click()
    await expect(menu).toBeVisible()

    const menuBox = await stableBox(menu)
    const openerBox = await stableBox(opener)
    expect(menuBox.x).toBeGreaterThanOrEqual(0)
    expect(menuBox.y).toBeGreaterThanOrEqual(0)
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(width)
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(800)
    if (width === 360) {
      expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(openerBox.y)
      expect(
        Math.abs(menuBox.x + menuBox.width - openerBox.x - openerBox.width),
      ).toBeLessThanOrEqual(1)
    } else {
      expect(menuBox.x).toBeGreaterThanOrEqual(openerBox.x + openerBox.width)
    }

    await settle(page)
    const layout = await label.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      const box = node.getBoundingClientRect()
      const lines = Array.from(range.getClientRects())
      return {
        lineCount: lines.length,
        textFits: lines.every(
          (line) => line.left >= box.left && line.right <= box.right,
        ),
        pageFits:
          document.documentElement.scrollWidth ===
          document.documentElement.clientWidth,
      }
    })
    expect(layout.lineCount).toBeGreaterThan(1)
    expect(layout.textFits).toBe(true)
    expect(layout.pageFits).toBe(true)
  })
}

test('Escape closes the focused menu while an unrelated hovered tooltip is visible', async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'Requires a hover-capable primary input')
  await mountMenu(page, 'en', { competingTooltip: true })
  const opener = page.getByRole('button', { name: 'Menu', exact: true })
  const menu = page.getByRole('menu')
  const first = menu.getByRole('menuitem').first()
  const other = page.getByRole('button', { name: 'Close dialog', exact: true })
  const tip = page.getByText('Close dialog', { exact: true })

  await opener.click()
  await other.hover()
  await expect(tip).toBeVisible()
  await expect(first).toBeFocused()
  await page.keyboard.press('Escape')

  await expect(menu).toBeHidden()
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
  await expect(opener).toBeFocused()
  await expect(tip).toBeVisible()
})

test('A menu closes when its opener scrolls out of view and reopens on return', async ({
  page,
}) => {
  await mountMenu(page)
  await page.addStyleTag({ content: 'main { min-height: 200vh; }' })
  const opener = page.getByRole('button', { name: 'Menu', exact: true })
  const menu = page.getByRole('menu')
  const first = menu.getByRole('menuitem').first()

  await opener.click()
  await expect(first).toBeFocused()
  await page.evaluate(() => window.scrollTo(0, window.innerHeight))

  await expect(menu).toBeHidden()
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
  await expect(opener).toBeFocused()
  await expect(opener).not.toBeInViewport()

  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(opener).toBeInViewport()
  await opener.press('Enter')
  await expect(menu).toBeVisible()
  await expect(first).toBeFocused()
})

test('A custom trigger stays a native button and keeps the menu attributes', async ({
  page,
}) => {
  await mountMenu(page, 'en', { customTrigger: true })
  const opener = page.getByRole('button', { name: 'Menu', exact: true })
  const menu = page.getByRole('menu', { name: 'Anna Petrova Teacher' })

  expect(await opener.evaluate((node) => node.tagName)).toBe('BUTTON')
  await expect(opener).toHaveAttribute('aria-haspopup', 'menu')
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
  await opener.press('Enter')
  await expect(menu).toBeVisible()
  await expect(opener).toHaveAttribute('aria-expanded', 'true')
  await expect(opener).toHaveAttribute(
    'aria-controls',
    (await menu.getAttribute('id'))!,
  )
  await expect(menu.getByRole('menuitem').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})
