import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import {
  createTeacherAndLoginInUi,
  expectUserName,
  fillLoginForm,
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

  await fillLoginForm(page, email, 'teacher-pass-1')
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

// Holds the matching request until `answer()`. Without an override the request then goes
// on to the backend; with one the page gets that problem instead.
async function holdUntilAnswered(page: Page, pattern: string, method: string) {
  let open: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    open = resolve
  })
  let override: { status: number; body: object } | undefined
  await page.route(pattern, async (route) => {
    if (route.request().method() !== method) {
      await route.fallback()
      return
    }
    await gate
    if (override) {
      await route.fulfill({
        status: override.status,
        contentType: 'application/problem+json',
        body: JSON.stringify(override.body),
      })
    } else {
      await route.fallback()
    }
  })
  return {
    answer: (failure?: { status: number; body: object }) => {
      override = failure
      open()
    },
  }
}

// A 400 with no field errors, so the message stays in the form (R17 does not apply).
const wrongPasswordNoErrors = {
  status: 400,
  body: { status: 400, code: 'WRONG_PASSWORD' },
}

async function profileTeacher(
  page: Page,
  playwright: Parameters<typeof createTeacherAndLoginInUi>[1],
  baseURL: string | undefined,
) {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await goToProfile(page)
  await expect(page).toHaveURL(/\/profile$/)
}

async function fillPasswords(page: Page, current = 'teacher-pass-1') {
  await page
    .getByLabel(en.profile.currentPassword, { exact: true })
    .fill(current)
  await page
    .getByLabel(en.profile.newPassword, { exact: true })
    .fill('teacher-pass-2')
  await page
    .getByLabel(en.profile.repeatPassword, { exact: true })
    .fill('teacher-pass-2')
}

test('[web-profile/R5-S1] Save from the button keeps focus on it', async ({
  page,
  playwright,
  baseURL,
}) => {
  await profileTeacher(page, playwright, baseURL)
  const save = page.getByRole('button', { name: en.profile.save })
  const hold = await holdUntilAnswered(page, '**/api/me', 'PATCH')
  await save.focus()

  await page.keyboard.press('Enter')
  await expect(page.getByLabel(en.profile.name)).toBeDisabled()
  hold.answer()

  await expect(page.getByText(en.profile.saved)).toBeVisible()
  await expect(save).toBeFocused()
  await expect(page.getByLabel(en.profile.name)).toBeEnabled()
})

test('[web-profile/R5-S2] Enter in a field returns focus to that field', async ({
  page,
  playwright,
  baseURL,
}) => {
  await profileTeacher(page, playwright, baseURL)
  const name = page.getByLabel(en.profile.name)

  for (const failure of [undefined, { status: 500, body: { status: 500 } }]) {
    const hold = await holdUntilAnswered(page, '**/api/me', 'PATCH')
    await name.focus()
    await page.keyboard.press('Enter')
    await expect(name).toBeDisabled()
    hold.answer(failure)

    await expect(
      failure
        ? page.getByText(en.errors.generic)
        : page.getByText(en.profile.saved),
    ).toBeVisible()
    await expect(name).toBeFocused()
    await expect(
      page.getByRole('button', { name: en.profile.save }),
    ).toBeEnabled()
    await page.unroute('**/api/me')
  }
})

test('[web-profile/R5-S4] A password change puts focus on its button', async ({
  page,
  playwright,
  baseURL,
}) => {
  await profileTeacher(page, playwright, baseURL)
  await fillPasswords(page)
  const hold = await holdUntilAnswered(page, '**/api/me/password', 'POST')
  await page.getByLabel(en.profile.repeatPassword, { exact: true }).focus()

  await page.keyboard.press('Enter')
  hold.answer()

  await expect(page.getByText(en.profile.passwordChanged)).toBeVisible()
  await expect(
    page.getByLabel(en.profile.currentPassword, { exact: true }),
  ).toHaveValue('')
  await expect(
    page.getByRole('button', { name: en.profile.changePassword }),
  ).toBeFocused()
})

test('[web-profile/R5-S5] A failed password change returns focus to the control that had it', async ({
  page,
  playwright,
  baseURL,
}) => {
  await profileTeacher(page, playwright, baseURL)
  await fillPasswords(page, 'not-the-password')
  const change = page.getByRole('button', { name: en.profile.changePassword })
  const hold = await holdUntilAnswered(page, '**/api/me/password', 'POST')
  await change.focus()

  await page.keyboard.press('Enter')
  hold.answer(wrongPasswordNoErrors)

  await expect(page.getByText(en.profile.wrongPassword)).toBeVisible()
  await expect(
    page.getByLabel(en.profile.currentPassword, { exact: true }),
  ).toHaveValue('not-the-password')
  await expect(change).toBeFocused()

  // with a field error the focus is the field's (web-client R17)
  await page.unroute('**/api/me/password')
  const second = await holdUntilAnswered(page, '**/api/me/password', 'POST')
  await change.focus()
  await page.keyboard.press('Enter')
  second.answer({
    status: 400,
    body: {
      status: 400,
      code: 'WRONG_PASSWORD',
      errors: [{ field: 'currentPassword', code: 'WRONG_PASSWORD' }],
    },
  })
  await expect(
    page.getByLabel(en.profile.currentPassword, { exact: true }),
  ).toBeFocused()
})

// The browser's own click focus differs (Safari and touch do not focus a button), so the
// test forces it: the button never takes the focus on mousedown, and the focus is checked
// when the form submits.
test('[web-profile/R5-S6] A click that does not focus the button still ends on it', async ({
  page,
  playwright,
  baseURL,
}) => {
  await profileTeacher(page, playwright, baseURL)
  await page.evaluate(() => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    for (const button of document.querySelectorAll('button[type="submit"]')) {
      button.addEventListener('mousedown', (event) => event.preventDefault())
    }
    document.addEventListener(
      'submit',
      () => {
        ;(window as unknown as { activeAtSubmit: string }).activeAtSubmit =
          document.activeElement?.tagName ?? 'none'
      },
      true,
    )
  })
  const activeAtSubmit = () =>
    page.evaluate(
      () => (window as unknown as { activeAtSubmit: string }).activeAtSubmit,
    )

  const save = page.getByRole('button', { name: en.profile.save })
  const hold = await holdUntilAnswered(page, '**/api/me', 'PATCH')
  await save.click()
  await expect(page.getByLabel(en.profile.name)).toBeDisabled()
  expect(await activeAtSubmit()).toBe('BODY')
  hold.answer()
  await expect(page.getByText(en.profile.saved)).toBeVisible()
  await expect(save).toBeFocused()

  await fillPasswords(page, 'not-the-password')
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  )
  const change = page.getByRole('button', { name: en.profile.changePassword })
  const failing = await holdUntilAnswered(page, '**/api/me/password', 'POST')
  await change.click()
  expect(await activeAtSubmit()).toBe('BODY')
  failing.answer(wrongPasswordNoErrors)
  await expect(page.getByText(en.profile.wrongPassword)).toBeVisible()
  await expect(change).toBeFocused()
})
