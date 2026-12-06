import { expect, test } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  createTeacherAndLoginInUi,
  expectUserName,
  goToProfile,
  logOut,
} from './accounts'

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
  const fits = () =>
    page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    )
  expect(await fits(), '/profile').toBe(true)
  await page
    .getByRole('button', { name: `${en.titleBar.back}: ${en.cabinet.teacher}` })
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
    name: `${ru.titleBar.back}: ${ru.cabinet.teacher}`,
  })
  const tooltip = page.locator('span[aria-hidden="true"]').filter({
    hasText: new RegExp(`^${ru.titleBar.back}$`),
  })
  const firstRow = page.getByText(ru.profile.email.replace('{{email}}', email))
  await expect(back).toBeVisible()
  await expect(firstRow).toBeVisible()
  await expect(tooltip).toBeHidden()

  if (hasTouch) {
    await back.tap()
    await expect(tooltip).toBeHidden()
  } else {
    // A pointer hover may reveal the tooltip only after the shared delay.
    await back.hover()
    await expect(tooltip).toBeVisible()
    const label = (await tooltip.boundingBox())!
    const trigger = (await back.boundingBox())!
    const row = (await firstRow.boundingBox())!
    const inset = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      return (
        parseFloat(style.getPropertyValue('--space-inline')) *
        parseFloat(style.fontSize)
      )
    })
    expect(label.x).toBeGreaterThanOrEqual(inset)
    expect(label.y).toBeGreaterThanOrEqual(inset)
    expect(label.x + label.width).toBeLessThanOrEqual(360 - inset)
    expect(label.y + label.height).toBeLessThanOrEqual(row.y)
    const gap = Math.max(
      label.x - (trigger.x + trigger.width),
      trigger.x - (label.x + label.width),
      label.y - (trigger.y + trigger.height),
      trigger.y - (label.y + label.height),
    )
    expect(gap).toBeGreaterThanOrEqual(4)
    await page.mouse.move(350, 790)
    await expect(tooltip).toBeHidden()

    await page.keyboard.press('Tab')
    await expect(back).toBeFocused()
    await expect(tooltip).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tooltip).toBeHidden()
    await expect(back).toBeFocused()
    await page.keyboard.press('Enter')
  }

  await expect(page).toHaveURL(/\/teacher$/)
  await expect(
    page.getByRole('heading', { name: ru.cabinet.teacher }),
  ).toBeFocused()
})
