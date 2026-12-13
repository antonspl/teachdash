import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {
  BrowserRouter,
  MemoryRouter,
  useLocation,
  useNavigate,
  useNavigationType,
  type NavigateFunction,
} from 'react-router'
import { useEffect } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import i18n from '../i18n'
import { App } from '../App'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import buttonStyles from '../ui/Button.module.css'
import iconStyles from '../ui/icons.module.css'
import linkStyles from '../ui/TextLink.module.css'
import badgeStyles from '../ui/StatusBadge.module.css'
import { readFileSync } from 'node:fs'
import { waitForFocus } from '../test-focus'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function jsonPage(items: unknown[]) {
  return json({ items, total: items.length })
}

function problem(status: number, code: string) {
  return new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

const admin = {
  id: '1',
  name: 'Ada Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
  timeZone: 'UTC',
}

function teacher(over: Record<string, unknown> = {}) {
  return {
    id: '10',
    name: 'Anna Smith',
    email: 'anna@example.com',
    role: 'TEACHER',
    timeZone: 'Europe/Berlin',
    active: true,
    hasPassword: true,
    ...over,
  }
}

type Handler = () => Response | Promise<Response>

function languagesResponse(codes = ['de', 'en', 'ru']) {
  return json(codes.map((code) => ({ code, content: false })))
}

// Answers /api/me as the admin, the teachers list from `list` and create from `create`.
function backend(handlers: {
  list: Handler
  create?: Handler
  languages?: Handler
}) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.endsWith('/api/me')) {
      return Promise.resolve(json(admin))
    }
    if (url.endsWith('/api/languages')) {
      return Promise.resolve(handlers.languages?.() ?? languagesResponse())
    }
    if (url.split('?')[0].endsWith('/api/admin/teachers')) {
      const handler = method === 'POST' ? handlers.create : handlers.list
      return Promise.resolve(handler?.() ?? problem(500, 'INTERNAL_ERROR'))
    }
    return Promise.resolve(problem(404, 'NOT_FOUND'))
  })
}

function calls(method: string) {
  return fetchMock.mock.calls.filter((call: unknown[]) => {
    const init = call[1] as RequestInit | undefined
    return (
      String(call[0]).split('?')[0].endsWith('/api/admin/teachers') &&
      (init?.method ?? 'GET') === method
    )
  })
}

function open() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <App />
    </MemoryRouter>,
  )
}

function field(label: string) {
  return screen.findByLabelText<HTMLInputElement>(label)
}

function addButton() {
  return screen.findByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.add,
  })
}

async function openDialog() {
  fireEvent.click(await addButton())
  return screen.findByRole('dialog')
}

function languageSelect() {
  return screen.getByLabelText<HTMLSelectElement>(
    en.adminTeachers.create.nativeLanguage,
  )
}

function languageOptions() {
  return within(languageSelect())
    .getAllByRole('option')
    .filter((option) => !(option as HTMLOptionElement).hidden)
    .map((option) => option.textContent)
}

async function fillForm(name: string, email: string, language = 'de') {
  await openDialog()
  fireEvent.change(await field(en.adminTeachers.create.name), {
    target: { value: name },
  })
  fireEvent.change(screen.getByLabelText(en.adminTeachers.create.email), {
    target: { value: email },
  })
  if (language !== '') {
    await screen.findByRole('option', { name: 'German' })
    fireEvent.change(languageSelect(), { target: { value: language } })
  }
}

function sentBody() {
  return JSON.parse(
    (calls('POST')[0][1] as RequestInit).body as string,
  ) as Record<string, unknown>
}

function submitButton() {
  return screen.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.create.submit,
  })
}

// While the create request runs, the submit button is named by its busy label.
function busySubmitButton() {
  return screen.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.create.submitting,
  })
}

function expectBadge(label: HTMLElement, tone: string, iconPath: string) {
  const badge = label.parentElement!
  expect(badge.classList.contains(tone)).toBe(true)
  const icon = badge.querySelector('svg')
  expect(icon?.getAttribute('aria-hidden')).toBe('true')
  expect(icon?.getAttribute('focusable')).toBe('false')
  expect(icon?.classList.contains(iconStyles.small)).toBe(true)
  expect(icon?.querySelector('path')?.getAttribute('d')).toBe(iconPath)
}

function pageHeader() {
  const main = screen.getByRole('main')
  return within(main.firstElementChild as HTMLElement)
}

function teacherRows() {
  const table = screen.getByRole('table', { name: en.rail.teachers })
  const rows = table.querySelectorAll<HTMLTableRowElement>('tbody > tr')
  return Array.from(rows).filter((row) => row.cells.length === 4)
}

function teacherRowFor(name: string) {
  const row = screen.getByText(name, { exact: true }).closest('tr')
  expect(row).toBeInstanceOf(HTMLTableRowElement)
  return row as HTMLTableRowElement
}

function followAfter(row: HTMLTableRowElement) {
  const follow = row.nextElementSibling
  expect(follow).toBeInstanceOf(HTMLTableRowElement)
  const cell = within(follow as HTMLElement).getByRole('cell')
  expect(cell.getAttribute('colspan')).toBe('4')
  expect(cell.getAttribute('aria-colspan')).toBe('4')
  return within(follow as HTMLElement)
}

test('[web-admin-teachers/R1-S1] Each teacher is shown with their status', async () => {
  // given
  backend({
    list: () =>
      jsonPage([
        teacher({ id: '1', name: 'Anna Smith' }),
        teacher({
          id: '2',
          name: 'Boris Brown',
          email: 'boris@example.com',
          timeZone: 'UTC',
          hasPassword: false,
        }),
        teacher({
          id: '3',
          name: 'Clara Cole',
          email: 'clara@example.com',
          timeZone: 'Asia/Tokyo',
          active: false,
        }),
      ]),
  })

  // when
  open()

  // then
  const table = await screen.findByRole('table', { name: en.rail.teachers })
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(pageHeader().getByText('3', { exact: true })).toBeTruthy()
  const headers = within(table).getAllByRole('columnheader')
  expect(headers.map((header) => header.textContent)).toEqual(
    Object.values(en.adminTeachers.columns),
  )
  const scopes = headers.map((header) => header.getAttribute('scope'))
  expect(scopes).toEqual(['col', 'col', 'col', 'col'])
  const rows = teacherRows()
  expect(rows).toHaveLength(3)
  const expected = [
    {
      details: ['Anna Smith', 'anna@example.com', 'Europe/Berlin'],
      label: en.adminTeachers.status.ACTIVE,
      tone: badgeStyles.success,
      path: 'M7 10.2l2 2 4-4.4',
    },
    {
      details: ['Boris Brown', 'boris@example.com', 'UTC'],
      label: en.adminTeachers.status.WAITING,
      tone: badgeStyles.neutral,
      path: 'M10 6v4l2.5 2',
    },
    {
      details: ['Clara Cole', 'clara@example.com', 'Asia/Tokyo'],
      label: en.adminTeachers.status.DEACTIVATED,
      tone: badgeStyles.neutral,
      path: 'M5 15L15 5',
    },
  ]
  expected.forEach(({ details, label, tone, path }, index) => {
    const row = within(rows[index])
    details.forEach((part) => {
      expect(row.getByText(part)).toBeTruthy()
    })
    expectBadge(row.getByText(label), tone, path)
  })

  // and each name is a link to the teacher's page, named by the name, first in the row's tab order
  const ids = ['1', '2', '3']
  const names = ['Anna Smith', 'Boris Brown', 'Clara Cole']
  rows.forEach((row, index) => {
    const link = within(row).getByRole('link', { name: names[index] })
    expect(link.getAttribute('href')).toBe(`/admin/teachers/${ids[index]}`)
    expect(link.classList.contains(linkStyles.link)).toBe(true)
    expect(row.querySelector('a, button')).toBe(link)
  })
})

test('[web-admin-teachers/R1-S2] No teachers yet', async () => {
  // given
  backend({ list: () => jsonPage([]) })

  // when
  open()

  // then
  expect(await screen.findByText(en.adminTeachers.empty)).toBeTruthy()
  const add = await addButton()
  expect(add.classList.contains(buttonStyles.primary)).toBe(true)
  expect(pageHeader().getByText('0', { exact: true })).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.getByRole('search')).toBeTruthy()
  expect(
    screen.queryByRole('navigation', { name: en.adminTeachers.pager.label }),
  ).toBeNull()
})

test('[web-admin-teachers/R1-S3] List fails to load', async () => {
  // given
  let attempt = 0
  backend({
    list: () =>
      attempt++ === 0 ? problem(500, 'INTERNAL_ERROR') : jsonPage([teacher()]),
  })

  // when
  open()

  // then
  const alert = await screen.findByRole('alert')
  const retry = screen.getByRole('button', { name: en.ui.tryAgain })
  expect(alert.textContent).toBe(en.errors.INTERNAL_ERROR)
  expect(alert.contains(retry)).toBe(false)
  expect(retry.classList.contains(buttonStyles.secondary)).toBe(true)
  expect((await addButton()).disabled).toBe(false)
  expect(pageHeader().queryByText(/^\d+$/)).toBeNull()
  expect(screen.getByRole('search')).toBeTruthy()
  fireEvent.click(retry)
  expect(await screen.findByText('Anna Smith')).toBeTruthy()
  expect(screen.queryByText(en.errors.INTERNAL_ERROR)).toBeNull()
  expect(document.activeElement).toBe(searchBox())
})

test.each([true, false])(
  '[web-admin-teachers/R1-S6] Loading the teacher list before an empty response (%s)',
  async (empty) => {
    // given a held teacher response
    let resolveList!: (response: Response) => void
    const listResponse = new Promise<Response>((resolve) => {
      resolveList = resolve
    })
    backend({ list: () => listResponse })

    // when the admin opens the page
    open()

    // then plain loading text appears alongside the available Add teacher action
    const add = await addButton()
    const main = within(screen.getByRole('main'))
    const loading = main.getByText(en.ui.loading)
    expect(loading.tagName).toBe('P')
    expect(loading.closest('[role="status"], [role="alert"]')).toBeNull()
    expect(add.disabled).toBe(false)
    expect(pageHeader().queryByText(/^\d+$/)).toBeNull()
    expect(main.queryByText(en.adminTeachers.empty)).toBeNull()
    expect(main.getByRole('search')).toBeTruthy()
    expect(
      main.queryByRole('navigation', { name: en.adminTeachers.pager.label }),
    ).toBeNull()
    resolveList(jsonPage(empty ? [] : [teacher()]))
    if (empty) {
      expect(await main.findByText(en.adminTeachers.empty)).toBeTruthy()
    } else {
      expect(await main.findByText('Anna Smith')).toBeTruthy()
      expect(main.queryByText(en.adminTeachers.empty)).toBeNull()
    }
    expect(main.queryByText(en.ui.loading)).toBeNull()
  },
)

test('[web-admin-teachers/R1-S7] The new teacher has a neutral badge', async () => {
  // given a teacher will appear in the list after creation
  let created = false
  backend({
    list: () => jsonPage(created ? [teacher({ hasPassword: false })] : []),
    create: () => {
      created = true
      return json({ id: '10', setPasswordLink: 'https://x.test/s#t=1' }, 201)
    },
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')

  // when the admin submits the form
  fireEvent.click(submitButton())
  const row = await rowOf('Anna Smith')

  // then Just added uses the neutral check badge next to the teacher's name
  const [nameCell, statusCell] = row.getAllByRole('cell')
  const justAdded = within(nameCell).getByText(en.adminTeachers.justAdded)
  expectBadge(justAdded, badgeStyles.neutral, 'M4.5 10.5l3.5 3.5 7.5-8')
  expect(justAdded.parentElement?.parentElement).toBe(
    // the name is a link inside the name span
    within(nameCell).getByText('Anna Smith').parentElement?.parentElement,
  )
  expect(
    within(statusCell).getByText(en.adminTeachers.status.WAITING),
  ).toBeTruthy()
})

test('[web-admin-teachers/R2-S2] The time zone of the browser is preselected', async () => {
  // given
  const real = Intl.DateTimeFormat
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(((
    ...args: ConstructorParameters<typeof Intl.DateTimeFormat>
  ) => {
    const format = new real(...args)
    return {
      resolvedOptions: () => ({
        ...format.resolvedOptions(),
        timeZone: 'Europe/Moscow',
      }),
    }
  }) as unknown as typeof Intl.DateTimeFormat)
  backend({ list: () => jsonPage([]) })

  // when
  open()

  // then
  await openDialog()
  const select = await screen.findByLabelText<HTMLSelectElement>(
    en.adminTeachers.create.timeZone,
  )
  expect(select.value).toBe('Europe/Moscow')
  const options = within(select)
    .getAllByRole('option')
    .map((option) => option.textContent)
  expect(options).toContain('UTC')
  expect(options).toContain('Europe/Moscow')
})

test('[web-admin-teachers/R2-S3] Email already in use', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () => problem(409, 'EMAIL_TAKEN'),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')
  fireEvent.change(screen.getByLabelText(en.adminTeachers.create.timeZone), {
    target: { value: 'UTC' },
  })

  // when
  fireEvent.click(submitButton())

  // then
  expect(await screen.findByText(en.errors.EMAIL_TAKEN)).toBeTruthy()
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name).value,
  ).toBe('Anna Smith')
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.email)
      .value,
  ).toBe('anna@example.com')
  expect(
    screen.getByLabelText<HTMLSelectElement>(en.adminTeachers.create.timeZone)
      .value,
  ).toBe('UTC')
  expect(languageSelect().value).toBe('de')
})

test('[web-admin-teachers/R2-S4] Backend rejects the fields', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () => problem(400, 'VALIDATION_FAILED'),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')

  // when
  fireEvent.click(submitButton())

  // then
  expect(
    await screen.findByText(en.adminTeachers.create.validationFailed),
  ).toBeTruthy()
  expect(en.adminTeachers.create.validationFailed).toMatch(/time zone/i)
  expect(en.adminTeachers.create.validationFailed).toMatch(/language/i)
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name).value,
  ).toBe('Anna Smith')
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.email)
      .value,
  ).toBe('anna@example.com')
  expect(languageSelect().value).toBe('de')
})

test('[web-admin-teachers/R2-S5] The form is not sent twice', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () => new Promise<Response>(() => {}),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')

  // when
  const form = submitButton().closest('form')!
  fireEvent.submit(form)
  await waitFor(() => expect(busySubmitButton().disabled).toBe(true))
  fireEvent.submit(form)
  fireEvent.click(busySubmitButton())

  // then
  expect(calls('POST')).toHaveLength(1)
  expect(busySubmitButton().getAttribute('aria-busy')).toBe('true')
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: en.adminTeachers.create.cancel,
    }).disabled,
  ).toBe(true)
})

test('[web-admin-teachers/R2-S6] Network failure on create', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () => {
      throw new TypeError('Failed to fetch')
    },
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')

  // when
  const form = submitButton().closest('form')!
  fireEvent.click(submitButton())

  // then
  expect((await within(form).findByRole('alert')).textContent).toBe(
    en.errors.generic,
  )
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name).value,
  ).toBe('Anna Smith')
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.email)
      .value,
  ).toBe('anna@example.com')
  expect(languageSelect().value).toBe('de')
  expect(submitButton().disabled).toBe(false)
})

test('[web-admin-teachers/R2-S7] Cancelling the dialog', async () => {
  // given
  backend({ list: () => jsonPage([]) })
  open()
  const opener = await addButton()
  for (const cancel of [
    (dialog: HTMLElement) =>
      fireEvent.click(
        within(dialog).getByRole('button', {
          name: en.adminTeachers.create.cancel,
        }),
      ),
    (dialog: HTMLElement) =>
      fireEvent(dialog, new Event('cancel', { cancelable: true })),
  ]) {
    const dialog = await openDialog()
    fireEvent.change(screen.getByLabelText(en.adminTeachers.create.name), {
      target: { value: 'Typed Name' },
    })

    // when
    cancel(dialog)

    // then
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls('POST')).toHaveLength(0)
    await waitForFocus(opener)
    expect(document.activeElement).toBe(opener)
    await openDialog()
    expect(
      screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name)
        .value,
    ).toBe('')
    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', { cancelable: true }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }
})

