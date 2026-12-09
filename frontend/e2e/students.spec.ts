import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { chooseLanguage, createTeacherAndLoginInUi, pageOf } from './accounts'
import { settle, stableBox } from './layout'

declare const process: { platform: string }

const longEmail = `${'a'.repeat(28)}@example.com`.slice(0, 40)
const longZone = 'America/Argentina/ComodRivadavia'

async function mockStudents(page: Page) {
  await page.route('**/api/teacher/students?*', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: pageOf([
            {
              id: '1',
              name: 'Anna Smith',
              email: longEmail,
              timeZone: longZone,
              active: true,
              nativeLanguage: 'ru',
            },
            {
              id: '2',
              name: 'Boris Ivanov',
              email: 'boris@example.com',
              timeZone: 'Europe/Moscow',
              active: true,
            },
          ]),
        })
      : route.fallback(),
  )
  await page.route('**/api/teacher/students/1/reset-link', (route) =>
    route.fulfill({
      status: 201,
      json: { link: 'https://teachdash.example/set-password#token=abc' },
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

test('[web-teacher-students/R1-S7] The page fits a 360 px screen with a link shown', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  for (const code of ['en', 'ru'] as const) {
    if (code === 'ru') await chooseLanguage(page, 'ru')
    const copy = code === 'ru' ? ru : en
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/teacher/students')
    const table = page.getByRole('table', { name: copy.students.table })
    await expect(table).toBeVisible()
    await table
      .getByRole('button', {
        name: copy.students.resetLink.aria.replace('{{name}}', 'Anna Smith'),
      })
      .click()
    await expect(
      page.getByLabel(copy.issuedLink.label.replace('{{name}}', 'Anna Smith')),
    ).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)

    for (const name of ['Anna Smith', 'Boris Ivanov']) {
      const button = table.getByRole('button', {
        name: copy.students.resetLink.aria.replace('{{name}}', name),
      })
      const box = await stableBox(button)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(360)
      await expect(button.locator('svg')).toBeVisible()
      await expect(button).toContainText(copy.students.resetLink.label)
    }
  }
})

const zoeLink = 'https://teachdash.example/set-password#token=zoe'

// The list answers Anna first; once Zoe is added she is last, as the backend sorts by name.
async function mockAdd(page: Page, post: { status: number; json: unknown }) {
  let added = false
  await page.route(/\/api\/teacher\/students(\?.*)?$/, (route) => {
    if (route.request().method() === 'POST') {
      if (post.status < 400) added = true
      return route.fulfill({
        status: post.status,
        contentType:
          post.status < 400 ? 'application/json' : 'application/problem+json',
        body: JSON.stringify(post.json),
      })
    }
    return route.fulfill({
      json: pageOf([
        {
          id: '1',
          name: 'Anna Smith',
          email: 'anna@example.com',
          timeZone: 'Europe/Berlin',
          active: true,
          nativeLanguage: 'en',
        },
        ...(added
          ? [
              {
                id: '3',
                name: 'Zoe Young',
                email: 'zoe@example.com',
                timeZone: 'Europe/Berlin',
                active: true,
                nativeLanguage: 'de',
              },
            ]
          : []),
      ]),
    })
  })
}

async function fillAddDialog(page: Page, copy: typeof en) {
  await page.getByRole('button', { name: copy.students.add }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel(copy.students.create.name)).toBeFocused()
  await dialog.getByLabel(copy.students.create.name).fill('Zoe Young')
  await dialog.getByLabel(copy.students.create.email).fill('zoe@example.com')
  await dialog
    .getByLabel(copy.students.create.nativeLanguage)
    .selectOption('de')
  return dialog
}

test('[web-teacher-students/R2-S1] After adding, focus is on Add student and Tab reaches the link box after the new row', async ({
  page,
  playwright,
  baseURL,
  browserName,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockAdd(page, {
    status: 201,
    json: { id: '3', setPasswordLink: zoeLink },
  })
  await page.goto('/teacher/students')
  await expect(page.getByText('Anna Smith')).toBeVisible()
  const dialog = await fillAddDialog(page, en)

  await dialog.getByRole('button', { name: en.students.create.submit }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: en.students.add }),
  ).toBeFocused()
  const field = page.getByLabel(
    en.issuedLink.label.replace('{{name}}', 'Zoe Young'),
  )
  await expect(field).toHaveValue(zoeLink)
  await expect(
    page
      .getByRole('table', { name: en.students.table })
      .getByRole('row')
      .nth(1),
  ).toContainText(en.students.justAdded)
  // The new row's own action comes first in the page order, then the link box after the row.
  // macOS WebKit needs Option+Tab to visit all controls (same as focusRing.spec.ts:32-34).
  const isMacWebKit = browserName === 'webkit' && process.platform === 'darwin'
  const tab = isMacWebKit ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(tab)
  await expect(
    page.getByRole('button', {
      name: en.students.resetLink.aria.replace('{{name}}', 'Zoe Young'),
    }),
  ).toBeFocused()
  await page.keyboard.press(tab)
  await expect(field).toBeFocused()
  await page.keyboard.press(tab)
  await expect(
    page.getByRole('button', { name: en.issuedLink.copy }),
  ).toBeFocused()
})

