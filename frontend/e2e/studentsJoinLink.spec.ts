import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, pageOf } from './accounts'
import { settle, stableBox } from './layout'

declare const process: { platform: string }

const longLink = `https://teachdash.example/join#token=${'abcdef0123456789'.repeat(6)}`
const expiresAt = '2026-12-17T14:05:00Z'

async function mockStudents(page: Page) {
  await page.route('**/api/teacher/students?*', (route) =>
    route.fulfill({
      json: pageOf([
        {
          id: '1',
          name: 'Anna Smith',
          email: 'anna@example.com',
          timeZone: 'Europe/Berlin',
          active: true,
          nativeLanguage: 'ru',
        },
      ]),
    }),
  )
}

async function horizontalOverflow(page: Page) {
  await settle(page)
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
}

test('[web-teacher-students/R4-S12] The panel fits a phone and a long Russian text', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  await page.route('**/api/teacher/join-link', (route) =>
    route.fulfill({ json: { link: longLink, expiresAt } }),
  )
  for (const code of ['en', 'ru'] as const) {
    if (code === 'ru') await chooseLanguage(page, 'ru')
    const copy = code === 'ru' ? ru : en
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/teacher/students')
    const toggle = page.getByRole('button', {
      name: copy.students.joinLink.open,
    })
    const add = page.getByRole('button', { name: copy.students.add })
    await toggle.click()
    const field = page.getByLabel(copy.students.joinLink.label)
    await expect(field).toHaveValue(longLink)

    // the header buttons sit under the title, side by side or wrapped, without overlap
    const title = await stableBox(page.getByRole('heading', { level: 1 }))
    const toggleBox = await stableBox(toggle)
    const addBox = await stableBox(add)
    expect(toggleBox.y).toBeGreaterThanOrEqual(title.y + title.height)
    const apart =
      toggleBox.x + toggleBox.width <= addBox.x ||
      addBox.x + addBox.width <= toggleBox.x ||
      toggleBox.y + toggleBox.height <= addBox.y ||
      addBox.y + addBox.height <= toggleBox.y
    expect(apart).toBe(true)
    for (const box of [toggleBox, addBox]) {
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(360)
    }

    // the panel is the page minus a gutter on each side; the link scrolls in its field
    const panel = page.locator('section', { has: field })
    const panelBox = await stableBox(panel)
    const gutter = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.inlineSize = 'var(--space-group)'
      document.body.append(probe)
      const width = probe.getBoundingClientRect().width
      probe.remove()
      return width
    })
    expect(Math.abs(panelBox.x - gutter)).toBeLessThanOrEqual(1)
    expect(
      Math.abs(360 - panelBox.x - panelBox.width - gutter),
    ).toBeLessThanOrEqual(1)
    expect(
      await field.evaluate((input) => input.scrollWidth > input.clientWidth),
    ).toBe(true)

    // the buttons keep their full labels inside the panel
    for (const name of [
      copy.issuedLink.copy,
      copy.students.joinLink.replace,
      copy.students.joinLink.turnOff,
    ]) {
      const button = panel.getByRole('button', { name })
      const box = await stableBox(button)
      expect(box.x).toBeGreaterThanOrEqual(panelBox.x)
      expect(box.x + box.width).toBeLessThanOrEqual(panelBox.x + panelBox.width)
      expect(
        await button.evaluate((item) => item.scrollWidth <= item.clientWidth),
      ).toBe(true)
    }
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
  }
})

test('[web-teacher-students/R4-S8] The keyboard walks the panel and Escape returns focus to Turn off', async ({
  page,
  playwright,
  baseURL,
  browserName,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await page.goto('/teacher/students')
  const toggle = page.getByRole('button', { name: en.students.joinLink.open })
  await toggle.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: en.students.joinLink.create }).click()
  const field = page.getByLabel(en.students.joinLink.label)
  await expect(field).toBeFocused()
  await expect(page.getByRole('status')).toHaveText(
    en.students.joinLink.created,
  )

  // Tab order: Join link, Add student, then the panel (field, Copy, Replace, Turn off)
  // macOS WebKit needs Option+Tab to visit all controls (same as students.spec.ts R2-S1).
  const isMacWebKit = browserName === 'webkit' && process.platform === 'darwin'
  const tab = isMacWebKit ? 'Alt+Tab' : 'Tab'
  await toggle.focus()
  const order = [
    en.students.add,
    null,
    en.issuedLink.copy,
    en.students.joinLink.replace,
    en.students.joinLink.turnOff,
  ]
  for (const name of order) {
    await page.keyboard.press(tab)
    await expect(
      name === null ? field : page.getByRole('button', { name }),
    ).toBeFocused()
  }

  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(
    dialog.getByRole('button', { name: en.students.joinLink.confirm.keep }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(
    page.getByRole('button', { name: en.students.joinLink.turnOff }),
  ).toBeFocused()
  await expect(field).toBeVisible()
})

test('[web-teacher-students/R4-S9] After turning off, focus is on Create link', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await page.goto('/teacher/students')
  await page.getByRole('button', { name: en.students.joinLink.open }).click()
  await page.getByRole('button', { name: en.students.joinLink.create }).click()
  await expect(page.getByLabel(en.students.joinLink.label)).toBeFocused()

  await page.getByRole('button', { name: en.students.joinLink.turnOff }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: en.students.joinLink.confirm.submit })
    .click()

  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(
    page.getByRole('button', { name: en.students.joinLink.create }),
  ).toBeFocused()
  await expect(page.getByRole('status')).toHaveText(en.students.joinLink.off)
  await expect(
    page.getByRole('button', { name: en.students.joinLink.open }),
  ).toBeEnabled()
})

test('[web-teacher-students/R4-S1] After the first press focus stays on Join link', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await page.goto('/teacher/students')
  const toggle = page.getByRole('button', { name: en.students.joinLink.open })
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText(en.students.joinLink.none)).toBeVisible()
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText(en.students.joinLink.none)).toBeHidden()
  await expect(toggle).toBeFocused()
})