test('[web-admin-teachers/R2-S7] Cancel and Escape are ignored while creating', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () => new Promise<Response>(() => {}),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')
  fireEvent.click(submitButton())
  await waitFor(() => expect(busySubmitButton().disabled).toBe(true))

  // when
  fireEvent(
    screen.getByRole('dialog'),
    new Event('cancel', { cancelable: true }),
  )

  // then
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: en.adminTeachers.create.cancel,
    }).disabled,
  ).toBe(true)
})

test('[web-admin-teachers/R2-S8] The new teacher stays first until a reload', async () => {
  // given the backend sorts by name, so the new teacher comes last
  const anna = teacher({ id: '1', name: 'Anna Smith' })
  const zoe = teacher({
    id: '2',
    name: 'Zoe Young',
    email: 'zoe@example.com',
  })
  let created = false
  backend({
    list: () => jsonPage(created ? [anna, zoe] : [anna]),
    create: () => {
      created = true
      return json({ id: '2', setPasswordLink: 'https://x.test/s#t=1' }, 201)
    },
  })
  const first = open()
  await fillForm('Zoe Young', 'zoe@example.com')

  // when
  fireEvent.click(submitButton())

  // then
  await screen.findByDisplayValue('https://x.test/s#t=1')
  await waitFor(() => expect(teacherRows()).toHaveLength(2))
  expect(screen.queryByRole('dialog')).toBeNull()
  let rows = teacherRows()
  expect(within(rows[0]).getByText('Zoe Young')).toBeTruthy()
  expect(within(rows[0]).getByText(en.adminTeachers.justAdded)).toBeTruthy()
  expect(within(rows[1]).getByText('Anna Smith')).toBeTruthy()

  // and after a reload the backend's order returns without the label
  first.unmount()
  open()
  await screen.findByRole('table', { name: en.rail.teachers })
  rows = teacherRows()
  expect(within(rows[0]).getByText('Anna Smith')).toBeTruthy()
  expect(within(rows[1]).getByText('Zoe Young')).toBeTruthy()
  expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull()
})

// A backend whose teacher list is `state.teachers` and whose action requests are answered
// by `actions`, keyed like "POST admin/teachers/10/deactivate".
type Actions = Record<string, () => Response | Promise<Response>>

function world(initial: unknown[], actions: Actions) {
  const state = { teachers: initial }
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const path = url.replace('/api/', '').split('?')[0]
    if (path === 'me') {
      return Promise.resolve(json(admin))
    }
    const handler = actions[`${method} ${path}`]
    if (handler) {
      return Promise.resolve(handler())
    }
    if (path === 'admin/teachers' && method === 'GET') {
      return Promise.resolve(jsonPage(state.teachers))
    }
    return Promise.resolve(problem(404, 'NOT_FOUND'))
  })
  return state
}

function actionCalls(key: string) {
  return fetchMock.mock.calls.filter(
    (call: unknown[]) =>
      `${(call[1] as RequestInit | undefined)?.method ?? 'GET'} ${String(call[0]).replace('/api/', '').split('?')[0]}` ===
      key,
  )
}

function listCalls() {
  return calls('GET').length
}

async function rowOf(name: string) {
  await screen.findByText(name, { exact: true })
  return within(teacherRowFor(name))
}

const DEACTIVATE = 'POST admin/teachers/10/deactivate'
const REACTIVATE = 'POST admin/teachers/10/reactivate'
const RESET = 'POST admin/users/10/reset-link'

test('[web-admin-teachers/R1-S8] A failed refresh keeps the last list and count', async () => {
  let issued = false
  world([teacher()], {
    'GET admin/teachers': () =>
      issued ? problem(500, 'INTERNAL_ERROR') : jsonPage([teacher()]),
    [RESET]: () => {
      issued = true
      return json({ link: 'https://x.test/set#token=anna' }, 201)
    },
  })
  open()
  const anna = await rowOf('Anna Smith')
  expect(pageHeader().getByText('1', { exact: true })).toBeTruthy()

  fireEvent.click(
    anna.getByRole('button', { name: en.adminTeachers.actions.resetLink }),
  )

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.errors.INTERNAL_ERROR)
  expect(
    screen.getByRole('button', { name: en.ui.tryAgain }).classList,
  ).toContain(buttonStyles.secondary)
  expect(pageHeader().getByText('1', { exact: true })).toBeTruthy()
  expect(teacherRows()).toHaveLength(1)
  const follow = followAfter(teacherRowFor('Anna Smith'))
  const link = follow.getByDisplayValue('https://x.test/set#token=anna')
  expect(link).toBeTruthy()
})

function deactivateButton(row: ReturnType<typeof within>) {
  return row.getByRole('button', { name: en.adminTeachers.actions.deactivate })
}

test('[web-admin-teachers/R4-S1] Deactivate asks first', async () => {
  // given
  world([teacher()], {})
  open()
  const row = await rowOf('Anna Smith')

  // when
  fireEvent.click(deactivateButton(row))

  // then
  const dialog = await screen.findByRole('dialog')
  expect(
    within(dialog).getByText(/Anna Smith/, { selector: 'h2' }),
  ).toBeTruthy()
  expect(
    within(dialog).getByText(
      "Anna Smith will no longer be able to sign in. All of their students are removed from the teacher, so the students' course assignments, lesson access and answers, with their answer files, are deleted. Share links to Anna Smith's courses and lessons are deleted too. Reactivating the account later does not bring back any of the deleted data.",
    ),
  ).toBeTruthy()
  const keepActive = within(dialog).getByRole('button', {
    name: 'Keep active',
  })
  const confirm = within(dialog).getByRole('button', {
    name: 'Deactivate',
  })
  expect(keepActive.classList).toContain(buttonStyles.secondary)
  expect(confirm.classList).toContain(buttonStyles.danger)
  expect(actionCalls(DEACTIVATE)).toHaveLength(0)
})

test('[web-admin-teachers/R4-S2] Confirming deactivates the teacher once', async () => {
  // given
  let release: () => void = () => {}
  const state = world([teacher()], {
    [DEACTIVATE]: () =>
      new Promise<Response>((resolve) => {
        release = () => {
          state.teachers = [teacher({ active: false })]
          resolve(new Response(null, { status: 204 }))
        }
      }),
  })
  open()
  fireEvent.click(deactivateButton(await rowOf('Anna Smith')))
  const dialog = await screen.findByRole('dialog')
  const confirm = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.deactivate.confirm,
  })

  // when
  fireEvent.click(confirm)
  fireEvent.click(confirm)

  // then while it runs the same button shows its busy label and Keep active waits
  await waitFor(() =>
    expect(
      within(dialog).getByRole('button', {
        name: en.adminTeachers.deactivate.confirming,
      }),
    ).toBe(confirm),
  )
  expect(confirm.disabled).toBe(true)
  expect(confirm.getAttribute('aria-busy')).toBe('true')
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: en.adminTeachers.deactivate.cancel,
    }).disabled,
  ).toBe(true)
  release()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(actionCalls(DEACTIVATE)).toHaveLength(1)
  expect(await screen.findByText('Deactivated')).toBeTruthy()
})

test.each(['button', 'escape'])(
  '[web-admin-teachers/R4-S3] Cancelling changes nothing (%s)',
  async (how) => {
    // given
    world([teacher()], {})
    open()
    fireEvent.click(deactivateButton(await rowOf('Anna Smith')))
    const dialog = await screen.findByRole('dialog')

    // when
    if (how === 'button') {
      fireEvent.click(
        within(dialog).getByRole('button', {
          name: en.adminTeachers.deactivate.cancel,
        }),
      )
    } else {
      fireEvent(dialog, new Event('cancel', { cancelable: true }))
    }

    // then
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(actionCalls(DEACTIVATE)).toHaveLength(0)
    expect(screen.getByText('Active')).toBeTruthy()
  },
)

test('[web-admin-teachers/R4-S4] Reactivating a teacher who has a password', async () => {
  // given
  const state = world([teacher({ active: false })], {
    [REACTIVATE]: () => {
      state.teachers = [teacher()]
      return new Response(null, { status: 204 })
    },
  })
  open()
  const row = await rowOf('Anna Smith')

  // when
  fireEvent.click(
    row.getByRole('button', { name: en.adminTeachers.actions.reactivate }),
  )

  // then
  expect(await screen.findByText('Active')).toBeTruthy()
  expect(
    screen.queryByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
    ),
  ).toBeNull()
})

test('[web-admin-teachers/R4-S5] Reactivating a teacher who never set a password', async () => {
  // given
  const state = world([teacher({ active: false, hasPassword: false })], {
    [REACTIVATE]: () => {
      state.teachers = [teacher({ hasPassword: false })]
      return json({ setPasswordLink: 'https://x.test/set#token=r' })
    },
  })
  open()
  const row = await rowOf('Anna Smith')

  // when
  fireEvent.click(
    row.getByRole('button', { name: en.adminTeachers.actions.reactivate }),
  )

  // then
  const field = await screen.findByLabelText<HTMLInputElement>(
    en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
  )
  expect(field.value).toBe('https://x.test/set#token=r')
  expect(await screen.findByText('Waiting for password')).toBeTruthy()
})

test('[web-admin-teachers/R4-S6] A failed deactivation is reported', async () => {
  // given
  world([teacher()], { [DEACTIVATE]: () => problem(404, 'NOT_FOUND') })
  open()
  fireEvent.click(deactivateButton(await rowOf('Anna Smith')))
  const before = listCalls()

  // when
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.adminTeachers.deactivate.confirm,
    }),
  )

  // then
  const alert = await within(screen.getByRole('main')).findByRole('alert')
  expect(alert.textContent).toBe(en.errors.NOT_FOUND)
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(listCalls()).toBe(before + 1))
})

test('[web-admin-teachers/R4-S7] A failed reactivation is reported', async () => {
  // given
  world([teacher({ active: false })], {
    [REACTIVATE]: () => problem(500, 'INTERNAL_ERROR'),
  })
  open()
  const row = await rowOf('Anna Smith')
  const before = listCalls()

  // when
  fireEvent.click(
    row.getByRole('button', { name: en.adminTeachers.actions.reactivate }),
  )

  // then
  expect(await screen.findByText(en.errors.INTERNAL_ERROR)).toBeTruthy()
  await waitFor(() => expect(listCalls()).toBe(before + 1))
  const button = row.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.actions.reactivate,
  })
  expect(button.disabled).toBe(false)
})

test('[web-admin-teachers/R4-S8] Focus moves into the dialog and back', async () => {
  // given
  world([teacher()], {})
  open()
  const opener = deactivateButton(await rowOf('Anna Smith'))
  // Safari and macOS Firefox do not focus a button on click: focus is on <body>.
  opener.blur()
  expect(document.activeElement).toBe(document.body)

  // when
  fireEvent.click(opener)
  const dialog = await screen.findByRole('dialog')

  // then
  expect(dialog.contains(document.activeElement)).toBe(true)
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: en.adminTeachers.deactivate.cancel,
    }),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(opener)
  expect(document.activeElement).toBe(opener)
})

test('[web-admin-teachers/R1-S5] Session ends during an action', async () => {
  // given
  let ended = false
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const path = url.replace('/api/', '').split('?')[0]
    const method = init?.method ?? 'GET'
    if (path === 'auth/login') {
      ended = false
      return Promise.resolve(json(admin))
    }
    if (ended) {
      return Promise.resolve(problem(401, 'UNAUTHENTICATED'))
    }
    if (path === 'me') {
      return Promise.resolve(json(admin))
    }
    if (path === 'languages') {
      return Promise.resolve(languagesResponse())
    }
    if (path === 'admin/teachers' && method === 'GET') {
      return Promise.resolve(jsonPage([teacher()]))
    }
    if (path === 'admin/teachers' && method === 'POST') {
      return Promise.resolve(
        json({ id: '11', setPasswordLink: 'https://x.test/old#token=1' }, 201),
      )
    }
    ended = true
    return Promise.resolve(problem(401, 'UNAUTHENTICATED'))
  })
  window.history.pushState({}, '', '/admin')
  render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
  await fillForm('Zed Zane', 'zed@example.com')
  fireEvent.click(submitButton())
  await screen.findByDisplayValue('https://x.test/old#token=1')
  fireEvent.click(deactivateButton(await rowOf('Anna Smith')))

  // when
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.adminTeachers.deactivate.confirm,
    }),
  )

  // then
  // the page's own (empty) status region is gone with the page; the login message is one
  expect(
    (await screen.findByText(en.login.sessionEnded)).closest('[role="status"]'),
  ).toBeTruthy()
  fireEvent.change(screen.getByLabelText(en.login.email), {
    target: { value: 'admin@example.com' },
  })
  fireEvent.change(screen.getByLabelText(en.login.password), {
    target: { value: 'secret-pass' },
  })
  fireEvent.click(screen.getByRole('button', { name: en.login.submit }))
  expect(await screen.findByText('Anna Smith')).toBeTruthy()
  expect(window.location.pathname).toBe('/admin')
  expect(screen.queryByDisplayValue('https://x.test/old#token=1')).toBeNull()
})

test('[web-admin-teachers/R5-S1] New invite link for a teacher without a password', async () => {
  // given
  world([teacher({ hasPassword: false })], {
    [RESET]: () => json({ link: 'https://x.test/set#token=n' }, 201),
  })
  open()
  const row = await rowOf('Anna Smith')

  // when
  fireEvent.click(
    row.getByRole('button', { name: en.adminTeachers.actions.inviteLink }),
  )

  // then
  const field = await screen.findByLabelText<HTMLInputElement>(
    en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
  )
  expect(field.value).toBe('https://x.test/set#token=n')
  expect(actionCalls(RESET)).toHaveLength(1)
  expect(
    followAfter(teacherRowFor('Anna Smith')).getByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
    ),
  ).toBe(field)
})

test("[web-admin-teachers/R3-S6] A new link moves to its teacher's row", async () => {
  // given a link for Anna is shown in a follow row after hers
  world(
    [
      teacher({ id: '10', name: 'Anna Smith' }),
      teacher({ id: '11', name: 'Bob Brown', email: 'bob@example.com' }),
    ],
    {
      'POST admin/users/10/reset-link': () =>
        json({ link: 'https://x.test/set#token=anna' }, 201),
      'POST admin/users/11/reset-link': () =>
        json({ link: 'https://x.test/set#token=bob' }, 201),
    },
  )
  open()
  const anna = await rowOf('Anna Smith')
  const bob = await rowOf('Bob Brown')
  fireEvent.click(
    anna.getByRole('button', { name: en.adminTeachers.actions.resetLink }),
  )
  await screen.findByDisplayValue('https://x.test/set#token=anna')
  const annaLabel = en.issuedLink.label.replace('{{name}}', 'Anna Smith')
  const bobLabel = en.issuedLink.label.replace('{{name}}', 'Bob Brown')
  const annaRow = teacherRowFor('Anna Smith')
  const bobRow = teacherRowFor('Bob Brown')
  expect(followAfter(annaRow).getByLabelText(annaLabel)).toBeTruthy()

  // when the admin gets a link for Bob
  const bobIssuer = bob.getByRole('button', {
    name: en.adminTeachers.actions.resetLink,
  })
  fireEvent.click(bobIssuer)

  // then it follows Bob's row, and the follow row after Anna is gone
  await screen.findByDisplayValue('https://x.test/set#token=bob')
  const bobFollow = followAfter(bobRow)
  expect(bobFollow.getByLabelText(bobLabel)).toBeTruthy()
  expect(annaRow.nextElementSibling).toBe(bobRow)
  expect(screen.queryByDisplayValue('https://x.test/set#token=anna')).toBeNull()
  expect(screen.getAllByRole('textbox')).toHaveLength(1)
  fireEvent.click(bobFollow.getByRole('button', { name: en.issuedLink.close }))
  expect(bobRow.nextElementSibling).toBeNull()
  expect(screen.queryByLabelText(bobLabel)).toBeNull()
  expect(document.activeElement).toBe(bobIssuer)
})

