import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import { createTeacherAndLoginInUi } from './accounts'

async function mockCoursePage(page: Page) {
  await page.route('**/api/teacher/courses/c1/students', (route) =>
    route.fulfill({
      json: [
        { id: 's1', name: 'Anna Smith', assignedAt: '2026-12-01T10:00:00Z' },
      ],
    }),
  )
  await page.route('**/api/teacher/courses/c1', (route) =>
    route.fulfill({
      json: {
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'en',
        targetLanguage: null,
      },
    }),
  )
  await page.route('**/api/teacher/courses/c1/lessons', (route) =>
    route.fulfill({ json: [{ id: 'l1', title: 'Greetings', position: 1 }] }),
  )
  await page.route('**/api/teacher/students?*', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 's2',
            name: 'Boris Ivanov',
            email: 'boris@example.com',
            timeZone: 'UTC',
          },
        ],
        total: 1,
      },
    }),
  )
}

test('[web-course-students/R1-S12] A second Escape leaves the page usable', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna')
  await mockCoursePage(page)
  await page.goto('/teacher/courses/c1')
  const assign = page.getByRole('button', { name: en.courseStudents.assign })
  for (const dialogOf of [
    () => assign.click(),
    () =>
      page
        .getByRole('button', {
          name: `${en.courseStudents.unassign.action}: Anna Smith`,
        })
        .click(),
  ]) {
    await dialogOf()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
  await assign.click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
