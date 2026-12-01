import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  createTeacher,
  createTeacherAndLoginInUi,
  loginAsAdminInUi,
} from './accounts'

async function loginWide(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
  size = { width: 1280, height: 800 },
) {
  await page.setViewportSize(size)
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
}

// A token resolved the way the page resolves it, as the computed value of a probe.
function tokenOf(page: Page, property: string, token: string) {
  return page.evaluate(
    ([prop, name]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(prop, `var(${name})`)
      document.body.append(probe)
      const value = getComputedStyle(probe).getPropertyValue(prop)
      probe.remove()
      return value
    },
    [property, token],
  )
}

test.describe('Desktop rail', () => {
  test.skip(({ isMobile }) => isMobile, 'The rail runs at 64rem and wider')

  test('[web-client/R36-S4] The menu opens to the right of the button, top aligned, inside the viewport', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    const trigger = page.getByRole('button', { name: en.header.profile })
    await trigger.click()
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    await expect(
      menu.getByRole('menuitem', { name: en.header.profile }),
    ).toBeFocused()

    const box = (await menu.boundingBox())!
    const anchor = (await trigger.boundingBox())!
    const viewport = page.viewportSize()!
    expect(box.x).toBeGreaterThanOrEqual(anchor.x + anchor.width)
    expect(Math.abs(box.y - anchor.y)).toBeLessThanOrEqual(1)
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  })

  test('[web-client/R36-S5] Arrow keys, Escape and Tab work in the Profile menu', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    await page.getByRole('button', { name: en.header.profile }).click()
    await expect(page).toHaveURL(/\/teacher$/)
    const menu = page.getByRole('menu')
    const focusedName = async () =>
      (await page.evaluate(() => document.activeElement?.textContent)) ?? ''

    expect(await focusedName()).toBe(en.header.profile)
    const visited: string[] = []
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown']) {
      await page.keyboard.press(key)
      visited.push(await focusedName())
    }
    expect(visited).toEqual([
      'English',
      'Русский',
      en.header.logout,
      en.header.profile,
    ])
    await page.keyboard.press('End')
    expect(await focusedName()).toBe(en.header.logout)
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowUp')
    expect(await focusedName()).toBe(en.header.logout)

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    const trigger = page.getByRole('button', { name: en.header.profile })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()

    // Tab closes the menu and moves on to the next control in page order
    await page.goto('/profile')
    await trigger.click()
    await expect(menu).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(menu).toBeHidden()
    await expect(page.getByLabel(en.profile.name)).toBeFocused()
  })

  test('[web-client/R36-S6] Choosing a language by click, Enter and Space', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    for (const choice of ['click', 'Enter', 'Space']) {
      await page.getByRole('button', { name: en.header.profile }).click()
      const radio = page.getByRole('menuitemradio', { name: 'Русский' })
      if (choice === 'click') await radio.click()
      else {
        await radio.focus()
        await page.keyboard.press(choice === 'Space' ? ' ' : choice)
      }

      const trigger = page.getByRole('button', { name: ru.header.profile })
      await expect(trigger).toBeFocused()
      await expect(page.getByRole('menu')).toBeHidden()
      await expect(
        page.getByRole('heading', { name: ru.cabinet.teacher }),
      ).toBeVisible()
      expect(
        await page.evaluate(() => localStorage.getItem('teachdash.lang')),
      ).toBe('ru')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(
        'ru',
      )

      // the chosen radio: checked, a check icon, weight 600, texts aligned
      await trigger.click()
      const russian = page.getByRole('menuitemradio', { name: 'Русский' })
      const english = page.getByRole('menuitemradio', { name: 'English' })
      await expect(russian).toHaveAttribute('aria-checked', 'true')
      await expect(english).toHaveAttribute('aria-checked', 'false')
      await expect(russian.locator('svg')).toBeVisible()
      await expect(english.locator('svg')).toHaveCount(0)
      expect(
        await russian.evaluate((node) => getComputedStyle(node).fontWeight),
      ).toBe(await tokenOf(page, 'font-weight', '--weight-strong'))
      expect(
        await english.evaluate((node) => getComputedStyle(node).fontWeight),
      ).toBe(await tokenOf(page, 'font-weight', '--weight-regular'))
      const x = (item: typeof russian) =>
        item
          .locator('span')
          .last()
          .evaluate((node) => node.getBoundingClientRect().x)
      expect(await x(russian)).toBe(await x(english))

      // back to English
      await english.click()
      await expect(
        page.getByRole('heading', { name: en.cabinet.teacher }),
      ).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(
        'en',
      )
    }
  })

  test('[web-client/R36-S3] The Profile button keeps its accent bar and shows the open fill', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    await page.goto('/profile')
    const trigger = page.getByRole('button', { name: en.header.profile })
    await expect(trigger).toHaveAttribute('aria-current', 'page')
    const look = () =>
      trigger.evaluate((node) => ({
        background: getComputedStyle(node).backgroundColor,
        weight: getComputedStyle(node).fontWeight,
        bar: getComputedStyle(node, '::before').width,
        barColour: getComputedStyle(node, '::before').backgroundColor,
      }))
    const surface = await tokenOf(page, 'background-color', '--color-surface')
    const sunken = await tokenOf(
      page,
      'background-color',
      '--color-surface-sunken',
    )
    const accent = await tokenOf(page, 'background-color', '--color-accent')
    const bar = await tokenOf(page, 'width', '--selection-bar-width')

    // closed: the white current look
    await page.mouse.move(0, 0)
    await expect.poll(look).toMatchObject({
      background: surface,
      bar,
      barColour: accent,
    })

    // open: the bar stays, the fill is the sunken one
    await trigger.click()
    await expect.poll(look).toMatchObject({
      background: sunken,
      bar,
      barColour: accent,
    })
  })

  test('[web-client/R36-S3] The current item and the current Profile button have an accent icon, the chevron stays muted', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    const accent = await tokenOf(page, 'color', '--color-accent')
    const muted = await tokenOf(page, 'color', '--color-text-muted')
    const colour = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((node) => getComputedStyle(node).color)
    const nav = 'nav[aria-label] a[aria-current="page"] > svg'
    const profileIcon = 'button[aria-current="page"] > span > svg:first-child'
    const chevron = 'button[aria-current="page"] > span > svg:last-child'

    // on /teacher the nav item is current; the Profile trigger is not
    await page.mouse.move(0, 0)
    await expect.poll(() => colour(nav)).toBe(accent)
    const idle = page.getByRole('button', { name: en.header.profile })
    expect(
      await idle
        .locator('svg')
        .first()
        .evaluate((n) => getComputedStyle(n).color),
    ).toBe(muted)

    // on /profile the Profile icon is accent, its chevron muted, the nav icon muted
    await page.goto('/profile')
    await expect(idle).toHaveAttribute('aria-current', 'page')
    await page.mouse.move(0, 0)
    await expect.poll(() => colour(profileIcon)).toBe(accent)
    await expect.poll(() => colour(chevron)).toBe(muted)
    const link = page
      .getByRole('navigation', { name: en.rail.label })
      .getByRole('link')
    expect(
      await link.locator('svg').evaluate((n) => getComputedStyle(n).color),
    ).toBe(muted)
  })

  test('[web-client/R36-S1] A pressed non-current rail item and the closed Profile button show the pressed fill', async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.skip(
      ({ hasTouch }) => hasTouch,
      'The primary input must support hover',
    )
    await loginWide(page, playwright, baseURL)
    const pressed = await tokenOf(
      page,
      'background-color',
      '--color-neutral-background',
    )
    const background = (item: ReturnType<Page['locator']>) =>
      item.evaluate((node) => getComputedStyle(node).backgroundColor)

    // the Profile trigger on /teacher, then the nav link on /profile
    const trigger = page.getByRole('button', { name: en.header.profile })
    const link = page
      .getByRole('navigation', { name: en.rail.label })
      .getByRole('link')
    for (const [path, item] of [
      ['/teacher', trigger],
      ['/profile', link],
    ] as const) {
      await page.goto(path)
      await expect(item).toBeVisible()
      const box = (await item.boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await expect.poll(() => background(item)).toBe(pressed)
      await page.mouse.up()
    }
  })

  test('[web-client/R36-S9] The focused page h1 ring wraps its text, not the whole column', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    await page.getByRole('button', { name: en.header.profile }).click()
    await page.getByRole('menuitem', { name: en.header.profile }).press('Enter')
    const title = page.getByRole('heading', { level: 1 })
    await expect(title).toBeFocused()
    const widths = await title.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return {
        heading: node.getBoundingClientRect().width,
        text: range.getBoundingClientRect().width,
        column: node.parentElement!.getBoundingClientRect().width,
      }
    })
    expect(widths.heading).toBeLessThan(widths.column / 2)
    expect(widths.heading).toBeLessThanOrEqual(widths.text + 1)
  })

  test('[web-client/R36-S12] Russian labels wrap and the rail stays in view', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL, { width: 1280, height: 400 })
    await page.evaluate(() => localStorage.setItem('teachdash.lang', 'ru'))
    for (const width of [1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 400 })
      await page.goto('/profile')
      await page.getByRole('button', { name: ru.header.profile }).waitFor()
      await page.goto('/teacher')
      const nav = page.getByRole('navigation', { name: ru.rail.label })
      const item = nav.getByRole('link', { name: ru.cabinet.teacher })
      await expect(item).toBeVisible()
      await page.goto('/profile')
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      const rail = page
        .getByRole('navigation', { name: ru.rail.label })
        .locator('..')
      const box = (await rail.boundingBox())!
      expect(box.y, `${width}: rail top`).toBe(0)
      expect(box.height, `${width}: rail height`).toBe(400)
      expect(`${box.width}px`, `${width}: rail width`).toBe(
        await tokenOf(page, 'width', '--rail-width'),
      )
      const link = page
        .getByRole('navigation', { name: ru.rail.label })
        .getByRole('link')
      expect(await link.innerText()).toBe(ru.cabinet.teacher)
      const clipped = await link.evaluate(
        (node) =>
          node.scrollWidth > node.clientWidth ||
          node.scrollHeight > node.clientHeight,
      )
      expect(clipped, `${width}: label clipped`).toBe(false)
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true)
      await link.hover()
      await page.waitForTimeout(600)
      await expect(page.getByRole('tooltip')).toHaveCount(0)
    }
  })

  test('[web-client/R36-S13] The main area is a size container named main', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    const column = page.getByRole('main').locator('..')
    const styles = () =>
      column.evaluate((node) => {
        const style = getComputedStyle(node)
        return { name: style.containerName, type: style.containerType }
      })
    expect(await styles()).toEqual({ name: 'main', type: 'inline-size' })

    // the content keeps its width and sits at the left of the column
    const main = (await page.getByRole('main').boundingBox())!
    const rail = await tokenOf(page, 'width', '--rail-width')
    expect(main.x).toBe(parseFloat(rail))
    expect(main.width).toBeLessThanOrEqual(
      parseFloat(await tokenOf(page, 'width', '--content-width')) + 1,
    )

    // the Menu keeps its viewport coordinates
    await page.getByRole('button', { name: en.header.profile }).click()
    const menu = (await page.getByRole('menu').boundingBox())!
    const anchor = (await page
      .getByRole('button', { name: en.header.profile })
      .boundingBox())!
    expect(menu.x).toBeGreaterThanOrEqual(anchor.x + anchor.width)
    expect(Math.abs(menu.y - anchor.y)).toBeLessThanOrEqual(1)
  })

  test('[web-client/R36-S1] The chevron sits in the icon row and the word stays centred under the icon', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    for (const [lang, name] of [
      ['en', en.header.profile],
      ['ru', ru.header.profile],
    ] as const) {
      if (lang === 'ru') {
        await page.getByRole('button', { name: en.header.profile }).click()
        await page.getByRole('menuitemradio', { name: 'Русский' }).click()
      }
      const trigger = page.getByRole('button', { name })
      const result = await trigger.evaluate((button) => {
        const [icon, chevron] = [...button.querySelectorAll('svg')].map((svg) =>
          svg.getBoundingClientRect(),
        )
        const word = button.lastElementChild!
        const range = document.createRange()
        range.selectNodeContents(word)
        const text = range.getBoundingClientRect()
        const box = button.getBoundingClientRect()
        const mid = (rect: { left: number; right: number }) =>
          (rect.left + rect.right) / 2
        return {
          chevronRightOfIcon: chevron.left >= icon.right,
          sameRow:
            chevron.top >= icon.top - 1 && chevron.bottom <= icon.bottom + 1,
          iconCentred: Math.abs(mid(icon) - mid(box)) <= 1,
          wordCentred: Math.abs(mid(text) - mid(icon)) <= 1,
          inside:
            chevron.right <= box.right &&
            text.left >= box.left &&
            text.right <= box.right,
          oneLine:
            text.height <= parseFloat(getComputedStyle(word).lineHeight) * 1.5,
        }
      })
      expect(result, lang).toEqual({
        chevronRightOfIcon: true,
        sameRow: true,
        iconCentred: true,
        wordCentred: true,
        inside: true,
        oneLine: true,
      })
    }
  })

  test('[web-client/R36-S13] The tooltip of a dialog keeps its viewport position inside the container', async ({
    page,
    hasTouch,
  }) => {
    test.skip(hasTouch, 'The primary input must support hover')
    await page.setViewportSize({ width: 1280, height: 800 })
    await loginAsAdminInUi(page)
    await page.getByRole('button', { name: en.adminTeachers.add }).click()
    const dialog = page.getByRole('dialog')
    const close = dialog.getByRole('button', { name: en.ui.closeDialog })
    await page.keyboard.press('Shift+Tab')
    await expect(close).toBeFocused()
    const tip = close.locator('xpath=following-sibling::*[1]')
    await expect(tip).toBeVisible()

    // the tooltip sits next to its button, in viewport coordinates, and inside the window
    const anchor = (await close.boundingBox())!
    const label = (await tip.boundingBox())!
    const viewport = page.viewportSize()!
    expect(label.x).toBeGreaterThanOrEqual(0)
    expect(label.y).toBeGreaterThanOrEqual(0)
    expect(label.x + label.width).toBeLessThanOrEqual(viewport.width)
    expect(label.y + label.height).toBeLessThanOrEqual(viewport.height)
    const gapX = Math.max(
      anchor.x - (label.x + label.width),
      label.x - (anchor.x + anchor.width),
      0,
    )
    const gapY = Math.max(
      anchor.y - (label.y + label.height),
      label.y - (anchor.y + anchor.height),
      0,
    )
    expect(Math.max(gapX, gapY)).toBeLessThanOrEqual(16)
    expect(gapX === 0 && gapY === 0).toBe(false)
  })

  test('[web-client/R36-S8] Enter on the Profile link opens the page without a second startup check', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    const startupChecks: string[] = []
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/me') {
        startupChecks.push(request.url())
      }
    })
    await page.goto('/teacher')
    await expect(
      page.getByRole('heading', { name: en.cabinet.teacher }),
    ).toBeVisible()
    await page.getByRole('button', { name: en.header.profile }).click()
    const link = page.getByRole('menuitem', { name: en.header.profile })
    await expect(link).toBeFocused()

    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/profile$/)
    const title = page.getByRole('heading', { name: en.profile.title })
    await expect(title).toBeFocused()
    await expect(page.getByRole('menu')).toBeHidden()
    expect(startupChecks).toHaveLength(1)
  })

  test('[web-client/R36-S6] Every menu item icon is muted, the check included', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await loginWide(page, playwright, baseURL)
    await page.getByRole('button', { name: en.header.profile }).click()
    const muted = await tokenOf(page, 'color', '--color-text-muted')
    const text = await tokenOf(page, 'color', '--color-text')
    expect(muted).not.toBe(text)
    const items = page.getByRole('menu').locator('[role^="menuitem"]')
    expect(await items.count()).toBe(4)
    const colors = await items.evaluateAll((nodes) =>
      nodes.flatMap((node) =>
        [...node.querySelectorAll('svg')].map(
          (icon) => getComputedStyle(icon).color,
        ),
      ),
    )
    expect(colors).toHaveLength(3)
    expect(new Set(colors)).toEqual(new Set([muted]))
  })

  test('[web-client/R36-S14] The rail replaces the header exactly at 64rem', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1023, height: 800 })
    await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
    await expect(page.getByRole('banner')).toBeVisible()
    await expect(
      page.getByRole('navigation', { name: en.rail.label }),
    ).toHaveCount(0)

    await page.setViewportSize({ width: 1024, height: 800 })
    await expect(
      page.getByRole('navigation', { name: en.rail.label }),
    ).toBeVisible()
    await expect(page.getByRole('banner')).toHaveCount(0)
  })

  test('[web-client/R36-S19] Create teacher sits right-aligned in main, with no bar of its own', async ({
    page,
    playwright,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await createTeacher(await playwright.request.newContext({ baseURL }))
    await loginAsAdminInUi(page)
    const action = page.getByRole('button', { name: en.adminTeachers.add })
    await expect(action).toBeVisible()
    const result = await action.evaluate((node) => {
      const main = document.querySelector('main')!
      const bar = node.parentElement!
      const barStyle = getComputedStyle(bar)
      const mainStyle = getComputedStyle(main)
      const mainBox = main.getBoundingClientRect()
      const title = main.querySelector('h1')!.getBoundingClientRect()
      return {
        inMain: main.contains(node),
        above: node.getBoundingClientRect().bottom <= title.top,
        rightGap:
          mainBox.right -
          parseFloat(mainStyle.paddingRight) -
          node.getBoundingClientRect().right,
        background: barStyle.backgroundColor,
        border: barStyle.borderTopWidth + barStyle.borderBottomWidth,
        padding: barStyle.paddingTop + barStyle.paddingLeft,
      }
    })
    expect(result.inMain).toBe(true)
    expect(result.above).toBe(true)
    expect(Math.abs(result.rightGap)).toBeLessThanOrEqual(1)
    expect(result.background).toBe('rgba(0, 0, 0, 0)')
    expect(result.border).toBe('0px0px')
    expect(result.padding).toBe('0px0px')
  })
})