test('[web-admin-teachers/R3-S4] Closing the link focuses the issuing row action', async () => {
  // given an issued link and the still-available action that produced it
  world([teacher()], {
    [RESET]: () => json({ link: 'https://x.test/set#token=anna' }, 201),
  })
  open()
  const row = await rowOf('Anna Smith')
  const issuer = row.getByRole('button', {
    name: en.adminTeachers.actions.resetLink,
  })
  fireEvent.click(issuer)
  const close = await screen.findByRole('button', {
    name: en.issuedLink.close,
  })
  close.focus()

  // when the link is closed
  fireEvent.click(close)

  // then the link is removed and focus returns to the issuing action
  expect(
    screen.queryByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
    ),
  ).toBeNull()
  expect(document.activeElement).toBe(issuer)
})

test('[web-admin-teachers/R3-S7] Closing the link falls back to Add teacher', async () => {
  // given reactivation gives a link and the list refresh removes Reactivate
  const state = world([teacher({ active: false, hasPassword: false })], {
    [REACTIVATE]: () => {
      state.teachers = [teacher({ hasPassword: false })]
      return json({ setPasswordLink: 'https://x.test/set#token=r' })
    },
  })
  open()
  const row = await rowOf('Anna Smith')
  fireEvent.click(
    row.getByRole('button', { name: en.adminTeachers.actions.reactivate }),
  )
  await row.findByRole('button', { name: en.adminTeachers.actions.inviteLink })
  const close = await screen.findByRole('button', {
    name: en.issuedLink.close,
  })
  close.focus()

  // when the link is closed
  fireEvent.click(close)

  // then the link is removed and focus returns to Add teacher
  expect(
    screen.queryByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
    ),
  ).toBeNull()
  expect(document.activeElement).toBe(await addButton())
})

test('[web-admin-teachers/R3-S7] Closing before the reactivated row refresh keeps focus on Add teacher', async () => {
  let refresh!: (response: Response) => void
  const freshList = new Promise<Response>((resolve) => {
    refresh = resolve
  })
  const inactive = teacher({ active: false, hasPassword: false })
  let reactivated = false
  world([inactive], {
    'GET admin/teachers': () =>
      reactivated ? freshList : jsonPage([inactive]),
    [REACTIVATE]: () => {
      reactivated = true
      return json({ setPasswordLink: 'https://x.test/set#token=r' })
    },
  })
  open()
  const row = await rowOf('Anna Smith')
  const reactivation = row.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.actions.reactivate,
  })
  fireEvent.click(reactivation)
  const close = await screen.findByRole('button', {
    name: en.issuedLink.close,
  })
  await waitFor(() => expect(reactivation.disabled).toBe(false))
  close.focus()

  // Close while the obsolete Reactivate button is still in the row.
  const add = await addButton()
  fireEvent.click(close)
  expect(
    screen.queryByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
    ),
  ).toBeNull()
  expect(document.activeElement).toBe(add)

  refresh(jsonPage([teacher({ hasPassword: false })]))
  await row.findByRole('button', { name: en.adminTeachers.actions.inviteLink })
  expect(reactivation.isConnected).toBe(false)
  expect(document.activeElement).toBe(add)
})

test('[web-admin-teachers/R3-S2] A new link clears the Copied message', async () => {
  // given
  let issued = 0
  world([teacher()], {
    [RESET]: () => json({ link: `https://x.test/set#token=${++issued}` }, 201),
  })
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  open()
  const row = await rowOf('Anna Smith')
  const resetLink = () =>
    row.getByRole<HTMLButtonElement>('button', {
      name: en.adminTeachers.actions.resetLink,
    })
  fireEvent.click(resetLink())
  await screen.findByDisplayValue('https://x.test/set#token=1')
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))
  await screen.findByText(en.issuedLink.copied)
  await waitFor(() => expect(resetLink().disabled).toBe(false))

  // when
  fireEvent.click(resetLink())

  // then
  await screen.findByDisplayValue('https://x.test/set#token=2')
  expect(screen.queryByText(en.issuedLink.copied)).toBeNull()
  expect(screen.queryByText(en.issuedLink.copyByHand)).toBeNull()
})

test('[web-admin-teachers/R5-S2] Password reset link for a teacher with a password', async () => {
  // given
  world([teacher()], {})

  // when
  open()
  const row = await rowOf('Anna Smith')

  // then
  expect(
    row.getByRole('button', { name: en.adminTeachers.actions.resetLink }),
  ).toBeTruthy()
  expect(
    row.queryByRole('button', { name: en.adminTeachers.actions.inviteLink }),
  ).toBeNull()
})

test('[web-admin-teachers/R5-S3] No link for a deactivated teacher', async () => {
  // given
  world([teacher({ active: false })], {})

  // when
  open()
  const row = await rowOf('Anna Smith')

  // then
  expect(
    row.getByRole('button', { name: en.adminTeachers.actions.reactivate }),
  ).toBeTruthy()
  expect(
    row.queryByRole('button', { name: en.adminTeachers.actions.resetLink }),
  ).toBeNull()
  expect(
    row.queryByRole('button', { name: en.adminTeachers.actions.inviteLink }),
  ).toBeNull()
})

test("[web-admin-teachers/R5-S4] A row's buttons wait for its request", async () => {
  // given
  world([teacher()], { [RESET]: () => new Promise<Response>(() => {}) })
  open()
  const row = await rowOf('Anna Smith')
  const link = row.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.actions.resetLink,
  })
  const deactivate = deactivateButton(row)
  fireEvent.click(link)
  await waitFor(() => expect(link.disabled).toBe(true))

  // when the same button, now named by its busy label, is pressed again, and Deactivate
  const busy = row.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.busy.resetLink,
  })
  expect(busy).toBe(link)
  fireEvent.click(busy)
  fireEvent.click(deactivate)

  // then
  expect(actionCalls(RESET)).toHaveLength(1)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(busy.disabled).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(deactivate.disabled).toBe(true)
  expect(deactivate.getAttribute('aria-busy')).toBeNull()
})

test('[web-admin-teachers/R5-S5] A failed link request is reported', async () => {
  // given
  world([teacher()], { [RESET]: () => problem(403, 'CSRF_INVALID') })
  open()
  const row = await rowOf('Anna Smith')

  // when
  fireEvent.click(
    row.getByRole('button', { name: en.adminTeachers.actions.resetLink }),
  )

  // then
  expect(await screen.findByText(en.errors.CSRF_INVALID)).toBeTruthy()
  expect(screen.queryByLabelText(/^Link for/)).toBeNull()
  const button = row.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.actions.resetLink,
  })
  await waitFor(() => expect(button.disabled).toBe(false))
})

// Regression tests for review findings, not spec scenarios. jsdom has no real modal dialog:
// the "close" a browser sends after an Escape it could not cancel is simulated by hand.
function closeNatively(dialog: HTMLElement) {
  dialog.removeAttribute('open')
  fireEvent(dialog, new Event('close'))
}

test('A native close while creating keeps the dialog open and a failure shows in it', async () => {
  // given a create request that is still running
  let fail: () => void = () => {}
  backend({
    list: () => jsonPage([]),
    create: () =>
      new Promise<Response>((resolve) => {
        fail = () => resolve(problem(400, 'VALIDATION_FAILED'))
      }) as unknown as Response,
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')
  fireEvent.click(submitButton())
  await waitFor(() => expect(busySubmitButton().disabled).toBe(true))

  // when the browser closes the dialog itself
  const dialog = screen.getByRole('dialog')
  closeNatively(dialog)

  // then it is open again, still busy, and the failure shows in it with the values kept
  expect(dialog.hasAttribute('open')).toBe(true)
  expect(busySubmitButton().disabled).toBe(true)
  fail()
  expect(
    await screen.findByText(en.adminTeachers.create.validationFailed),
  ).toBeTruthy()
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name).value,
  ).toBe('Anna Smith')
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.email)
      .value,
  ).toBe('anna@example.com')
})

test('A native close while not creating closes the dialog and Add opens an empty one', async () => {
  // given
  backend({ list: () => jsonPage([]) })
  open()
  await fillForm('Anna Smith', 'anna@example.com')

  // when the browser closes the dialog itself
  closeNatively(screen.getByRole('dialog'))

  // then it is gone and the Add button opens a fresh, empty one
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await openDialog()
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name).value,
  ).toBe('')
})

test('A native close while deactivating keeps the confirm dialog open', async () => {
  // given a deactivate request that is still running
  world([teacher()], { [DEACTIVATE]: () => new Promise<Response>(() => {}) })
  open()
  fireEvent.click(deactivateButton(await rowOf('Anna Smith')))
  const dialog = await screen.findByRole('dialog')
  const confirm = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.deactivate.confirm,
  })
  fireEvent.click(confirm)
  await waitFor(() => expect(confirm.disabled).toBe(true))

  // when the browser closes the dialog itself
  closeNatively(dialog)

  // then it is open again and still busy, the same button named by its busy label
  expect(dialog.hasAttribute('open')).toBe(true)
  expect(confirm.disabled).toBe(true)
  expect(
    within(dialog).getByRole('button', {
      name: en.adminTeachers.deactivate.confirming,
    }),
  ).toBe(confirm)
})

test('A native close while not deactivating closes the confirm dialog', async () => {
  // given
  world([teacher()], {})
  open()
  const opener = deactivateButton(await rowOf('Anna Smith'))
  fireEvent.click(opener)

  // when
  closeNatively(await screen.findByRole('dialog'))

  // then
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(opener)
  expect(document.activeElement).toBe(opener)
})

test.each(['link', 'add button', 'document'] as const)(
  '[web-admin-teachers/R3-S8] Copy feedback and focus survive moving a standalone issued link (moved focus: %s)',
  async (focusBeforeMove) => {
    // given a created teacher whose list reload is still pending, and a copied link
    const anna = teacher({ id: '1', name: 'Anna Smith' })
    const zoe = teacher({
      id: '2',
      name: 'Zoe Young',
      email: 'zoe@example.com',
    })
    let created = false
    let finishReload!: (response: Response) => void
    const refresh = new Promise<Response>((resolve) => {
      finishReload = resolve
    })
    backend({
      list: () => (created ? refresh : jsonPage([anna])),
      create: () => {
        created = true
        return json({ id: '2', setPasswordLink: 'https://x.test/s#t=1' }, 201)
      },
    })
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    })
    open()
    await fillForm('Zoe Young', 'zoe@example.com')
    fireEvent.click(submitButton())
    const standalone = await screen.findByDisplayValue('https://x.test/s#t=1')
    expect(standalone.closest('table')).toBeNull()
    const copy = screen.getByRole<HTMLButtonElement>('button', {
      name: en.issuedLink.copy,
    })
    fireEvent.click(copy)
    await screen.findByText(en.issuedLink.copied)
    copy.focus()
    expect(document.activeElement).toBe(copy)
    const add = await addButton()
    if (focusBeforeMove === 'add button') add.focus()
    if (focusBeforeMove === 'document') {
      copy.blur()
      expect(document.activeElement).toBe(document.body)
    }

    // when the list returns and the box moves immediately after Zoe
    finishReload(jsonPage([anna, zoe]))
    await screen.findByText('Zoe Young', { exact: true })

    // then the link and Copied message appear once, and focus follows its owner
    const follow = followAfter(teacherRowFor('Zoe Young'))
    expect(follow.getByDisplayValue('https://x.test/s#t=1')).toBeTruthy()
    expect(screen.getAllByDisplayValue('https://x.test/s#t=1')).toHaveLength(1)
    expect(follow.getByText(en.issuedLink.copied)).toBeTruthy()
    const followCopy = follow.getByRole('button', { name: en.issuedLink.copy })
    const expectedFocus = {
      link: followCopy,
      'add button': add,
      document: document.body,
    }
    expect(document.activeElement).toBe(expectedFocus[focusBeforeMove])
  },
)

test('Focus moves to Reactivate after a successful deactivation', async () => {
  // given
  const state = world([teacher()], {
    [DEACTIVATE]: () => {
      state.teachers = [teacher({ active: false })]
      return new Response(null, { status: 204 })
    },
  })
  open()
  fireEvent.click(deactivateButton(await rowOf('Anna Smith')))
  const dialog = await screen.findByRole('dialog')

  // when
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: en.adminTeachers.deactivate.confirm,
    }),
  )

  // then
  await screen.findByText('Deactivated')
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('button', {
        name: en.adminTeachers.actions.reactivate,
      }),
    ),
  )
})

test('Focus is not stolen by a late reload after a deactivation', async () => {
  // given a deactivation whose list reload is still pending
  let deactivated = false
  let finishReload: () => void = () => {}
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const path = url.replace('/api/', '').split('?')[0]
    if (path === 'me') {
      return Promise.resolve(json(admin))
    }
    if (path === 'admin/teachers' && method === 'GET') {
      if (!deactivated) {
        return Promise.resolve(jsonPage([teacher()]))
      }
      return new Promise<Response>((resolve) => {
        finishReload = () => resolve(jsonPage([teacher({ active: false })]))
      })
    }
    if (`${method} ${path}` === DEACTIVATE) {
      deactivated = true
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    return Promise.resolve(problem(404, 'NOT_FOUND'))
  })
  open()
  fireEvent.click(deactivateButton(await rowOf('Anna Smith')))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.adminTeachers.deactivate.confirm,
    }),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(deactivated).toBe(true))
  await waitFor(() => expect(typeof finishReload).toBe('function'))

  // when the admin moves on before the reload lands
  const add = await addButton()
  add.focus()
  finishReload()

  // then the row shows Reactivate but focus stays where the admin put it
  await screen.findByText('Deactivated')
  expect(document.activeElement).toBe(add)
})

function validationFailed(errors: { field: string; code: string }[]) {
  return new Response(
    JSON.stringify({ status: 400, code: 'VALIDATION_FAILED', errors }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

test('[web-client/R17-S1] Errors are shown under their fields in the Add teacher dialog', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () =>
      validationFailed([
        { field: 'email', code: 'INVALID_FORMAT' },
        { field: 'name', code: 'TOO_LONG' },
        { field: 'name', code: 'INVALID_FORMAT' },
      ]),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')

  // when
  fireEvent.click(submitButton())

  // then
  const tooLong = await screen.findByText(en.fieldErrors.TOO_LONG)
  const format = screen.getByText(en.fieldErrors.INVALID_FORMAT)
  const nameInput = screen.getByLabelText<HTMLInputElement>(
    en.adminTeachers.create.name,
  )
  const emailInput = screen.getByLabelText<HTMLInputElement>(
    en.adminTeachers.create.email,
  )
  const zone = screen.getByLabelText<HTMLSelectElement>(
    en.adminTeachers.create.timeZone,
  )
  expect(nameInput.getAttribute('aria-invalid')).toBe('true')
  expect(nameInput.getAttribute('aria-describedby')).toBe(tooLong.id)
  expect(emailInput.getAttribute('aria-invalid')).toBe('true')
  expect(emailInput.getAttribute('aria-describedby')).toBe(format.id)
  expect(zone.getAttribute('aria-invalid')).toBeNull()
  expect(screen.getAllByText(en.fieldErrors.INVALID_FORMAT)).toHaveLength(1)
  expect(
    screen.queryByText(en.adminTeachers.create.validationFailed),
  ).toBeNull()
  expect(
    nameInput.closest('form')?.querySelector('[role="status"], [role="alert"]'),
  ).toBeNull()
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(nameInput.value).toBe('Anna Smith')
  expect(emailInput.value).toBe('anna@example.com')
})

test('[web-client/R17-S3] Focus moves to the first field with an error in the Add teacher dialog', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () =>
      validationFailed([
        { field: 'email', code: 'INVALID_FORMAT' },
        { field: 'name', code: 'REQUIRED' },
      ]),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')
  submitButton().focus()
  expect(document.activeElement).toBe(submitButton())

  // when
  fireEvent.click(submitButton())

  // then
  await screen.findByText(en.fieldErrors.REQUIRED)
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByLabelText(en.adminTeachers.create.name),
    ),
  )
})