test('[web-teacher-students/R2-S6] A conflict banner puts focus on the Name field', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockAdd(page, {
    status: 409,
    json: { status: 409, code: 'STUDENT_EXISTS' },
  })
  await page.goto('/teacher/students')
  const dialog = await fillAddDialog(page, en)

  await dialog.getByRole('button', { name: en.students.create.submit }).click()

  await expect(dialog.getByRole('alert')).toHaveText(en.errors.STUDENT_EXISTS)
  await expect(dialog.getByLabel(en.students.create.name)).toBeFocused()
  await expect(dialog.getByLabel(en.students.create.name)).toHaveValue(
    'Zoe Young',
  )
})

test('[web-teacher-students/R2-S9] Escape closes the dialog and focus returns to Add student', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  await page.goto('/teacher/students')
  await page.getByRole('button', { name: en.students.add }).click()
  await expect(page.getByRole('dialog')).toBeVisible()

  await page.keyboard.press('Escape')

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: en.students.add }),
  ).toBeFocused()
})

test('[web-teacher-students/R1-S7] The Add student dialog fits a 360 px screen', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  for (const code of ['en', 'ru'] as const) {
    if (code === 'ru') await chooseLanguage(page, 'ru')
    const copy = code === 'ru' ? ru : en
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/teacher/students')
    await page.getByRole('button', { name: copy.students.add }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    for (const target of [
      dialog.getByLabel(copy.students.create.name),
      dialog.getByLabel(copy.students.create.email),
      dialog.getByLabel(copy.students.create.timeZone),
      dialog.getByLabel(copy.students.create.nativeLanguage),
      dialog.getByRole('button', { name: copy.students.create.cancel }),
      dialog.getByRole('button', { name: copy.students.create.submit }),
    ]) {
      const box = await stableBox(target)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(360)
    }
    await page.keyboard.press('Escape')
  }
})

test('[web-teacher-students/R3-S2] After a link is issued, focus stays on the row button and Tab reaches the link box', async ({
  page,
  playwright,
  baseURL,
  browserName,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  await page.goto('/teacher/students')
  const table = page.getByRole('table', { name: en.students.table })
  const button = table.getByRole('button', {
    name: en.students.resetLink.aria.replace('{{name}}', 'Anna Smith'),
  })

  // Keyboard activation: WebKit does not focus a button on a mouse click.
  await button.focus()
  await page.keyboard.press('Enter')

  const field = page.getByLabel(
    en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
  )
  await expect(field).toBeVisible()
  await expect(button).toBeEnabled()
  await expect(button).toBeFocused()
  // macOS WebKit needs Option+Tab to visit all controls (same as R2-S1).
  const isMacWebKit = browserName === 'webkit' && process.platform === 'darwin'
  const tab = isMacWebKit ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(tab)
  await expect(field).toBeFocused()
  await page.keyboard.press(tab)
  await expect(
    page.getByRole('button', { name: en.issuedLink.copy }),
  ).toBeFocused()
})

test('[web-teacher-students/R3-S7] After a refused link request, focus is back on the row button', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  await page.route('**/api/teacher/students/1/reset-link', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      body: JSON.stringify({ status: 404, code: 'NOT_FOUND' }),
    }),
  )
  await page.goto('/teacher/students')
  const button = page
    .getByRole('table', { name: en.students.table })
    .getByRole('button', {
      name: en.students.resetLink.aria.replace('{{name}}', 'Anna Smith'),
    })

  await button.focus()
  await page.keyboard.press('Enter')

  await expect(page.getByRole('alert')).toHaveText(en.errors.NOT_FOUND)
  await expect(button).toBeEnabled()
  await expect(button).toBeFocused()
})

test('[web-teacher-students/R3-S2] A mouse click on the row button leaves focus on it once the link appears', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  await page.goto('/teacher/students')
  const button = page
    .getByRole('table', { name: en.students.table })
    .getByRole('button', {
      name: en.students.resetLink.aria.replace('{{name}}', 'Anna Smith'),
    })

  await button.click()

  await expect(
    page.getByLabel(en.issuedLink.label.replace('{{name}}', 'Anna Smith')),
  ).toBeVisible()
  await expect(button).toBeEnabled()
  await expect(button).toBeFocused()
})

test('[web-teacher-students/R3-S7] A mouse click on the row button leaves focus on it after a refused request', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  await page.route('**/api/teacher/students/1/reset-link', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      body: JSON.stringify({ status: 404, code: 'NOT_FOUND' }),
    }),
  )
  await page.goto('/teacher/students')
  const button = page
    .getByRole('table', { name: en.students.table })
    .getByRole('button', {
      name: en.students.resetLink.aria.replace('{{name}}', 'Anna Smith'),
    })

  await button.click()

  await expect(page.getByRole('alert')).toHaveText(en.errors.NOT_FOUND)
  await expect(button).toBeEnabled()
  await expect(button).toBeFocused()
})

test('[web-teacher-students/R3-S2] Focus moved to another control during the request is not taken back', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Tina')
  await mockStudents(page)
  let release: () => void = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/teacher/students/1/reset-link', async (route) => {
    await held
    await route.fallback()
  })
  await page.goto('/teacher/students')
  const button = page
    .getByRole('table', { name: en.students.table })
    .getByRole('button', {
      name: en.students.resetLink.aria.replace('{{name}}', 'Anna Smith'),
    })
  const add = page.getByRole('button', { name: en.students.add })

  await button.focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('button', { name: en.students.resetLink.busy }),
  ).toBeDisabled()
  await add.focus()
  release()

  await expect(
    page.getByLabel(en.issuedLink.label.replace('{{name}}', 'Anna Smith')),
  ).toBeVisible()
  await expect(add).toBeFocused()
})