test('[web-client/R36-S2] At 360 px the header stays, and widening swaps it for the rail', async ({
  page,
  playwright,
  baseURL,
  isMobile,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')

  await expect(page.getByRole('banner')).toBeVisible()
  await expect(
    page.getByRole('button', { name: en.header.profile }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: en.header.logout }),
  ).toBeVisible()
  await expect(
    page.getByRole('combobox', { name: en.uiLanguage.label }),
  ).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: en.rail.label }),
  ).toHaveCount(0)

  // widening runs on the desktop project; a phone project keeps its own window
  if (isMobile) return
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(
    page.getByRole('navigation', { name: en.rail.label }),
  ).toBeVisible()
  await expect(page.getByRole('banner')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: en.header.logout }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: en.header.profile }),
  ).toHaveCount(1)
})

test('[web-client/R36-S13] At 360 px the main area is a size container named main', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
  const column = page.getByRole('main').locator('..')
  expect(
    await column.evaluate((node) => {
      const style = getComputedStyle(node)
      return { name: style.containerName, type: style.containerType }
    }),
  ).toEqual({ name: 'main', type: 'inline-size' })

  // the content keeps its width and its place at the left of the screen
  const main = (await page.getByRole('main').boundingBox())!
  expect(main.x).toBe(0)
  expect(main.width).toBeLessThanOrEqual(360)
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true)
})

test('[web-client/R36-S19] Below 64rem Create teacher sits under the header as before', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await createTeacher(await playwright.request.newContext({ baseURL }))
  await loginAsAdminInUi(page)
  const action = page.getByRole('button', { name: en.adminTeachers.add })
  await expect(action).toBeVisible()
  const result = await action.evaluate((node) => {
    const header = document.querySelector('header')!.getBoundingClientRect()
    const box = node.getBoundingClientRect()
    return {
      inMain: document.querySelector('main')!.contains(node),
      underHeader: box.top >= header.bottom,
      rightGap: document.documentElement.clientWidth - box.right,
    }
  })
  expect(result.inMain).toBe(false)
  expect(result.underHeader).toBe(true)
  expect(result.rightGap).toBe(
    parseFloat(await tokenOf(page, 'width', '--space-group')),
  )
})