test('[web-client/R17-S4] The Add teacher dialog keeps its form-level message without field errors', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () => problem(400, 'VALIDATION_FAILED'),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')

  // when
  fireEvent.click(submitButton())

  // then
  expect(
    await screen.findByText(en.adminTeachers.create.validationFailed),
  ).toBeTruthy()
  for (const label of [
    en.adminTeachers.create.name,
    en.adminTeachers.create.email,
    en.adminTeachers.create.timeZone,
  ]) {
    expect(screen.getByLabelText(label).getAttribute('aria-invalid')).toBeNull()
  }
})

test('[web-client/R18-S1] Editing a field removes only its error in the Add teacher dialog', async () => {
  // given
  let release: (response: Response) => void = () => {}
  let attempt = 0
  backend({
    list: () => jsonPage([]),
    create: () => {
      attempt += 1
      if (attempt === 1) {
        return validationFailed([
          { field: 'name', code: 'REQUIRED' },
          { field: 'email', code: 'INVALID_FORMAT' },
        ])
      }
      return new Promise<Response>((resolve) => {
        release = resolve
      })
    },
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')
  fireEvent.click(submitButton())
  await screen.findByText(en.fieldErrors.REQUIRED)
  const nameInput = screen.getByLabelText<HTMLInputElement>(
    en.adminTeachers.create.name,
  )
  const emailInput = screen.getByLabelText<HTMLInputElement>(
    en.adminTeachers.create.email,
  )

  // when
  fireEvent.change(emailInput, { target: { value: 'anna@example.org' } })

  // then
  expect(screen.queryByText(en.fieldErrors.INVALID_FORMAT)).toBeNull()
  expect(emailInput.getAttribute('aria-invalid')).toBeNull()
  expect(screen.getByText(en.fieldErrors.REQUIRED)).toBeTruthy()
  expect(nameInput.getAttribute('aria-invalid')).toBe('true')

  // and when
  fireEvent.click(submitButton())

  // then
  await waitFor(() => expect(calls('POST')).toHaveLength(2))
  expect(screen.queryByText(en.fieldErrors.REQUIRED)).toBeNull()
  expect(nameInput.getAttribute('aria-invalid')).toBeNull()
  release(json({ id: '5', link: 'http://x/y' }, 201))
})

test('[web-admin-teachers/R2-S9] The language select starts empty', async () => {
  // given
  backend({ list: () => jsonPage([]) })
  open()

  // when
  await openDialog()
  await screen.findByRole('option', { name: 'German' })

  // then
  expect(languageSelect().value).toBe('')
  expect(languageSelect().getAttribute('aria-required')).toBe('true')
  expect(languageSelect().required).toBe(false)
  expect(languageOptions()).toEqual(['German', 'English', 'Russian'])
})

test('[web-admin-teachers/R2-S10] No language, no request', async () => {
  // given
  backend({ list: () => jsonPage([]) })
  open()
  await fillForm('Anna Smith', 'anna@example.com', '')
  await screen.findByRole('option', { name: 'German' })

  // when
  fireEvent.click(submitButton())

  // then
  expect(await screen.findByText(en.languages.required)).toBeTruthy()
  expect(languageSelect().getAttribute('aria-describedby')).toBeTruthy()
  expect(
    document.getElementById(
      languageSelect().getAttribute('aria-describedby') as string,
    )?.textContent,
  ).toBe(en.languages.required)
  expect(screen.queryByText(en.fieldErrors.REQUIRED)).toBeNull()
  expect(calls('POST')).toHaveLength(0)
})

test('Submitting without a language clears the errors of the previous submit', async () => {
  // given a failed submit that left a message and a field error
  backend({
    list: () => jsonPage([]),
    create: () =>
      validationFailed([{ field: 'email', code: 'INVALID_FORMAT' }]),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')
  fireEvent.click(submitButton())
  await screen.findByText(en.fieldErrors.INVALID_FORMAT)

  // when the language is cleared and the dialog is submitted again
  fireEvent.change(languageSelect(), { target: { value: '' } })
  fireEvent.click(submitButton())

  // then only the language message is left
  expect(await screen.findByText(en.languages.required)).toBeTruthy()
  expect(screen.queryByText(en.fieldErrors.INVALID_FORMAT)).toBeNull()
  expect(
    screen.queryByText(en.adminTeachers.create.validationFailed),
  ).toBeNull()
  expect(calls('POST')).toHaveLength(1)
})

test('[web-admin-teachers/R2-S11] The request carries the language', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () =>
      json({ id: '2', setPasswordLink: 'https://x.test/s#t=1' }, 201),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com', 'de')

  // when
  fireEvent.click(submitButton())

  // then
  await waitFor(() => expect(calls('POST')).toHaveLength(1))
  expect(sentBody().nativeLanguage).toBe('de')
})

test('[web-admin-teachers/R2-S12] A language the backend rejects', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    create: () =>
      new Response(
        JSON.stringify({
          status: 400,
          code: 'VALIDATION_FAILED',
          errors: [{ field: 'nativeLanguage', code: 'INVALID_FORMAT' }],
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com', 'de')

  // when
  fireEvent.click(submitButton())

  // then
  expect(await screen.findByText(en.fieldErrors.INVALID_FORMAT)).toBeTruthy()
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(
    document.getElementById(
      languageSelect().getAttribute('aria-describedby') as string,
    )?.textContent,
  ).toBe(en.fieldErrors.INVALID_FORMAT)
  expect(languageSelect().value).toBe('de')
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name).value,
  ).toBe('Anna Smith')
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.email)
      .value,
  ).toBe('anna@example.com')
})

test('[web-admin-teachers/R2-S13] The language list does not load', async () => {
  // given
  let attempt = 0
  backend({
    list: () => jsonPage([]),
    languages: () =>
      attempt++ === 0 ? problem(500, 'INTERNAL_ERROR') : languagesResponse(),
  })
  open()

  // when
  await fillForm('Anna Smith', 'anna@example.com', '')
  const dialog = within(screen.getByRole('dialog'))
  const alert = await dialog.findByRole('alert')
  const retry = dialog.getByRole('button', { name: en.ui.tryAgain })
  expect(alert.textContent).toBe(en.languages.loadFailed)
  expect(alert.contains(retry)).toBe(false)
  expect(retry.classList.contains(buttonStyles.secondary)).toBe(true)
  expect(submitButton().classList.contains(buttonStyles.primary)).toBe(true)
  fireEvent.click(submitButton())
  await screen.findByText(en.languages.required)
  fireEvent.click(retry)

  // then
  expect(calls('POST')).toHaveLength(0)
  await screen.findByRole('option', { name: 'German' })
  expect(screen.queryByText(en.languages.loadFailed)).toBeNull()
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.name).value,
  ).toBe('Anna Smith')
  expect(
    screen.getByLabelText<HTMLInputElement>(en.adminTeachers.create.email)
      .value,
  ).toBe('anna@example.com')
  expect(languageOptions()).toEqual(['German', 'English', 'Russian'])
})

test('[web-admin-teachers/R2-S14] A language with no name shows its code', async () => {
  // given
  backend({
    list: () => jsonPage([]),
    languages: () => languagesResponse(['de', 'sv']),
  })
  open()

  // when
  await openDialog()
  await screen.findByRole('option', { name: 'German' })

  // then
  expect(languageOptions()).toEqual(['German', 'sv'])
})

test('A blank name and a missing language are shown together', async () => {
  // given
  backend({ list: () => jsonPage([]) })
  open()
  await fillForm('', 'anna@example.com', '')
  await screen.findByRole('option', { name: 'German' })

  // when
  fireEvent.click(submitButton())

  // then both errors are shown and nothing is sent
  expect(await screen.findByText(en.languages.required)).toBeTruthy()
  expect(screen.getByText(en.fieldErrors.REQUIRED)).toBeTruthy()
  expect(calls('POST')).toHaveLength(0)
})

test('[web-client/R23-S1] The plus of Add teacher uses the set plus', async () => {
  // given a logged-in admin on /admin
  backend({ list: () => jsonPage([]) })
  open()

  // when the Add teacher button is read by role and name
  const button = await addButton()

  // then its first child is a hidden svg, followed by the label
  const icon = button.firstElementChild!
  expect(icon.tagName.toLowerCase()).toBe('svg')
  expect(icon.getAttribute('aria-hidden')).toBe('true')
  expect(icon.getAttribute('focusable')).toBe('false')
  expect(button.textContent).toBe(en.adminTeachers.add)
  expect(icon.nextSibling?.textContent).toBe(en.adminTeachers.add)

  // and its path is the set's plus
  expect(icon.querySelector('path')?.getAttribute('d')).toBe('M10 4v12M4 10h12')
})

test('[web-client/R23-S2] Create teacher and the other dialog buttons have no icon', async () => {
  // given a teacher is available and Add teacher is open
  backend({ list: () => jsonPage([teacher()]) })
  open()
  const dialog = await openDialog()

  // when the dialog's buttons are read by role and name,
  // then the header Close has the shared icon and the footer buttons have none
  function expectOnlyCloseIcon(modal: HTMLElement, labels: string[]) {
    const buttons = within(modal)
    const close = buttons.getByRole('button', { name: en.ui.closeDialog })
    const icon = close.querySelector('svg')
    expect(icon?.querySelector('path')?.getAttribute('d')).toBe(
      'M5 5l10 10M15 5L5 15',
    )
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(icon?.getAttribute('focusable')).toBe('false')
    for (const name of labels) {
      expect(
        buttons.getByRole('button', { name }).querySelector('svg'),
      ).toBeNull()
    }
  }
  expectOnlyCloseIcon(dialog, [
    en.adminTeachers.create.cancel,
    en.adminTeachers.create.submit,
  ])
  const close = within(dialog).getByRole('button', { name: en.ui.closeDialog })
  fireEvent.click(close)
  fireEvent.click(deactivateButton(await rowOf('Anna Smith')))
  expectOnlyCloseIcon(await screen.findByRole('dialog'), [
    en.adminTeachers.deactivate.cancel,
    en.adminTeachers.deactivate.confirm,
  ])
})

test('[web-client/R27-S1] Add teacher and Create teacher are the accent primary', async () => {
  // given a logged-in admin on /admin
  backend({ list: () => jsonPage([]) })
  open()

  // when the two buttons are read by role and name
  const add = await addButton()
  await openDialog()
  const create = submitButton()

  // then each has the primary class of Button and no other variant class
  for (const button of [add, create]) {
    expect(button.className).toContain(buttonStyles.primary)
    expect(button.className).not.toContain(buttonStyles.secondary)
    expect(button.className).not.toContain(buttonStyles.danger)
  }

  // and the primary rule fills with the accent and sets the on-accent text
  const css = readFileSync(
    `${import.meta.dirname}/../ui/Button.module.css`,
    'utf8',
  )
  const primary = /\.primary\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
  expect(primary).toContain('color: var(--color-on-accent);')
  expect(primary).toContain('background: var(--color-accent);')
})

test('[web-client/R27-S4] Deactivate uses danger text in the row and danger fill in the dialog', async () => {
  // given an admin page with an active teacher
  world([teacher()], {})
  open()
  const row = await rowOf('Anna Smith')

  // when the row action is read by role and name and opens the confirmation
  const button = deactivateButton(row)
  fireEvent.click(button)
  const dialog = await screen.findByRole('dialog')
  const confirm = within(dialog).getByRole('button', {
    name: en.adminTeachers.deactivate.confirm,
  })

  // then the row has the danger text variant and the confirmation has the fill
  expect(button.classList).toContain(buttonStyles.dangerText)
  expect(button.classList).not.toContain(buttonStyles.danger)
  expect(confirm.classList).toContain(buttonStyles.danger)
  expect(confirm.classList).not.toContain(buttonStyles.dangerText)
})

test('[web-client/R28-S3] The time zone select of the Add teacher dialog has the shared chevron', async () => {
  // given the Add teacher dialog is open
  backend({ list: () => jsonPage([]) })
  open()
  const dialog = await openDialog()

  // when the arrow of the time zone select is read
  const select = within(dialog).getByLabelText(en.adminTeachers.create.timeZone)
  const arrow = select.parentElement!.querySelector('[data-select-arrow]')!

  // then it is hidden and holds only the chevron svg of the icon table
  expect(arrow.getAttribute('aria-hidden')).toBe('true')
  expect(arrow.querySelectorAll('svg')).toHaveLength(1)
  expect(arrow.querySelector('svg path')?.getAttribute('d')).toBe(
    'M5 8l5 5 5-5',
  )
  expect(arrow.querySelector('svg')?.getAttribute('class')).toBe(
    iconStyles.default,
  )
})

test('[web-client/R29-S3] Create teacher shows its busy label while the request runs and its idle label after a failure', async () => {
  // given a create request that is held
  let finish: (response: Response) => void = () => {}
  backend({
    list: () => jsonPage([]),
    create: () =>
      new Promise<Response>((resolve) => {
        finish = resolve
      }) as unknown as Response,
  })
  open()
  await fillForm('Anna Smith', 'anna@example.com')
  const idle = submitButton()
  expect(idle.getAttribute('aria-busy')).toBeNull()

  // when the form is submitted
  fireEvent.click(idle)

  // then the same button is found by its busy label, disabled and marked busy
  await waitFor(() => expect(busySubmitButton().disabled).toBe(true))
  const busy = busySubmitButton()
  expect(busy).toBe(idle)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(
    screen.queryByRole('button', { name: en.adminTeachers.create.submit }),
  ).toBeNull()

  // and when the request fails it is found by its idle label again
  finish(problem(500, 'INTERNAL_ERROR'))
  expect(await screen.findByText(en.errors.INTERNAL_ERROR)).toBeTruthy()
  expect(submitButton().disabled).toBe(false)
  expect(submitButton().getAttribute('aria-busy')).toBeNull()
})

test.each([
  ['an invite link', false, 'inviteLink'],
  ['a reset link', true, 'resetLink'],
] as const)(
  '[web-client/R29-S4] The pressed row button shows the busy label of %s and the row waits',
  async (_name, hasPassword, key) => {
    // given a request for a link that is held
    world([teacher({ hasPassword })], {
      [RESET]: () => new Promise<Response>(() => {}),
    })
    open()
    const row = await rowOf('Anna Smith')
    const pressed = row.getByRole<HTMLButtonElement>('button', {
      name: en.adminTeachers.actions[key],
    })

    // when it is pressed
    fireEvent.click(pressed)

    // then it shows its own busy label with aria-busy
    await waitFor(() =>
      expect(
        row.getByRole('button', { name: en.adminTeachers.busy[key] }),
      ).toBe(pressed),
    )
    expect(pressed.disabled).toBe(true)
    expect(pressed.getAttribute('aria-busy')).toBe('true')

    // and the other button of the row keeps its label, is disabled and is not busy
    const other = deactivateButton(row)
    expect(other.disabled).toBe(true)
    expect(other.getAttribute('aria-busy')).toBeNull()
  },
)

