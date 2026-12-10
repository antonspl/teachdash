import { expect, test } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import {
  createStudent,
  createTeacherWithJoinLink,
  goToProfile,
  loginInUi,
} from './accounts'

test('[web-auth/R7-S1] A visitor joins with a real link and lands in the student cabinet', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given
  const teacher = await createTeacherWithJoinLink(
    playwright,
    baseURL,
    'Maria Teacher',
  )
  await page.goto(teacher.joinLinkPath)
  await expect(
    page.getByText(en.join.intro.replace('{{teacher}}', teacher.name)),
  ).toBeVisible()

  // when
  await page.getByLabel(en.join.name).fill('Anna Student')
  await page
    .getByLabel(en.join.email)
    .fill(
      `anna-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`,
    )
  await page.getByLabel(en.join.nativeLanguage).selectOption('en')
  await page
    .getByLabel(en.join.password, { exact: true })
    .fill('student-pass-1')
  await page.getByLabel(en.join.confirm, { exact: true }).fill('student-pass-1')
  await page.getByRole('button', { name: en.join.submit }).click()

  // then
  await expect(page).toHaveURL(/\/student$/)
  await expect(
    page.getByText(en.join.joined.replace('{{teacher}}', teacher.name)),
  ).toBeVisible()
  // the pressed submit is gone: focus is on the cabinet title (design.md A11y)
  await expect(
    page.getByRole('heading', { level: 1, name: en.cabinet.student }),
  ).toBeFocused()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText(/You joined/)).toHaveCount(0)
})

test('[web-auth/R7-S2] The token stays in the address bar after a reload', async ({
  page,
}) => {
  // given
  const previews: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/join-links/preview')) {
      previews.push(request.postData() ?? '')
    }
  })

  // when
  await page.goto('/join#token=abc')
  await expect(page.getByText(en.errors.LINK_INVALID)).toBeVisible()
  await page.reload()
  await expect(page.getByText(en.errors.LINK_INVALID)).toBeVisible()

  // then
  expect(page.url()).toMatch(/\/join#token=abc$/)
  expect(previews).toEqual(['{"token":"abc"}', '{"token":"abc"}'])
})

test('[web-auth/R8-S7] The status shows once', async ({
  page,
  playwright,
  baseURL,
}) => {
  // given a student with no teacher who has just joined with a real link
  const teacher = await createTeacherWithJoinLink(
    playwright,
    baseURL,
    'Maria Teacher',
  )
  const former = await createTeacherWithJoinLink(playwright, baseURL)
  const student = await createStudent(playwright, baseURL, former, {
    withTeacher: false,
  })
  await loginInUi(page, student, /\/student$/)
  await page.goto(teacher.joinLinkPath)
  await page
    .getByRole('button', {
      name: en.join.joinButton.replace('{{teacher}}', teacher.name),
    })
    .click()
  await expect(page).toHaveURL(/\/student$/)
  const status = page.getByText(
    en.join.joined.replace('{{teacher}}', teacher.name),
  )
  await expect(status).toBeVisible()
  const cabinet = page.getByRole('heading', { name: en.cabinet.student })
  // the pressed Join button is gone: focus is on the cabinet title (design.md A11y)
  await expect(cabinet).toBeFocused()

  // when the student goes to the profile page and back with the Back button
  await goToProfile(page)
  await page.goBack()

  // then the status is not shown again
  await expect(cabinet).toBeVisible()
  await expect(status).toHaveCount(0)

  // when the student goes to the profile page and back with the navigation
  await goToProfile(page)
  await page
    .getByRole('navigation', { name: en.rail.label })
    .getByRole('link', { name: en.cabinet.student })
    .click()

  // then
  await expect(cabinet).toBeVisible()
  await expect(status).toHaveCount(0)

  // when the page is reloaded, then
  await page.reload()
  await expect(cabinet).toBeVisible()
  await expect(status).toHaveCount(0)
})
