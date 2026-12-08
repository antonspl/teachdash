import { expect, test } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  createTeacherAndLoginInUi,
  expectUserName,
  goToProfile,
  logOut,
} from './accounts'
import { holdRequest } from './hold'
import { settle, stableBox } from './layout'

test('[web-profile/R2-S1] Saved profile survives a reload', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await goToProfile(page)
  await expect(page).toHaveURL(/\/profile$/)

  await page.getByLabel(en.profile.name).fill('Anna S.')
  await page.getByLabel(en.profile.timeZone).selectOption('Asia/Dubai')
  await page.getByRole('button', { name: en.profile.save }).click()
  await expect(page.getByText(en.profile.saved)).toBeVisible()
  await page.reload()

  await expectUserName(page, /^Anna S\./)
  await expect(page.getByLabel(en.profile.name)).toHaveValue('Anna S.')
  await expect(page.getByLabel(en.profile.timeZone)).toHaveValue('Asia/Dubai')
})

test('[web-profile/R3-S1] Password change keeps the user logged in', async ({
  page,
  playwright,
  baseURL,
}) => {
  const { email } = await createTeacherAndLoginInUi(
    page,
    playwright,
    baseURL,
    'Anna',
  )
  await goToProfile(page)
  await expect(page).toHaveURL(/\/profile$/)

  await page
    .getByLabel(en.profile.currentPassword, { exact: true })
    .fill('teacher-pass-1')
  await page
    .getByLabel(en.profile.newPassword, { exact: true })
    .fill('teacher-pass-2')
  await page
    .getByLabel(en.profile.repeatPassword, { exact: true })
    .fill('teacher-pass-2')
  await page.getByRole('button', { name: en.profile.changePassword }).click()
  await expect(page.getByText(en.profile.passwordChanged)).toBeVisible()
  await expect(page).toHaveURL(/\/profile$/)

  // A save right after uses the new session and CSRF token.
  await page.getByLabel(en.profile.name).fill('Anna S.')
  await page.getByRole('button', { name: en.profile.save }).click()
  await expect(page.getByText(en.profile.saved)).toBeVisible()

  await logOut(page)
  await expect(page).toHaveURL(/\/login$/)

  await page.getByLabel(en.login.email).fill(email)
  await page
    .getByLabel(en.login.password, { exact: true })
    .fill('teacher-pass-1')
  await page.getByRole('button', { name: en.login.submit }).click()
  await expect(page.getByText(en.errors.INVALID_CREDENTIALS)).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)

  await page
    .getByLabel(en.login.password, { exact: true })
    .fill('teacher-pass-2')
  await page.getByRole('button', { name: en.login.submit }).click()
  await expect(page).toHaveURL(/\/teacher$/)
})

test('[web-profile/R1-S5] Page fits a phone', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a teacher with a 200-character name without spaces, on a 360-pixel screen
  await page.setViewportSize({ width: 360, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'W'.repeat(200))

  // when /profile is opened, and then /teacher
  await goToProfile(page)
  await expect(page).toHaveURL(/\/profile$/)
  await expect(
    page.getByRole('heading', { name: en.profile.title }),
  ).toBeVisible()

  // then neither page scrolls sideways, measured with the name on the page
  await expectUserName(page, 'W'.repeat(200))
  const fits = async () => {
    await settle(page)
    return page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    )
  }
  expect(await fits(), '/profile').toBe(true)
  await page
    .getByRole('button', { name: `${en.titleBar.back}: ${en.rail.courses}` })
    .click()
  await expect(page).toHaveURL(/\/teacher$/)
  await expectUserName(page, 'W'.repeat(200))
  expect(await fits(), '/teacher').toBe(true)
})