test('[web-client/R29-S4] Reactivate shows its busy label and the other row buttons are not busy', async () => {
  // given a deactivated teacher and a reactivate request that is held
  world([teacher({ active: false })], {
    [REACTIVATE]: () => new Promise<Response>(() => {}),
  })
  open()
  const row = await rowOf('Anna Smith')
  const pressed = row.getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.actions.reactivate,
  })

  // when it is pressed
  fireEvent.click(pressed)

  // then it shows its own busy label with aria-busy
  await waitFor(() =>
    expect(
      row.getByRole('button', { name: en.adminTeachers.busy.reactivate }),
    ).toBe(pressed),
  )
  expect(pressed.disabled).toBe(true)
  expect(pressed.getAttribute('aria-busy')).toBe('true')
  expect(
    row
      .getAllByRole('button')
      .filter((button) => button.getAttribute('aria-busy') === 'true'),
  ).toHaveLength(1)
})

test('[web-client/R29-S4] Confirm shows its busy label, Cancel keeps its label and is disabled, and the row Deactivate is not busy', async () => {
  // given the deactivate dialog and a request that is held
  world([teacher()], { [DEACTIVATE]: () => new Promise<Response>(() => {}) })
  open()
  const row = await rowOf('Anna Smith')
  fireEvent.click(deactivateButton(row))
  const dialog = await screen.findByRole('dialog')
  const confirm = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.deactivate.confirm,
  })

  // when Confirm is pressed
  fireEvent.click(confirm)

  // then it shows its busy label with aria-busy
  await waitFor(() =>
    expect(
      within(dialog).getByRole('button', {
        name: en.adminTeachers.deactivate.confirming,
      }),
    ).toBe(confirm),
  )
  expect(confirm.disabled).toBe(true)
  expect(confirm.getAttribute('aria-busy')).toBe('true')

  // and Cancel keeps its label, is disabled and is not busy
  const cancel = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.deactivate.cancel,
  })
  expect(cancel.disabled).toBe(true)
  expect(cancel.getAttribute('aria-busy')).toBeNull()
})

test('A bare-array teacher list answer shows the load-error state, not the empty state', async () => {
  listBody(() => json([teacher()]))
  open()

  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.queryByText(en.adminTeachers.empty)).toBeNull()
  expect(screen.getByRole('button', { name: en.ui.tryAgain })).toBeTruthy()
})

// A list stub that answers every list request with `body`.
function listBody(body: () => Response) {
  fetchMock.mockImplementation((url: string) => {
    const path = url.replace('/api/', '').split('?')[0]
    if (path === 'me') {
      return Promise.resolve(json(admin))
    }
    if (path === 'admin/teachers') {
      return Promise.resolve(body())
    }
    return Promise.resolve(problem(404, 'NOT_FOUND'))
  })
}

// ---- Search and the page in the URL (R1-S10 to R1-S12, R6) ----

let navigateTo: NavigateFunction

// Shows the location and how it was reached, and lets a test navigate (Back is `-1`).
function Probe() {
  const location = useLocation()
  const type = useNavigationType()
  const navigate = useNavigate()
  useEffect(() => {
    navigateTo = navigate
  })
  return (
    <output data-testid="location">{`${location.pathname}${location.search}|${type}`}</output>
  )
}

function openAt(entries: string[], index = entries.length - 1) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={index}>
      <App />
      <Probe />
    </MemoryRouter>,
  )
}

function here() {
  return screen.getByTestId('location').textContent
}

async function go(to: string | number) {
  await act(async () => {
    void (typeof to === 'number' ? navigateTo(to) : navigateTo(to))
  })
}

type ListHandler = (params: URLSearchParams) => Response | Promise<Response>

// Answers /api/me as the admin and every list request from `list` (by its query), and other
// requests from `others` (keyed "METHOD path"), else 404.
function listBackend(list: ListHandler, others: Record<string, Handler> = {}) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const [path, query = ''] = url.replace('/api/', '').split('?')
    if (path === 'me') {
      return Promise.resolve(json(admin))
    }
    if (path === 'languages') {
      return Promise.resolve(languagesResponse())
    }
    const other = others[`${method} ${path}`]
    if (other) {
      return Promise.resolve(other())
    }
    if (path === 'admin/teachers' && method === 'GET') {
      return Promise.resolve(list(new URLSearchParams(query)))
    }
    return Promise.resolve(problem(404, 'NOT_FOUND'))
  })
}

function listRequests() {
  return calls('GET').map(
    (call) => new URLSearchParams(String(call[0]).split('?')[1] ?? ''),
  )
}

function lastRequest() {
  return listRequests().at(-1)!
}

function people(count: number, prefix = 'Person') {
  return Array.from({ length: count }, (_, index) =>
    teacher({
      id: String(100 + index),
      name: `${prefix} ${String(index + 1).padStart(2, '0')}`,
      email: `${prefix.toLowerCase()}${index + 1}@example.com`,
    }),
  )
}

// A backend with `all` teachers that pages and filters by `q` (name or email) like the real one.
function searchable(all: ReturnType<typeof teacher>[]) {
  return (params: URLSearchParams) => {
    const q = (params.get('q') ?? '').toLowerCase()
    const matching = all.filter(
      (item) =>
        q === '' ||
        String(item.name).toLowerCase().includes(q) ||
        String(item.email).toLowerCase().includes(q),
    )
    const size = Number(params.get('size'))
    const from = Number(params.get('page')) * size
    return json({
      items: matching.slice(from, from + size),
      total: matching.length,
    })
  }
}

function searchBox() {
  return screen.getByLabelText<HTMLInputElement>(en.adminTeachers.search.label)
}

function type(text: string) {
  fireEvent.change(searchBox(), { target: { value: text } })
}

function enter() {
  return fireEvent.submit(searchBox().closest('form')!)
}

function pause(ms = 400) {
  return act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
}

// The page's own status region (the frame has others).
function statusRegion() {
  return within(screen.getByRole('main')).getByRole('status')
}

function listArea() {
  return screen.getByRole('table').parentElement!
}

test('[web-admin-teachers/R1-S10] The list is one page and the count is the total', async () => {
  // given 25 teachers
  listBackend(searchable(people(25)))

  // when
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // then one request for the first page, 20 rows, the total as the count
  expect(listRequests()).toHaveLength(1)
  expect(lastRequest().get('page')).toBe('0')
  expect(lastRequest().get('size')).toBe('20')
  expect(lastRequest().has('q')).toBe(false)
  expect(teacherRows()).toHaveLength(20)
  expect(pageHeader().getByText('25', { exact: true })).toBeTruthy()
})

test.each(['reset link', 'deactivate', 'try again'] as const)(
  '[web-admin-teachers/R1-S11] A reload keeps the current search and page (%s)',
  async (how) => {
    // given /admin?q=an&page=2
    let failing = false
    listBackend(
      () =>
        failing
          ? problem(500, 'INTERNAL_ERROR')
          : json({ items: [teacher()], total: 25 }),
      {
        [RESET]: () => {
          failing = how === 'try again'
          return json({ link: 'https://x.test/set#token=anna' }, 201)
        },
        [DEACTIVATE]: () => json({}, 204),
      },
    )
    openAt(['/admin?q=an&page=2'])
    const anna = await rowOf('Anna Smith')

    // when
    if (how === 'deactivate') {
      fireEvent.click(deactivateButton(anna))
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: en.adminTeachers.deactivate.confirm,
        }),
      )
    } else {
      fireEvent.click(
        anna.getByRole('button', { name: en.adminTeachers.actions.resetLink }),
      )
    }
    if (how === 'try again') {
      await screen.findByRole('alert')
      failing = false
      fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
    }

    // then every list request carries the view and the URL is unchanged
    await waitFor(() => expect(listRequests().length).toBeGreaterThan(1))
    await pause(50)
    for (const params of listRequests()) {
      expect(params.get('q')).toBe('an')
      expect(params.get('page')).toBe('1')
      expect(params.get('size')).toBe('20')
    }
    expect(here()).toBe('/admin?q=an&page=2|POP')
  },
)

test.each([
  ['reset link', 'view'],
  ['create', 'view'],
  ['reset link', 'search'],
] as const)(
  '[web-admin-teachers/R1-S12] A reload after a view change carries the new view (%s, %s)',
  async (action, change) => {
    // given an action held while the page is page 1
    let release!: (response: Response) => void
    const held = new Promise<Response>((resolve) => {
      release = resolve
    })
    const all = people(45)
    const answer = searchable(all)
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const [path, query = ''] = url.replace('/api/', '').split('?')
      if (path === 'me') return Promise.resolve(json(admin))
      if (path === 'languages') return Promise.resolve(languagesResponse())
      if (path === 'admin/teachers' && method === 'POST') return held
      if (path.endsWith('reset-link')) return held
      if (path === 'admin/teachers') {
        return Promise.resolve(answer(new URLSearchParams(query)))
      }
      return Promise.resolve(problem(404, 'NOT_FOUND'))
    })
    openAt(['/admin?page=1'])
    await screen.findByText('Person 01')
    if (action === 'create') {
      await fillForm('Zoe Young', 'zoe@example.com')
      fireEvent.click(submitButton())
    } else {
      fireEvent.click(
        (await rowOf('Person 01')).getByRole('button', {
          name: en.adminTeachers.actions.resetLink,
        }),
      )
    }

    // when the view changes and then the held request ends
    if (change === 'view') {
      await go('/admin?page=2')
      await screen.findByText('Person 21')
    } else {
      type('person 3')
      await waitFor(() => expect(here()).toContain('q=person+3'))
    }
    const before = listRequests().length
    release(
      action === 'create'
        ? json({ id: '999', setPasswordLink: 'https://x.test/s#t=1' }, 201)
        : json({ link: 'https://x.test/set#token=1' }, 201),
    )

    // then the reload that follows carries the new view
    await waitFor(() => expect(listRequests().length).toBeGreaterThan(before))
    // (a create also sends the by-email lookup, size 100, after the reload)
    const reload = listRequests()
      .filter((params) => params.get('size') === '20')
      .at(-1)!
    if (change === 'view') {
      expect(reload.get('page')).toBe('1')
      expect(reload.has('q')).toBe(false)
      expect(here()).toBe('/admin?page=2|PUSH')
      expect(await screen.findByText('Person 21')).toBeTruthy()
      expect(screen.queryByText('Person 01')).toBeNull()
    } else {
      expect(reload.get('q')).toBe('person 3')
      expect(reload.get('page')).toBe('0')
    }
  },
)

test('[web-admin-teachers/R6-S2] Typing searches after a pause', async () => {
  // given
  listBackend(searchable(people(30)))
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when the admin types "ann" one character at a time, then pauses
  type('a')
  await pause(100)
  type('an')
  await pause(100)
  type('ann')
  expect(listRequests()).toHaveLength(1)
  await waitFor(() => expect(listRequests()).toHaveLength(2))
  await pause()

  // then one request, with q and page 0, and the URL replaced
  expect(listRequests()).toHaveLength(2)
  expect(lastRequest().get('q')).toBe('ann')
  expect(lastRequest().get('page')).toBe('0')
  expect(here()).toBe('/admin?q=ann|REPLACE')
})

test('[web-admin-teachers/R6-S3] Enter searches at once', async () => {
  // given
  listBackend(searchable(people(30)))
  openAt(['/admin'])
  await screen.findByText('Person 01')
  searchBox().focus()
  type('ann')

  // when
  const notPrevented = enter()

  // then the request is sent at once, once, and focus stays in the field
  expect(notPrevented).toBe(false)
  await waitFor(() => expect(listRequests()).toHaveLength(2))
  expect(lastRequest().get('q')).toBe('ann')
  await pause()
  expect(listRequests()).toHaveLength(2)
  expect(document.activeElement).toBe(searchBox())
})

test('[web-admin-teachers/R6-S4] The search is kept in the URL', async () => {
  // given a search that was left by going forward
  listBackend(searchable(people(30)))

  // when the page is opened with it (a reload), and by going Back to it
  openAt(['/admin?q=person+1', '/admin'], 1)
  await screen.findByText('Person 02')
  await go(-1)

  // then the field holds the text, the request carries it and the rows are its rows
  await waitFor(() => expect(searchBox().value).toBe('person 1'))
  await waitFor(() => expect(lastRequest().get('q')).toBe('person 1'))
  expect(await screen.findByText('Person 10')).toBeTruthy()
  expect(screen.queryByText('Person 02')).toBeNull()
})

test.each([
  ['a blank value', '?q=%20%20', '', '/admin'],
  [
    '250 letters',
    `?q=${'a'.repeat(250)}`,
    'a'.repeat(200),
    `/admin?q=${'a'.repeat(200)}`,
  ],
  [
    '199 letters and an emoji',
    `?q=${'a'.repeat(199)}%F0%9F%98%80`,
    'a'.repeat(199),
    `/admin?q=${'a'.repeat(199)}`,
  ],
])(
  '[web-admin-teachers/R6-S5] The search text is cleaned (%s)',
  async (_name, query, sent, url) => {
    // given
    listBackend(() => json({ items: [teacher()], total: 1 }))

    // when
    openAt([`/admin${query}`])
    await screen.findByText('Anna Smith')

    // then
    expect(listRequests()).toHaveLength(1)
    expect(lastRequest().get('q') ?? '').toBe(sent)
    expect(lastRequest().has('q')).toBe(sent !== '')
    expect(searchBox().value).toBe(sent)
    await waitFor(() => expect(here()).toBe(`${url}|REPLACE`))
    expect(screen.queryByRole('alert')).toBeNull()
  },
)

test.each(['empty', 'error'] as const)(
  '[web-admin-teachers/R6-S6] The field stays when there are no teachers or the load fails (%s)',
  async (state) => {
    // given
    listBackend(() =>
      state === 'empty'
        ? json({ items: [], total: 0 })
        : problem(500, 'INTERNAL_ERROR'),
    )

    // when
    openAt(['/admin'])

    // then
    if (state === 'empty') {
      await screen.findByText(en.adminTeachers.empty)
    } else {
      await screen.findByRole('alert')
    }
    expect(
      within(screen.getByRole('search')).getByLabelText(
        en.adminTeachers.search.label,
      ),
    ).toBeTruthy()
    expect(screen.queryByText(/^No teachers match/)).toBeNull()
  },
)

test('[web-admin-teachers/R6-S7] A search with no result', async () => {
  // given
  listBackend(searchable(people(5)))
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when
  type('zzz')

  // then
  const message = await screen.findByText('No teachers match “zzz”.')
  const clear = screen.getByRole('button', {
    name: en.adminTeachers.search.clear,
  })
  expect(clear.classList.contains(buttonStyles.secondary)).toBe(true)
  expect(message.closest('[aria-busy]')).toBe(clear.closest('[aria-busy]'))
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByText(en.adminTeachers.empty)).toBeNull()
  expect(pageHeader().getByText('0', { exact: true })).toBeTruthy()
})

test('[web-admin-teachers/R6-S8] Clear search', async () => {
  // given the no-match state of /admin?q=zzz&page=2
  listBackend(searchable(people(5)))
  openAt(['/admin?q=zzz&page=2'])
  const clear = await screen.findByRole('button', {
    name: en.adminTeachers.search.clear,
  })

  // when
  fireEvent.click(clear)

  // then the field is empty and focused, the URL has neither, page 1 without a search loads
  expect(searchBox().value).toBe('')
  expect(document.activeElement).toBe(searchBox())
  await screen.findByText('Person 01')
  expect(here()).toBe('/admin|REPLACE')
  expect(lastRequest().has('q')).toBe(false)
  expect(lastRequest().get('page')).toBe('0')
  expect(
    screen.queryByRole('button', { name: en.adminTeachers.search.clear }),
  ).toBeNull()
  expect(statusRegion().textContent).toBe('5 teachers found')
})

