import { expect, test } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { loginAsAdminInUi } from './accounts'

test('[web-admin-teachers/R1-S4] The page fits a phone screen', async ({
  page,
}) => {
  // given a teacher with a long email, created in the UI so a link is shown
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const email = `e2e-long-${unique}-${'x'.repeat(30)}@a-rather-long-domain-name.example.com`
  const name = 'Мария Александровна Иванова-Ковалёва-Смирнова'
  await page.setViewportSize({ width: 360, height: 800 })
  await loginAsAdminInUi(page)
  await page.getByLabel(en.uiLanguage.label).selectOption('ru')
  await page.getByRole('button', { name: ru.adminTeachers.add }).click()
  await page.getByLabel(ru.adminTeachers.create.name).fill(name)
  await page.getByLabel(ru.adminTeachers.create.email).fill(email)
  await page
    .getByLabel(ru.adminTeachers.create.nativeLanguage)
    .selectOption('de')

  // when the link is shown
  await page
    .getByRole('button', { name: ru.adminTeachers.create.submit })
    .click()
  const row = page.locator('tbody').getByRole('row').filter({ hasText: email })
  const follow = row.locator('xpath=following-sibling::tr[1]')
  await expect(
    follow.getByLabel(ru.issuedLink.label.replace('{{name}}', name)),
  ).toBeVisible()

  // then nothing scrolls sideways and the row's buttons are visible
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }))
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport)
  const buttons = row.getByRole('button')
  expect(await buttons.count()).toBeGreaterThan(0)
  for (const button of await buttons.all()) {
    await expect(button).toBeVisible()
    const box = await button.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(widths.viewport)
  }

  // Each badge keeps its own icon and fits within the viewport.
  for (const text of [
    ru.adminTeachers.status.WAITING,
    ru.adminTeachers.justAdded,
  ]) {
    const badge = row.getByText(text, { exact: true })
    await expect(badge).toBeVisible()
    await expect(badge.locator('svg')).toBeVisible()
    await expect(badge).toHaveCSS('white-space', 'nowrap')
    const box = await badge.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(widths.viewport)
  }

  // and the "Add teacher" dialog fits too
  await page.getByRole('button', { name: ru.adminTeachers.add }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const after = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }))
  expect(after.scroll).toBeLessThanOrEqual(after.viewport)
  const controls = dialog.locator('input, select, button')
  expect(await controls.count()).toBeGreaterThan(3)
  for (const control of await controls.all()) {
    await expect(control).toBeVisible()
    const box = await control.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(after.viewport)
  }
})

test('[web-admin-teachers/R2-S1] Admin creates a teacher', async ({ page }) => {
  // given a logged-in admin on /admin
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const name = `Created Teacher ${unique}`
  const email = `e2e-create-${unique}@example.com`
  await loginAsAdminInUi(page)

  // when the admin enters a name, a new email and a time zone, and submits
  await page.getByRole('button', { name: en.adminTeachers.add }).click()
  const nameField = page.getByLabel(en.adminTeachers.create.name)
  const emailField = page.getByLabel(en.adminTeachers.create.email)
  await nameField.fill(name)
  await emailField.fill(email)
  await page
    .getByLabel(en.adminTeachers.create.timeZone)
    .selectOption('Europe/Berlin')
  await page
    .getByLabel(en.adminTeachers.create.nativeLanguage)
    .selectOption('de')
  await page
    .getByRole('button', { name: en.adminTeachers.create.submit })
    .click()

  // then the dialog closes and the set-password link is shown with the new teacher's name
  await expect(page.getByRole('dialog')).toBeHidden()
  const row = page.locator('tbody').getByRole('row').first()
  const follow = row.locator('xpath=following-sibling::tr[1]')
  const link = follow.getByLabel(en.issuedLink.label.replace('{{name}}', name))
  await expect(link).toBeVisible()
  await expect(link).toHaveValue(
    /^https?:\/\/[^/]+(\/[^/#?]+)*\/set-password#token=.+/,
  )

  // and the following row contains one cell spanning all columns
  await expect(follow.getByRole('cell')).toHaveCount(1)
  await expect(follow.getByRole('cell')).toHaveAttribute('colspan', '4')
  await expect(follow.getByRole('cell')).toHaveAttribute('aria-colspan', '4')
  // and the first teacher row is the new teacher
  await expect(row).toContainText(email)
  await expect(row).toContainText(name)
  await expect(row).toContainText(en.adminTeachers.justAdded)
})