test('[web-profile/R1-S4] The localized Back control has a safe tooltip and works on touch', async ({
  page,
  playwright,
  baseURL,
  hasTouch,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const { email } = await createTeacherAndLoginInUi(
    page,
    playwright,
    baseURL,
    'Back tooltip teacher',
  )
  await page.evaluate(() => localStorage.setItem('teachdash.lang', 'ru'))
  await page.goto('/Profile/')
  const back = page.getByRole('button', {
    name: `${ru.titleBar.back}: ${ru.rail.courses}`,
  })
  const tooltip = page.locator('span[aria-hidden="true"]').filter({
    hasText: new RegExp(`^${ru.titleBar.back}$`),
  })
  const firstRow = page.getByText(ru.profile.email.replace('{{email}}', email))
  await expect(back).toBeVisible()
  await expect(firstRow).toBeVisible()
  await expect(tooltip).toBeHidden()

  if (hasTouch) {
    await page.keyboard.press('Tab')
    await back.focus()
    await expect(back).toBeFocused()
    expect(await back.evaluate((node) => node.matches(':focus-visible'))).toBe(
      true,
    )
    await expect(tooltip).toBeHidden()
    await back.dispatchEvent('pointerenter', { pointerType: 'touch' })
    await expect(page).toHaveURL(/\/Profile\/$/)
    await expect(back).toBeVisible()
    await expect(tooltip).toBeHidden()
    await back.tap()
  } else {
    const inset = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      return (
        parseFloat(style.getPropertyValue('--space-inline')) *
        parseFloat(style.fontSize)
      )
    })
    const safeTooltip = async (protectedRow: typeof firstRow) => {
      await expect(tooltip).toBeVisible()
      await expect
        .poll(async () => {
          const label = (await tooltip.boundingBox())!
          const row = (await protectedRow.boundingBox())!
          return Math.max(
            label.x - (row.x + row.width),
            row.x - (label.x + label.width),
            label.y - (row.y + row.height),
            row.y - (label.y + label.height),
          )
        })
        .toBeGreaterThanOrEqual(0)
      const label = await stableBox(tooltip)
      const trigger = await stableBox(back)
      expect(label.x).toBeGreaterThanOrEqual(inset)
      expect(label.y).toBeGreaterThanOrEqual(inset)
      expect(label.x + label.width).toBeLessThanOrEqual(360 - inset)
      expect(label.y + label.height).toBeLessThanOrEqual(800 - inset)
      const gap = Math.max(
        label.x - (trigger.x + trigger.width),
        trigger.x - (label.x + label.width),
        label.y - (trigger.y + trigger.height),
        trigger.y - (label.y + label.height),
      )
      expect(gap).toBeGreaterThanOrEqual(4)
      return label.height
    }

    await back.hover()
    const tooltipHeight = await safeTooltip(firstRow)
    await page.mouse.move(350, 700)
    await expect(tooltip).toBeHidden()
    // The skip link is the first Tab stop, the Back button the second
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(back).toBeFocused()
    await safeTooltip(firstRow)

    // A viewport shorter than the tooltip leaves no safe placement on any side.
    const shortHeight = Math.floor(tooltipHeight)
    await page.setViewportSize({ width: 360, height: shortHeight })
    await expect(back).toBeFocused()
    const shortBack = await stableBox(back)
    expect(shortBack.y).toBeLessThan(shortHeight - inset)
    expect(shortBack.y + shortBack.height).toBeGreaterThan(inset)
    await expect(tooltip).toBeHidden()
    await page.setViewportSize({ width: 360, height: 800 })
    await safeTooltip(firstRow)
    await page.keyboard.press('Escape')
    await expect(tooltip).toBeHidden()
    await expect(back).toBeFocused()

    // Keep hovering Back as the failed request inserts the first content row.
    const logout = await holdRequest(page, '**/api/auth/logout', 'POST')
    const profile = page.getByRole('button', { name: ru.header.profile })
    await profile.click()
    await page.getByRole('menuitem', { name: ru.header.logout }).click()
    const alert = page.getByRole('alert')
    try {
      await expect(profile).toBeFocused()
      await expect(alert).toHaveCount(0)
      await back.hover()
      await safeTooltip(firstRow)
    } finally {
      logout.release()
    }
    await expect(alert).toHaveText(ru.header.logoutError)
    await expect(profile).toBeFocused()
    await safeTooltip(alert)
    await logout.stop()
    await page.mouse.move(350, 700)
    await expect(tooltip).toBeHidden()
    await page.keyboard.press('Tab')
    await back.focus()
    await expect(back).toBeFocused()
    await safeTooltip(alert)
    await page.keyboard.press('Escape')
    await expect(tooltip).toBeHidden()
    await expect(back).toBeFocused()
    await page.keyboard.press('Enter')
  }

  await expect(page).toHaveURL(/\/teacher$/)
  await expect(
    page.getByRole('heading', { name: ru.rail.courses }),
  ).toBeFocused()
})