test('[web-admin-teachers/R6-S9] A search is announced once', async () => {
  // given a loaded page with an empty status region
  // a response takes a moment, as on a network: the clear and the message are separate renders
  const answer = searchable(people(8, 'Ann'))
  listBackend(
    (params) =>
      new Promise<Response>((resolve) =>
        setTimeout(() => resolve(answer(params)), 20),
      ),
    {
      'POST admin/users/100/reset-link': () =>
        json({ link: 'https://x.test/set#token=1' }, 201),
    },
  )
  openAt(['/admin'])
  await screen.findByText('Ann 01')
  const region = statusRegion()
  const seen: string[] = []
  new MutationObserver(() => seen.push(region.textContent ?? '')).observe(
    region,
    {
      childList: true,
      characterData: true,
      subtree: true,
    },
  )
  expect(region.textContent).toBe('')
  expect(region.contains(pageHeader().getByText('8', { exact: true }))).toBe(
    false,
  )

  // when a row action runs, nothing is announced
  fireEvent.click(
    (await rowOf('Ann 01')).getByRole('button', {
      name: en.adminTeachers.actions.resetLink,
    }),
  )
  await screen.findByDisplayValue('https://x.test/set#token=1')
  expect(region.textContent).toBe('')

  // and a search with 3 results is announced, then one with none
  type('ann 0')
  await waitFor(() => expect(region.textContent).toBe('8 teachers found'))
  type('zzz')
  await waitFor(() =>
    expect(region.textContent).toBe(en.adminTeachers.search.noMatchStatus),
  )
  const noMatch = screen.getByText('No teachers match “zzz”.')
  expect(region.contains(noMatch)).toBe(false)

  // and the same result twice announces twice
  type('yyy')
  await waitFor(() =>
    expect(
      seen.filter((text) => text === en.adminTeachers.search.noMatchStatus),
    ).toHaveLength(2),
  )
  expect(seen).toContain('')
})

test('[web-admin-teachers/R6-S9] A failed search leaves the region empty and the plural forms follow the language', async () => {
  // given a backend that answers a search by the number of teachers its text names
  let failing = true
  const counts: Record<string, number> = {
    one: 1,
    few: 3,
    many: 5,
    twentyone: 21,
  }
  listBackend((params) => {
    const q = params.get('q') ?? ''
    if (q === 'bad' && failing) return problem(500, 'INTERNAL_ERROR')
    const items = people(q in counts ? counts[q] : 21)
    return json({ items, total: items.length })
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when a search fails
  type('bad')
  await screen.findByRole('alert')

  // then the region is empty
  expect(statusRegion().textContent).toBe('')

  // and it stays empty after Try again succeeds
  failing = false
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  await screen.findByText('Person 01')
  expect(statusRegion().textContent).toBe('')

  // and in Russian the plural forms of 1, 3, 5 and 21 are used
  await act(async () => {
    await i18n.changeLanguage('ru')
  })
  try {
    const expected: [string, string][] = [
      ['one', 'Найден 1 учитель'],
      ['few', 'Найдено 3 учителя'],
      ['many', 'Найдено 5 учителей'],
      ['twentyone', 'Найден 21 учитель'],
    ]
    for (const [text, message] of expected) {
      fireEvent.change(
        screen.getByLabelText<HTMLInputElement>(ru.adminTeachers.search.label),
        { target: { value: text } },
      )
      await waitFor(() => expect(statusRegion().textContent).toBe(message))
    }
  } finally {
    await act(async () => {
      await i18n.changeLanguage('en')
    })
  }
})

test('[web-admin-teachers/R6-S10] Old content stays while a new search loads', async () => {
  // given the list is shown and the response to a new search is held
  let release!: (response: Response) => void
  const held = new Promise<Response>((resolve) => {
    release = resolve
  })
  const answer = searchable(people(5))
  listBackend((params) =>
    params.get('q') === 'person 3' ? held : answer(params),
  )
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when
  type('person 3')
  await waitFor(() => expect(listRequests()).toHaveLength(2))

  // then the rows and count stay, busy, with no spinner or loading text
  await waitFor(() => expect(listArea().getAttribute('aria-busy')).toBe('true'))
  expect(teacherRows()).toHaveLength(5)
  expect(pageHeader().getByText('5', { exact: true })).toBeTruthy()
  expect(screen.queryByText(en.ui.loading)).toBeNull()

  // and the response replaces them
  release(json({ items: [people(5)[2]], total: 1 }))
  await waitFor(() => expect(teacherRows()).toHaveLength(1))
  expect(pageHeader().getByText('1', { exact: true })).toBeTruthy()
  expect(document.querySelector('[aria-busy]')).toBeNull()
})

test('[web-admin-teachers/R6-S10] The no-match text stays with its old query while a new search loads', async () => {
  // given the no-match state and a held next search
  let release!: (response: Response) => void
  const held = new Promise<Response>((resolve) => {
    release = resolve
  })
  listBackend((params) =>
    params.get('q') === 'yyy' ? held : json({ items: [], total: 0 }),
  )
  openAt(['/admin?q=zzz'])
  await screen.findByText('No teachers match “zzz”.')

  // when
  type('yyy')
  await waitFor(() => expect(listRequests()).toHaveLength(2))

  // then
  const message = screen.getByText('No teachers match “zzz”.')
  expect(message.closest('[aria-busy]')?.getAttribute('aria-busy')).toBe('true')
  expect(
    screen.getByRole('button', { name: en.adminTeachers.search.clear }),
  ).toBeTruthy()
  release(json({ items: [], total: 0 }))
  expect(await screen.findByText('No teachers match “yyy”.')).toBeTruthy()
})

test('[web-admin-teachers/R6-S11] A failed search removes the stale rows', async () => {
  // given
  let failing = true
  const answer = searchable(people(5))
  listBackend((params) =>
    params.get('q') === 'person 03' && failing
      ? problem(500, 'INTERNAL_ERROR')
      : answer(params),
  )
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when the search fails
  type('person 03')
  const alert = await screen.findByRole('alert')

  // then the rows and count are gone and the field keeps the text
  expect(alert.textContent).toBe(en.errors.INTERNAL_ERROR)
  expect(screen.queryByRole('table')).toBeNull()
  expect(pageHeader().queryByText(/^\d+$/)).toBeNull()
  expect(searchBox().value).toBe('person 03')

  // and Try again loads the search and moves focus to the field
  failing = false
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  await screen.findByText('Person 03')
  expect(lastRequest().get('q')).toBe('person 03')
  expect(document.activeElement).toBe(searchBox())
})

test('[web-admin-teachers/R6-S12] Searching does not move focus to the heading', async () => {
  // given
  listBackend(searchable(people(5)))
  openAt(['/admin'])
  await screen.findByText('Person 01')
  searchBox().focus()

  // when
  type('person 02')
  enter()
  await waitFor(() => expect(listRequests()).toHaveLength(2))
  await waitFor(() => expect(teacherRows()).toHaveLength(1))

  // then
  expect(document.activeElement).toBe(searchBox())
  expect(document.activeElement).not.toBe(
    screen.getByRole('heading', { level: 1 }),
  )
})

test('[web-admin-teachers/R6-S26] Back or the rail link during the typing pause wins', async () => {
  // given the admin types "ann" and the pause has not passed
  listBackend(searchable(people(5)))
  openAt(['/admin?q=person+2', '/admin'], 1)
  await screen.findByText('Person 01')
  type('ann')

  // when the admin goes Back
  await go(-1)
  await pause()

  // then no request with q=ann is sent, the URL is the one navigated to, the field follows
  expect(listRequests().some((params) => params.get('q') === 'ann')).toBe(false)
  expect(here()).toBe('/admin?q=person+2|POP')
  expect(searchBox().value).toBe('person 2')

  // and the rail link cancels it too
  type('bob')
  await go('/admin')
  await pause()
  expect(listRequests().some((params) => params.get('q') === 'bob')).toBe(false)
  expect(here()).toBe('/admin|PUSH')
  expect(searchBox().value).toBe('')
})

test('[web-admin-teachers/R6-S27] The field follows the URL and its own commit leaves it alone', async () => {
  // given a search kept in history
  listBackend(searchable(people(5)))
  openAt(['/admin', '/admin?q=person'], 1)
  await waitFor(() => expect(searchBox().value).toBe('person'))

  // when Back goes to a URL without q, and Forward returns
  await go(-1)
  await waitFor(() => expect(searchBox().value).toBe(''))
  await go(1)

  // then the field follows
  await waitFor(() => expect(searchBox().value).toBe('person'))

  // and the commit of "person " does not trim the text the admin goes on typing
  type('person ')
  await waitFor(() =>
    expect(listRequests().some((p) => p.get('q') === 'person')).toBe(true),
  )
  type('person 3')
  await pause()
  expect(searchBox().value).toBe('person 3')
  expect(lastRequest().get('q')).toBe('person 3')
})

test('[web-admin-teachers/R6-S28] A search equal to the URL does nothing', async () => {
  // given
  listBackend(searchable(people(60, 'Ann')))
  openAt(['/admin?q=ann&page=3'])
  await screen.findByText('Ann 41')
  const requests = listRequests().length

  // when Enter is pressed with "ann", and a character is typed and deleted
  enter()
  type('anna')
  type('ann')
  await pause()

  // then nothing is sent and the URL stays
  expect(listRequests()).toHaveLength(requests)
  expect(here()).toBe('/admin?q=ann&page=3|POP')
})

// ---- The pager (R6-S14 to R6-S25, R6-S29, R6-S30) ----

function pagers() {
  return screen.queryAllByRole('navigation', {
    name: en.adminTeachers.pager.label,
  })
}

function pagerButton(bar: 0 | 1, which: 'previous' | 'next') {
  return within(pagers()[bar]).getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.pager[which],
  })
}

function press(button: HTMLButtonElement, focused = true) {
  if (focused) button.focus()
  fireEvent.click(button)
}

function held() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

test('[web-admin-teachers/R6-S14] The pager shows the page and is hidden for one page', async () => {
  // given 45 teachers
  listBackend(searchable(people(45)))

  // when the admin opens /admin
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // then two pagers read "Page 1 of 3", Previous is disabled and Next is enabled
  expect(pagers()).toHaveLength(2)
  for (const bar of [0, 1] as const) {
    expect(pagers()[bar].textContent).toContain('Page 1 of 3')
    expect(pagerButton(bar, 'previous').disabled).toBe(true)
    expect(pagerButton(bar, 'next').disabled).toBe(false)
  }

  // and a search with 6 results shows no pager
  type('person 4')
  enter()
  await waitFor(() => expect(teacherRows()).toHaveLength(6))
  expect(pagers()).toHaveLength(0)
  expect(screen.queryByText(/Page 1 of/)).toBeNull()
})

test('[web-admin-teachers/R6-S15] Next shows the next page and the URL follows', async () => {
  // given the response for page 2 is held
  const gate = held()
  const answer = searchable(people(45))
  listBackend((params) =>
    params.get('page') === '1'
      ? gate.promise.then(() => answer(params))
      : answer(params),
  )
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when Next is pressed in the top pager
  press(pagerButton(0, 'next'))

  // then the request, the URL and the text follow at once, and the old rows stay busy
  await waitFor(() => expect(lastRequest().get('page')).toBe('1'))
  expect(lastRequest().get('size')).toBe('20')
  expect(here()).toBe('/admin?page=2|PUSH')
  expect(pagers()[0].textContent).toContain('Page 2 of 3')
  expect(listArea().getAttribute('aria-busy')).toBe('true')
  expect(screen.getByText('Person 01')).toBeTruthy()
  await act(async () => gate.release())
  expect(await screen.findByText('Person 21')).toBeTruthy()
  expect(screen.queryByText('Person 01')).toBeNull()

  // and Back shows page 1 with the URL without page
  await go(-1)
  expect(await screen.findByText('Person 01')).toBeTruthy()
  expect(here()).toBe('/admin|POP')
})

test('[web-admin-teachers/R6-S16] The buttons are disabled at the ends and keep focus', async () => {
  // given page 2 of 3
  listBackend(searchable(people(45)))
  openAt(['/admin?page=2'])
  await screen.findByText('Person 21')

  // when Next is pressed with the keyboard
  press(pagerButton(0, 'next'))

  // then at once Next is disabled with the new text and focus is on Previous
  expect(pagerButton(0, 'next').disabled).toBe(true)
  expect(pagers()[0].textContent).toContain('Page 3 of 3')
  expect(document.activeElement).toBe(pagerButton(0, 'previous'))
  await screen.findByText('Person 41')

  // and Previous from page 3 to 2 keeps focus on it, from page 2 to 1 focus goes to Next
  press(pagerButton(0, 'previous'))
  expect(document.activeElement).toBe(pagerButton(0, 'previous'))
  await screen.findByText('Person 21')
  press(pagerButton(0, 'previous'))
  expect(pagerButton(0, 'previous').disabled).toBe(true)
  expect(document.activeElement).toBe(pagerButton(0, 'next'))
  await screen.findByText('Person 01')

  // and a press that left no focus on the button moves nothing
  ;(document.activeElement as HTMLElement).blur()
  press(pagerButton(0, 'next'), false)
  press(pagerButton(0, 'next'), false)
  await screen.findByText('Person 41')
  expect(pagerButton(0, 'next').disabled).toBe(true)
  expect(document.activeElement).toBe(document.body)
})

test('[web-admin-teachers/R6-S17] A bottom pager press scrolls to the list top', async () => {
  // given
  const scroll = vi.fn()
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: scroll,
  })
  try {
    listBackend(searchable(people(45)))
    openAt(['/admin'])
    await screen.findByText('Person 01')

    // when Next is pressed in the bottom pager with the keyboard
    press(pagerButton(1, 'next'))

    // then the list top is scrolled into view with no animation, and focus stays
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
    expect(scroll.mock.contexts[0]).toBe(listArea())
    expect(document.activeElement).toBe(pagerButton(1, 'next'))

    // and a top press scrolls nothing
    press(pagerButton(0, 'next'))
    expect(scroll).toHaveBeenCalledTimes(1)
  } finally {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  }
})

test('[web-admin-teachers/R6-S18] A page change does not move focus to the heading', async () => {
  // given
  listBackend(searchable(people(45)))
  openAt(['/admin'])
  await screen.findByText('Person 01')
  const heading = screen.getByRole('heading', { level: 1 })

  // when Next is pressed, and then Back
  press(pagerButton(0, 'next'))
  await screen.findByText('Person 21')
  expect(document.activeElement).not.toBe(heading)
  await go(-1)
  await screen.findByText('Person 01')

  // then the heading never took focus
  expect(document.activeElement).not.toBe(heading)

  // and another page path focuses its heading
  await go('/profile')
  const profile = await screen.findByRole('heading', { level: 1 })
  await waitFor(() => expect(document.activeElement).toBe(profile))
  expect(profile).not.toBe(heading)
})

test('[web-admin-teachers/R6-S19] A page change is announced', async () => {
  // given page 1 of 5 and an empty status region
  listBackend(searchable(people(100)), {
    'POST admin/users/120/reset-link': () =>
      json({ link: 'https://x.test/set#token=1' }, 201),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')
  expect(statusRegion().textContent).toBe('')

  // when Next is pressed and the response arrives
  press(pagerButton(0, 'next'))
  await screen.findByText('Person 21')

  // then the region reads "Page 2 of 5"
  await waitFor(() => expect(statusRegion().textContent).toBe('Page 2 of 5'))

  // and a row action afterwards leaves it unchanged
  fireEvent.click(
    (await rowOf('Person 21')).getByRole('button', {
      name: en.adminTeachers.actions.resetLink,
    }),
  )
  await waitFor(() =>
    expect(actionCalls('POST admin/users/120/reset-link')).toHaveLength(1),
  )
  await pause(100)
  expect(statusRegion().textContent).toBe('Page 2 of 5')

  // and in Russian it reads «Страница 3 из 5»
  await act(async () => {
    await i18n.changeLanguage('ru')
  })
  try {
    press(
      within(
        screen.getAllByRole('navigation', {
          name: ru.adminTeachers.pager.label,
        })[0],
      ).getByRole('button', { name: ru.adminTeachers.pager.next }),
    )
    await waitFor(() =>
      expect(statusRegion().textContent).toBe('Страница 3 из 5'),
    )
  } finally {
    await act(async () => {
      await i18n.changeLanguage('en')
    })
  }
})

test('[web-admin-teachers/R6-S19] Back and Forward between pages are announced once', async () => {
  // given page 2 reached with Next
  listBackend(searchable(people(100)))
  openAt(['/admin'])
  await screen.findByText('Person 01')
  expect(statusRegion().textContent).toBe('')
  press(pagerButton(0, 'next'))
  await screen.findByText('Person 21')
  await waitFor(() => expect(statusRegion().textContent).toBe('Page 2 of 5'))
  const region = statusRegion()
  const seen: string[] = []
  new MutationObserver(() => seen.push(region.textContent ?? '')).observe(
    region,
    { childList: true, characterData: true, subtree: true },
  )

  // when Back goes to page 1
  await go(-1)
  await screen.findByText('Person 01')

  // then the region reads "Page 1 of 5" once, after being cleared
  await waitFor(() => expect(region.textContent).toBe('Page 1 of 5'))
  expect(seen.filter((text) => text === 'Page 1 of 5')).toHaveLength(1)
  expect(seen).toContain('')

  // and Forward reads "Page 2 of 5"
  await go(1)
  await screen.findByText('Person 21')
  await waitFor(() => expect(region.textContent).toBe('Page 2 of 5'))
})

test('[web-admin-teachers/R6-S20] A new search goes back to page 1', async () => {
  // given
  listBackend(searchable(people(60)))
  openAt(['/admin?page=3'])
  await screen.findByText('Person 41')

  // when the admin types a search text
  type('person 1')
  await waitFor(() => expect(here()).toBe('/admin?q=person+1|REPLACE'))

  // then the request carries page=0
  await waitFor(() => expect(lastRequest().get('q')).toBe('person 1'))
  expect(lastRequest().get('page')).toBe('0')
})

test.each([
  '?page=abc',
  '?page=0',
  '?page=-1',
  '?page=1.5',
  '?page=%2B2',
  '?page=02',
  '?page=%202',
  '?page=1e2',
  '?page=1234567',
])(
  '[web-admin-teachers/R6-S21] An invalid page reads as page 1 (%s)',
  async (query) => {
    // given
    listBackend(searchable(people(45)))

    // when
    openAt([`/admin${query}`])
    await screen.findByText('Person 01')

    // then page 1 is requested, the URL is rewritten by replace and no error shows
    expect(listRequests()[0].get('page')).toBe('0')
    await waitFor(() => expect(here()).toBe('/admin|REPLACE'))
    expect(screen.queryByRole('alert')).toBeNull()
  },
)

test.each([
  ['2', '1'],
  ['999999', '999998'],
])(
  '[web-admin-teachers/R6-S21] A valid page %s is sent as page=%s',
  async (page, sent) => {
    // given
    listBackend(searchable(people(45)))

    // when
    openAt([`/admin?page=${page}`])
    await waitFor(() => expect(listRequests().length).toBeGreaterThan(0))

    // then
    expect(listRequests()[0].get('page')).toBe(sent)
    expect(screen.queryByRole('alert')).toBeNull()
  },
)

test('[web-admin-teachers/R6-S22] A page past the end goes to the last page', async () => {
  // given page 8 answers with no rows and a total of 45, held
  const gate = held()
  const answer = searchable(people(45))
  listBackend((params) =>
    params.get('page') === '8'
      ? gate.promise.then(() => answer(params))
      : answer(params),
  )

  // when the admin opens /admin?page=9, watching the page for an empty state at any moment
  let emptyShown = false
  const watcher = new MutationObserver(() => {
    if (/No teachers/.test(document.body.textContent ?? '')) emptyShown = true
  })
  watcher.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
  })
  openAt(['/admin?page=9'])
  await waitFor(() => expect(listRequests()).toHaveLength(1))

  // then "Loading…" shows, and the empty states never do
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  await act(async () => gate.release())
  await screen.findByText('Person 41')
  expect(screen.queryByText(en.adminTeachers.empty)).toBeNull()
  expect(screen.queryByText(/No teachers match/)).toBeNull()
  watcher.disconnect()
  expect(emptyShown).toBe(false)

  // and the URL is replaced with ?page=3, page=2 was requested and the last page shows
  expect(here()).toBe('/admin?page=3|REPLACE')
  expect(listRequests().map((params) => params.get('page'))).toEqual(['8', '2'])
  expect(pagers()[0].textContent).toContain('Page 3 of 3')
  expect(statusRegion().textContent).toBe('')
})

test('[web-admin-teachers/R6-S23] A failed page load removes the stale rows', async () => {
  // given page 2 fails
  let failing = true
  const answer = searchable(people(45))
  listBackend((params) =>
    failing && params.get('page') === '1'
      ? problem(500, 'INTERNAL_ERROR')
      : answer(params),
  )
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when Next is pressed with the keyboard
  press(pagerButton(0, 'next'))

  // then rows and count are gone, the alert and Try again show, and focus is on Try again
  await screen.findByRole('alert')
  expect(screen.queryByText('Person 01')).toBeNull()
  expect(screen.queryByText('45')).toBeNull()
  expect(pagers()).toHaveLength(0)
  expect(searchBox().value).toBe('')
  const retry = screen.getByRole('button', { name: en.ui.tryAgain })
  expect(document.activeElement).toBe(retry)

  // and Try again loads page 2 and focus goes to the search field
  failing = false
  fireEvent.click(retry)
  await screen.findByText('Person 21')
  expect(document.activeElement).toBe(searchBox())
})

test('[web-admin-teachers/R6-S23] Focus stays on Try again when the retry fails too', async () => {
  // given page 2 fails and keeps failing
  const answer = searchable(people(45))
  listBackend((params) =>
    params.get('page') === '1'
      ? problem(500, 'INTERNAL_ERROR')
      : answer(params),
  )
  openAt(['/admin'])
  await screen.findByText('Person 01')
  press(pagerButton(0, 'next'))
  await screen.findByRole('alert')
  const first = screen.getByRole<HTMLButtonElement>('button', {
    name: en.ui.tryAgain,
  })
  expect(document.activeElement).toBe(first)

  // when Try again is pressed with the keyboard and fails again
  const before = listRequests().length
  press(first)
  await waitFor(() => expect(listRequests().length).toBe(before + 1))
  await waitFor(() =>
    expect(screen.getByRole('button', { name: en.ui.tryAgain })).not.toBe(
      first,
    ),
  )

  // then focus is on the new Try again, not on the body
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: en.ui.tryAgain }),
  )
})

test('[web-admin-teachers/R6-S25] Back and Forward keep focus in the pager', async () => {
  // given Next pressed twice with the keyboard, so focus is on Previous of page 3
  listBackend(searchable(people(45)))
  openAt(['/admin'])
  await screen.findByText('Person 01')
  press(pagerButton(0, 'next'))
  await screen.findByText('Person 21')
  press(pagerButton(0, 'next'))
  await screen.findByText('Person 41')
  expect(document.activeElement).toBe(pagerButton(0, 'previous'))

  // when Back goes to page 2
  await go(-1)
  await screen.findByText('Person 21')

  // then focus is still on the enabled Previous, and the region says "Page 2 of 3"
  expect(pagerButton(0, 'previous').disabled).toBe(false)
  expect(document.activeElement).toBe(pagerButton(0, 'previous'))
  await waitFor(() => expect(statusRegion().textContent).toBe('Page 2 of 3'))

  // and Back to page 1 disables it and focus is on Next of the same pager
  await go(-1)
  await screen.findByText('Person 01')
  expect(pagerButton(0, 'previous').disabled).toBe(true)
  expect(document.activeElement).toBe(pagerButton(0, 'next'))
  await waitFor(() => expect(statusRegion().textContent).toBe('Page 1 of 3'))
})

test('[web-admin-teachers/R6-S25] Back between searches is announced', async () => {
  // given a search view, then the list without a search (30 teachers, a search for "person 2")
  listBackend(searchable(people(30)))
  openAt(['/admin'])
  await screen.findByText('Person 01')
  expect(statusRegion().textContent).toBe('')
  await go('/admin?q=person+2')
  await screen.findByText('Person 20')

  // when Back goes to the list without a search
  await go(-1)
  await screen.findByText('Person 01')

  // then "30 teachers found" is announced
  await waitFor(() =>
    expect(statusRegion().textContent).toBe('30 teachers found'),
  )

  // and Forward is announced for the search view
  await go(1)
  await screen.findByText('Person 20')
  await waitFor(() =>
    expect(statusRegion().textContent).toMatch(/teachers? found$/),
  )
  expect(statusRegion().textContent).not.toBe('30 teachers found')
})

test('[web-admin-teachers/R6-S26] A pager press during the typing pause wins', async () => {
  // given the admin types "ann" and the pause has not passed
  listBackend(searchable(people(45)))
  openAt(['/admin'])
  await screen.findByText('Person 01')
  type('ann')

  // when Next is pressed
  fireEvent.click(pagerButton(0, 'next'))
  await screen.findByText('Person 21')
  await pause()

  // then the search is cancelled, the URL is ?page=2 and the field is back to the URL's q
  expect(here()).toBe('/admin?page=2|PUSH')
  expect(searchBox().value).toBe('')
  expect(listRequests().some((params) => params.get('q') === 'ann')).toBe(false)
})

test.each([
  ['/admin?page=3&q=zzz', 'zzz'],
  ['/admin?page=3', ''],
])(
  '[web-admin-teachers/R6-S29] A page past the end with no total shows the empty state (%s)',
  async (url, query) => {
    // given the backend answers no rows and a total of 0
    listBackend(() => json({ items: [], total: 0 }))

    // when
    openAt([url])

    // then the URL is replaced without page, page 1 is requested and the empty state shows
    if (query) {
      expect(
        await screen.findByText(`No teachers match “${query}”.`),
      ).toBeTruthy()
      expect(
        screen.getByRole('button', { name: en.adminTeachers.search.clear }),
      ).toBeTruthy()
      expect(here()).toBe('/admin?q=zzz|REPLACE')
    } else {
      expect(await screen.findByText(en.adminTeachers.empty)).toBeTruthy()
      expect(here()).toBe('/admin|REPLACE')
    }
    expect(listRequests().map((params) => params.get('page'))).toEqual([
      '2',
      '0',
    ])
  },
)

test.each([true, false])(
  '[web-admin-teachers/R6-S30] The pager disappears with a named focus (keyboard press: %s)',
  async (keyboard) => {
    // given page 1 of 2, and the answer for page 2 empty with a total of 20, held
    const gate = held()
    const again = held()
    let firstPage = true
    listBackend((params) => {
      if (params.get('page') === '1') {
        return gate.promise.then(() => json({ items: [], total: 20 }))
      }
      if (firstPage) {
        firstPage = false
        return json({ items: people(20), total: 40 })
      }
      return again.promise.then(() => json({ items: people(20), total: 20 }))
    })
    openAt(['/admin'])
    await screen.findByText('Person 01')

    // when Next is pressed and the response arrives
    press(pagerButton(0, 'next'), keyboard)
    await act(async () => gate.release())

    // then "Loading…" replaces the list, both pagers go, and focus is on the field only
    // when the press had focus
    await screen.findByText(en.ui.loading)
    expect(pagers()).toHaveLength(0)
    expect(document.activeElement).toBe(keyboard ? searchBox() : document.body)

    // and after the replace to page 1 focus does not move again
    await act(async () => again.release())
    await screen.findByText('Person 01')
    expect(here()).toBe('/admin|REPLACE')
    expect(document.activeElement).toBe(keyboard ? searchBox() : document.body)
  },
)

// ---- The new teacher is pinned (R2-S1, R2-S8, R2-S15 to R2-S22, R3-S5, R3-S8 to R3-S10) ----

const ZOE_ID = '900'
const ZOE = () =>
  teacher({ id: ZOE_ID, name: 'Zoe Young', email: 'zoe@example.com' })
const ZOE_LINK = 'https://x.test/s#t=zoe'

function isLookup(params: URLSearchParams) {
  return params.get('size') === '100'
}

function lookupRequests() {
  return listRequests().filter(isLookup)
}

function viewRequests() {
  return listRequests().filter((params) => !isLookup(params))
}

// A backend of `all` teachers (paged and searched like the real one) where the lookup (size
// 100) is answered by `lookup` and the view's list by `list`, by default both from `all`.
function pinBackend(
  all: () => ReturnType<typeof teacher>[],
  options: { lookup?: ListHandler; list?: ListHandler } = {},
) {
  listBackend(
    (params) => {
      if (isLookup(params) && options.lookup) {
        return options.lookup(params)
      }
      if (!isLookup(params) && options.list) {
        return options.list(params)
      }
      return searchable(all())(params)
    },
    {
      'POST admin/teachers': () =>
        json({ id: ZOE_ID, setPasswordLink: ZOE_LINK }, 201),
    },
  )
}

// Adds an answer for one more request to the current backend.
function alsoAnswer(match: (url: string) => boolean, response: () => Response) {
  const original = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation((url: string, init?: RequestInit) =>
    match(url) ? Promise.resolve(response()) : original(url, init),
  )
}

async function createZoe(email = 'zoe@example.com') {
  await fillForm('Zoe Young', email)
  fireEvent.click(submitButton())
}

async function zoeFirst() {
  await waitFor(() =>
    expect(teacherRows()[0].textContent).toContain('Zoe Young'),
  )
}

test('[web-admin-teachers/R2-S1] Admin creates a teacher', async () => {
  // given a list the new teacher joins at the end of the page
  const all = people(5)
  pinBackend(() => [...all, ZOE()])
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when the admin creates her
  await createZoe()

  // then the dialog closes and she is the first row, after the lookup by her email
  await screen.findByDisplayValue(ZOE_LINK)
  await zoeFirst()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(lookupRequests()).toHaveLength(1)
  const lookup = lookupRequests()[0]
  expect(lookup.get('q')).toBe('zoe@example.com')
  expect(lookup.get('page')).toBe('0')
  expect(lookup.get('size')).toBe('100')
  expect(teacherRows()).toHaveLength(6)

  // and her link is in the adjacent full-span row
  const row = teacherRowFor('Zoe Young')
  expect(
    followAfter(row).getByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Zoe Young'),
    ),
  ).toBeTruthy()
})

test('[web-admin-teachers/R2-S8] The new teacher stays first for a reload of the view', async () => {
  // given the new teacher sorts last
  pinBackend(() => [...people(3), ZOE()])
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await screen.findByDisplayValue(ZOE_LINK)
  await zoeFirst()

  // when another reload of the same view runs (a row action)
  alsoAnswer(
    (url) => url.endsWith('/admin/users/100/reset-link'),
    () => json({ link: 'https://x.test/set#token=1' }, 201),
  )
  const before = viewRequests().length
  fireEvent.click(
    (await rowOf('Person 01')).getByRole('button', {
      name: en.adminTeachers.actions.resetLink,
    }),
  )
  await waitFor(() => expect(viewRequests().length).toBeGreaterThan(before))
  await pause(50)

  // then she is still first with the label, once
  const rows = teacherRows()
  expect(rows).toHaveLength(4)
  expect(rows[0].textContent).toContain('Zoe Young')
  expect(within(rows[0]).getByText(en.adminTeachers.justAdded)).toBeTruthy()
  expect(screen.getAllByText(en.adminTeachers.justAdded)).toHaveLength(1)
})

test('[web-admin-teachers/R2-S15] Adding a teacher keeps the search and the page', async () => {
  // given /admin?q=an&page=2 whose results do not hold Zoe, while the lookup returns her
  pinBackend(() => people(45, 'Anna'), {
    lookup: () => json({ items: [ZOE()], total: 1 }),
  })
  openAt(['/admin?q=an&page=2'])
  await screen.findByText('Anna 21')

  // when she is created
  await createZoe()

  // then the URL, the field and the pager are as before
  await zoeFirst()
  expect(here()).toBe('/admin?q=an&page=2|POP')
  expect(searchBox().value).toBe('an')
  expect(pagers()[0].textContent).toContain('Page 2 of 3')

  // and she is first with the badge, then the rows of the response, with the response's count
  const rows = teacherRows()
  expect(within(rows[0]).getByText(en.adminTeachers.justAdded)).toBeTruthy()
  expect(rows[1].textContent).toContain('Anna 21')
  expect(rows).toHaveLength(21)
  expect(pageHeader().getByText('45')).toBeTruthy()
  expect(lookupRequests()[0].get('q')).toBe('zoe@example.com')
})

test.each(['search', 'page'] as const)(
  '[web-admin-teachers/R2-S16] The pin ends on the next search or page change (%s)',
  async (change) => {
    // given Zoe pinned with her link after her row
    pinBackend(() => people(45), {
      lookup: () => json({ items: [ZOE()], total: 1 }),
    })
    openAt(['/admin'])
    await screen.findByText('Person 01')
    await createZoe()
    await zoeFirst()

    // when the search or the page changes
    if (change === 'search') {
      type('person 3')
      await pause()
      await screen.findByText('Person 30')
    } else {
      fireEvent.click(pagerButton(0, 'next'))
      await screen.findByText('Person 21')
    }

    // then the rows are the response's only and no row has the badge
    await waitFor(() =>
      expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull(),
    )
    expect(teacherRows().some((row) => row.textContent?.includes('Zoe'))).toBe(
      false,
    )
  },
)

test('[web-admin-teachers/R2-S17] A row action on the pinned row shows its new data', async () => {
  // given Zoe pinned, not in the response of the view, her Deactivate available
  let zoe = ZOE()
  pinBackend(() => people(45), {
    lookup: () => json({ items: [zoe], total: 1 }),
  })
  alsoAnswer(
    (url) => url.endsWith(`/admin/teachers/${ZOE_ID}/deactivate`),
    () => {
      zoe = { ...zoe, active: false }
      return new Response(null, { status: 204 })
    },
  )
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await zoeFirst()

  // when she is deactivated and the list reloads with the lookup repeated
  const before = lookupRequests().length
  fireEvent.click(deactivateButton(within(teacherRows()[0])))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.adminTeachers.deactivate.confirm,
    }),
  )

  // then her pinned row shows Deactivated with Reactivate, still first and once, with focus
  const reactivate = await within(teacherRows()[0]).findByRole('button', {
    name: en.adminTeachers.actions.reactivate,
  })
  await waitFor(() => expect(document.activeElement).toBe(reactivate))
  expect(lookupRequests().length).toBe(before + 1)
  expect(screen.getAllByText('Zoe Young')).toHaveLength(1)
  expect(
    within(teacherRows()[0]).getByText(en.adminTeachers.justAdded),
  ).toBeTruthy()
})

test.each([
  ['a server error', () => problem(500, 'INTERNAL_ERROR')],
  ['no matching id', () => json({ items: [teacher({ id: '5' })], total: 1 })],
] as const)(
  '[web-admin-teachers/R2-S18] A lookup that fails or finds nothing leaves no pin and no error (%s)',
  async (_name, lookup) => {
    // given the lookup fails or answers without the created id, and the reload succeeds
    pinBackend(() => people(3), { lookup })
    openAt(['/admin'])
    await screen.findByText('Person 01')

    // when she is created
    await createZoe()

    // then no badge, no alert, no Try again, the link above the list
    const linkField = await screen.findByDisplayValue(ZOE_LINK)
    await waitFor(() => expect(lookupRequests()).toHaveLength(1))
    await pause(50)
    expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button', { name: en.ui.tryAgain })).toBeNull()
    expect(linkField.closest('table')).toBeNull()
    expect(teacherRows()).toHaveLength(3)
  },
)

test('[web-admin-teachers/R2-S18] A lookup that answers 401 ends the session', async () => {
  // given the lookup answers 401
  pinBackend(() => people(3), {
    lookup: () => problem(401, 'UNAUTHENTICATED'),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when she is created
  await createZoe()

  // then the login page shows the session-ended message
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
})

test('[web-admin-teachers/R2-S19] A colliding email pins the created teacher only', async () => {
  // given Joann Lee exists and the lookup for ann+1@x.com returns both
  const joann = teacher({ id: '1', name: 'Joann Lee', email: 'joann+1@x.com' })
  const ann = teacher({ id: ZOE_ID, name: 'Ann Fox', email: 'ann+1@x.com' })
  pinBackend(() => [joann], {
    lookup: () => json({ items: [joann, ann], total: 2 }),
  })
  openAt(['/admin'])
  await screen.findByText('Joann Lee')

  // when Ann is created
  await fillForm('Ann Fox', 'ann+1@x.com')
  fireEvent.click(submitButton())

  // then Ann is first with the badge and her link, and Joann has none
  await waitFor(() => expect(teacherRows()[0].textContent).toContain('Ann Fox'))
  expect(lookupRequests()[0].get('q')).toBe('ann+1@x.com')
  expect(
    fetchMock.mock.calls.some((call: unknown[]) =>
      String(call[0]).includes('q=ann%2B1%40x.com'),
    ),
  ).toBe(true)
  const rows = teacherRows()
  expect(within(rows[0]).getByText(en.adminTeachers.justAdded)).toBeTruthy()
  expect(rows[1].textContent).toContain('Joann Lee')
  expect(within(rows[1]).queryByText(en.adminTeachers.justAdded)).toBeNull()
  expect(
    followAfter(rows[0]).getByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Ann Fox'),
    ),
  ).toBeTruthy()
})

test('[web-admin-teachers/R2-S20] A very long email is not looked up', async () => {
  // given
  pinBackend(() => people(3))
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when a teacher whose email is 252 characters long is created
  await createZoe(`${'a'.repeat(240)}@example.com`)

  // then no lookup is sent, no error shows and the link is above the list
  const linkField = await screen.findByDisplayValue(ZOE_LINK)
  await pause(50)
  expect(lookupRequests()).toHaveLength(0)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(linkField.closest('table')).toBeNull()
})

test('[web-admin-teachers/R2-S21] A search before the lookup answers drops the pin', async () => {
  // given the create succeeded and the lookup response is held
  const gate = held()
  pinBackend(() => people(45), {
    lookup: () => gate.promise.then(() => json({ items: [ZOE()], total: 1 })),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await waitFor(() => expect(lookupRequests()).toHaveLength(1))

  // when the admin searches, and then the lookup answers with her
  type('person 3')
  await pause()
  await screen.findByText('Person 30')
  await act(async () => gate.release())
  await pause(50)

  // then she is not pinned and the view shows the new search's rows only
  expect(teacherRows().some((row) => row.textContent?.includes('Zoe'))).toBe(
    false,
  )
  expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull()
  expect(screen.getByDisplayValue(ZOE_LINK).closest('table')).toBeNull()
})

test('[web-admin-teachers/R2-S22] A repeated lookup that fails ends the pin', async () => {
  // given Zoe pinned, her Deactivate pressed
  let lookups = 0
  pinBackend(() => people(45), {
    lookup: () =>
      lookups++ === 0
        ? json({ items: [ZOE()], total: 1 })
        : problem(500, 'INTERNAL_ERROR'),
  })
  alsoAnswer(
    (url) => url.endsWith(`/admin/teachers/${ZOE_ID}/deactivate`),
    () => new Response(null, { status: 204 }),
  )
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await zoeFirst()

  // when she is deactivated, the reload succeeds and the repeated lookup fails
  fireEvent.click(deactivateButton(within(teacherRows()[0])))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.adminTeachers.deactivate.confirm,
    }),
  )

  // then the pinned row and the badge are gone, no alert, and focus is on Add teacher
  await waitFor(() =>
    expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull(),
  )
  expect(teacherRows().some((row) => row.textContent?.includes('Zoe'))).toBe(
    false,
  )
  expect(screen.queryByRole('alert')).toBeNull()
  expect(document.activeElement).toBe(await addButton())
  // R3-S9: her link is above the list
  expect(screen.getByDisplayValue(ZOE_LINK).closest('table')).toBeNull()
})

test('[web-admin-teachers/R3-S5] Link stays when the list fails to reload', async () => {
  // given the create succeeds with a link, the lookup returns the teacher and the reload fails
  let viewLoads = 0
  let lookups = 0
  const all = people(3)
  pinBackend(() => all, {
    list: (params) =>
      viewLoads++ === 0
        ? searchable(all)(params)
        : problem(500, 'INTERNAL_ERROR'),
    lookup: () =>
      lookups++ === 0
        ? json({ items: [ZOE()], total: 1 })
        : problem(500, 'INTERNAL_ERROR'),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when she is created and loading the list again fails
  await createZoe()

  // then her pinned row is first with the rows from before, her link follows her row, and the
  // error with Try again shows
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.errors.INTERNAL_ERROR)
  await zoeFirst()
  expect(teacherRows()).toHaveLength(4)
  const linkField = screen.getByDisplayValue(ZOE_LINK)
  expect(linkField.closest('table')).toBe(
    screen.getByRole('table', { name: en.rail.teachers }),
  )
  expect(screen.getByRole('button', { name: en.ui.tryAgain })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()

  // and Try again reloads the view and repeats the lookup; the reload succeeds, the lookup
  // fails: the pin ends without an error and focus is on the search field
  viewLoads = 0
  const retry = screen.getByRole<HTMLButtonElement>('button', {
    name: en.ui.tryAgain,
  })
  retry.focus()
  fireEvent.click(retry)
  await waitFor(() => expect(lookupRequests()).toHaveLength(2))
  await waitFor(() =>
    expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull(),
  )
  expect(screen.queryByRole('alert')).toBeNull()
  expect(document.activeElement).toBe(searchBox())
  expect(screen.getByDisplayValue(ZOE_LINK).closest('table')).toBeNull()
})

test('[web-admin-teachers/R3-S5] Try again repeats the lookup and the pinned row shows current data', async () => {
  // given the reload after the create fails, and the repeated lookup finds her deactivated
  let viewLoads = 0
  let lookups = 0
  const all = people(3)
  pinBackend(() => all, {
    list: (params) =>
      viewLoads++ === 0
        ? searchable(all)(params)
        : problem(500, 'INTERNAL_ERROR'),
    lookup: () =>
      json(
        {
          items: [lookups++ === 0 ? ZOE() : { ...ZOE(), active: false }],
          total: 1,
        },
        200,
      ),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await screen.findByRole('alert')
  await zoeFirst()

  // when Try again succeeds
  viewLoads = 0
  press(screen.getByRole<HTMLButtonElement>('button', { name: en.ui.tryAgain }))

  // then the pinned row shows the current data
  await within(teacherRows()[0]).findByRole('button', {
    name: en.adminTeachers.actions.reactivate,
  })
  expect(lookupRequests()).toHaveLength(2)
  expect(screen.getAllByText('Zoe Young')).toHaveLength(1)
})

test('[web-admin-teachers/R3-S8] A standalone link keeps its state when its teacher arrives', async () => {
  // given the lookup is held, so the link is above the list, with Copied shown and focus in it
  const gate = held()
  pinBackend(() => people(3), {
    lookup: () => gate.promise.then(() => json({ items: [ZOE()], total: 1 })),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  const linkField = await screen.findByDisplayValue(ZOE_LINK)
  expect(linkField.closest('table')).toBeNull()
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } })
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  fireEvent.click(copy)
  await screen.findByText(en.issuedLink.copied)
  copy.focus()

  // when the held lookup returns her
  await act(async () => gate.release())

  // then the same link is in the full-span row after her pinned row, the Copied feedback
  // stays and focus is on the equivalent control
  await zoeFirst()
  expect(screen.getAllByDisplayValue(ZOE_LINK)).toHaveLength(1)
  expect(screen.getByDisplayValue(ZOE_LINK).closest('table')).not.toBeNull()
  expect(screen.getByText(en.issuedLink.copied)).toBeTruthy()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: en.issuedLink.copy }),
  )
})

test('[web-admin-teachers/R3-S8] Add teacher keeps focus when the held lookup arrives', async () => {
  // given the lookup is held and focus is on Add teacher
  const gate = held()
  pinBackend(() => people(3), {
    lookup: () => gate.promise.then(() => json({ items: [ZOE()], total: 1 })),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await screen.findByDisplayValue(ZOE_LINK)
  const add = await addButton()
  add.focus()

  // when the lookup returns her
  await act(async () => gate.release())

  // then Add teacher retains focus
  await zoeFirst()
  expect(document.activeElement).toBe(add)
})

test('[web-admin-teachers/R3-S9] The link stays when the pin ends', async () => {
  // given Zoe pinned with her link after her row and Copied shown
  pinBackend(() => people(45), {
    lookup: () => json({ items: [ZOE()], total: 1 }),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await zoeFirst()
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } })
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))
  await screen.findByText(en.issuedLink.copied)

  // when the search changes and the response does not hold her
  type('person 3')
  await pause()
  await screen.findByText('Person 30')

  // then the badge is gone and the same link box, with Copied, is above the list
  expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull()
  expect(screen.getByDisplayValue(ZOE_LINK).closest('table')).toBeNull()
  expect(screen.getByText(en.issuedLink.copied)).toBeTruthy()
})

test('[web-admin-teachers/R3-S9] The link is after her row when the response holds her', async () => {
  // given Zoe pinned, and the next page's response holds her too
  pinBackend(() => people(45), {
    lookup: () => json({ items: [ZOE()], total: 1 }),
    list: (params) =>
      params.get('page') === '1'
        ? json({ items: [ZOE(), ...people(19)], total: 46 })
        : searchable(people(45))(params),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')
  await createZoe()
  await zoeFirst()

  // when the page changes
  fireEvent.click(pagerButton(0, 'next'))
  await waitFor(() => expect(here()).toContain('page=2'))
  await waitFor(() =>
    expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull(),
  )

  // then the link box is in the full-span row after her row
  const row = teacherRowFor('Zoe Young')
  expect(
    followAfter(row).getByLabelText(
      en.issuedLink.label.replace('{{name}}', 'Zoe Young'),
    ),
  ).toBeTruthy()
})

test('[web-admin-teachers/R3-S10] Both the lookup and the reload fail', async () => {
  // given the create succeeds, the lookup fails and the reload fails
  let viewLoads = 0
  const all = people(3)
  pinBackend(() => all, {
    list: (params) =>
      viewLoads++ === 0
        ? searchable(all)(params)
        : problem(500, 'INTERNAL_ERROR'),
    lookup: () => problem(500, 'INTERNAL_ERROR'),
  })
  openAt(['/admin'])
  await screen.findByText('Person 01')

  // when she is created
  await createZoe()

  // then the link is above the list with the error and Try again, and no badge
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.errors.INTERNAL_ERROR)
  expect(screen.getByDisplayValue(ZOE_LINK).closest('table')).toBeNull()
  expect(screen.queryByText(en.adminTeachers.justAdded)).toBeNull()

  // and Try again reloads the view only, with no lookup
  viewLoads = 0
  all.push(people(4)[3])
  const lookups = lookupRequests().length
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  // the fourth person shows only when the reload itself succeeded
  await screen.findByText('Person 04')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(lookupRequests()).toHaveLength(lookups)
  expect(screen.getByDisplayValue(ZOE_LINK).closest('table')).toBeNull()
})
