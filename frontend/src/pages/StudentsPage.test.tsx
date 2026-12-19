import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { App } from '../App'
import i18next from 'i18next'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import buttonStyles from '../ui/Button.module.css'
import badgeStyles from '../ui/StatusBadge.module.css'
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
  window.history.pushState({}, '', '/')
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

const teacherUser = {
  id: '1',
  name: 'Tina Teacher',
  email: 'tina@example.com',
  role: 'TEACHER',
  timeZone: 'UTC',
}

function student(over: Record<string, unknown> = {}) {
  return {
    id: '10',
    name: 'Anna Smith',
    email: 'anna@example.com',
    timeZone: 'Europe/Berlin',
    active: true,
    nativeLanguage: 'en',
    ...over,
  }
}

type Handler = () => Response | Promise<Response>

const LIST = 'GET teacher/students'
const RESET = 'POST teacher/students/10/reset-link'

// Answers by "METHOD path"; /api/me is the teacher.
function backend(routes: Record<string, Handler>, user: unknown = teacherUser) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/', '').split('?')[0]}`
    if (key === 'GET me') {
      return Promise.resolve(
        user ? json(user) : problem(401, 'UNAUTHENTICATED'),
      )
    }
    const handler = routes[key]
    return Promise.resolve(handler ? handler() : problem(404, 'NOT_FOUND'))
  })
}

function calls(key: string) {
  return fetchMock.mock.calls.filter(
    (call: unknown[]) =>
      `${(call[1] as RequestInit | undefined)?.method ?? 'GET'} ${String(call[0]).replace('/api/', '').split('?')[0]}` ===
      key,
  )
}

function open(path = '/teacher/students') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

function pageHeader() {
  const main = screen.getByRole('main')
  return within(main.firstElementChild as HTMLElement)
}

function studentRow(name: string) {
  const row = screen.getByText(name, { exact: true }).closest('tr')
  expect(row).toBeInstanceOf(HTMLTableRowElement)
  return row as HTMLTableRowElement
}

async function rowOf(name: string) {
  await screen.findByText(name, { exact: true })
  return within(studentRow(name))
}

function resetButton(row: ReturnType<typeof within>, name = 'Anna Smith') {
  return row.getByRole('button', {
    name: en.students.resetLink.aria.replace('{{name}}', name),
  }) as HTMLButtonElement
}

function followAfter(row: HTMLTableRowElement) {
  const follow = row.nextElementSibling
  expect(follow).toBeInstanceOf(HTMLTableRowElement)
  const cell = within(follow as HTMLElement).getByRole('cell')
  expect(cell.getAttribute('colspan')).toBe('4')
  return within(follow as HTMLElement)
}

const linkLabel = (name: string) =>
  en.issuedLink.label.replace('{{name}}', name)

test('[web-teacher-students/R1-S1] Each student is shown', async () => {
  // given
  backend({
    [LIST]: () =>
      jsonPage([
        student({ id: '1' }),
        student({
          id: '2',
          name: 'Boris Ivanov',
          email: 'boris@example.com',
          timeZone: 'Europe/Moscow',
          nativeLanguage: 'ru',
        }),
      ]),
  })

  // when
  open()

  // then
  const table = await screen.findByRole('table', { name: en.students.table })
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
    'Students',
  )
  expect(pageHeader().getByText('2', { exact: true })).toBeTruthy()
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent),
  ).toEqual([
    en.students.columns.name,
    en.students.columns.nativeLanguage,
    en.students.columns.timeZone,
    en.students.columns.actions,
  ])
  const rows = Array.from(
    table.querySelectorAll<HTMLTableRowElement>('tbody > tr'),
  )
  expect(rows).toHaveLength(2)
  const first = within(rows[0])
  for (const text of [
    'Anna Smith',
    'anna@example.com',
    'English',
    'Europe/Berlin',
  ]) {
    expect(first.getByText(text)).toBeTruthy()
  }
  const second = within(rows[1])
  for (const text of [
    'Boris Ivanov',
    'boris@example.com',
    'Russian',
    'Europe/Moscow',
  ]) {
    expect(second.getByText(text)).toBeTruthy()
  }
  const rail = screen.getByRole('navigation', { name: en.rail.label })
  const current = within(rail).getByRole('link', { name: en.rail.students })
  expect(current.getAttribute('aria-current')).toBe('page')
  expect(
    within(rail)
      .getByRole('link', { name: en.rail.courses })
      .getAttribute('aria-current'),
  ).toBeNull()
  expect(current.querySelector('path')?.getAttribute('d')).toBe(
    'M3 15.5c.4-2.3 2.2-3.8 4.5-3.8s4.1 1.5 4.5 3.8',
  )
  expect(
    within(rail)
      .getByRole('link', { name: en.rail.courses })
      .querySelector('path')
      ?.getAttribute('d'),
  ).not.toBe(current.querySelector('path')?.getAttribute('d'))
})

test('[web-teacher-students/R1-S2] No students yet', async () => {
  // given
  backend({ [LIST]: () => jsonPage([]) })

  // when
  open()

  // then
  expect(await screen.findByText(en.students.empty)).toBeTruthy()
  const add = screen.getByRole('button', { name: en.students.add })
  expect(add.classList.contains(buttonStyles.primary)).toBe(true)
  expect(pageHeader().getByText('0', { exact: true })).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
})

test.each([true, false])(
  '[web-teacher-students/R1-S3] The list is loading before an empty response (%s)',
  async (empty) => {
    // given a held list response
    let resolveList!: (response: Response) => void
    backend({
      [LIST]: () =>
        new Promise<Response>((resolve) => {
          resolveList = resolve
        }),
    })

    // when
    open()

    // then
    expect(await screen.findByText(en.ui.loading)).toBeTruthy()
    await waitFor(() => expect(resolveList).toBeDefined())
    expect(screen.queryByText(en.students.empty)).toBeNull()
    expect(pageHeader().queryByText(/^\d+$/)).toBeNull()
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: en.students.add })
        .disabled,
    ).toBe(false)
    resolveList(jsonPage(empty ? [] : [student()]))
    if (empty) {
      expect(await screen.findByText(en.students.empty)).toBeTruthy()
    } else {
      expect(await screen.findByText('Anna Smith')).toBeTruthy()
      expect(screen.queryByText(en.students.empty)).toBeNull()
    }
  },
)

test('[web-teacher-students/R1-S4] The list fails to load', async () => {
  // given
  let attempt = 0
  backend({
    [LIST]: () =>
      attempt++ === 0 ? problem(500, 'INTERNAL_ERROR') : jsonPage([student()]),
  })

  // when
  open()

  // then
  const alert = await screen.findByRole('alert')
  const retry = screen.getByRole('button', { name: en.ui.tryAgain })
  expect(alert.textContent).toBe(en.students.loadFailed)
  expect(alert.contains(retry)).toBe(false)
  expect(retry.classList.contains(buttonStyles.secondary)).toBe(true)
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: en.students.add })
      .disabled,
  ).toBe(false)
  expect(pageHeader().queryByText(/^\d+$/)).toBeNull()
  fireEvent.click(retry)
  expect(await screen.findByText('Anna Smith')).toBeTruthy()
  expect(screen.queryByText(en.students.loadFailed)).toBeNull()
})

test('[web-teacher-students/R1-S5] A failed refresh keeps the last list and count', async () => {
  // given
  let issued = false
  backend({
    [LIST]: () =>
      issued ? problem(500, 'INTERNAL_ERROR') : jsonPage([student()]),
    [RESET]: () => {
      issued = true
      return json({ link: 'https://x.test/set#token=anna' }, 201)
    },
  })
  open()
  const anna = await rowOf('Anna Smith')
  expect(pageHeader().getByText('1', { exact: true })).toBeTruthy()

  // when
  fireEvent.click(resetButton(anna))

  // then
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.students.loadFailed)
  expect(
    screen.getByRole('button', { name: en.ui.tryAgain }).classList,
  ).toContain(buttonStyles.secondary)
  expect(pageHeader().getByText('1', { exact: true })).toBeTruthy()
  const table = screen.getByRole('table', { name: en.students.table })
  expect(
    Array.from(table.querySelectorAll('tbody > tr')).filter(
      (row) => (row as HTMLTableRowElement).cells.length === 4,
    ),
  ).toHaveLength(1)
  expect(
    followAfter(studentRow('Anna Smith')).getByDisplayValue(
      'https://x.test/set#token=anna',
    ),
  ).toBeTruthy()
})

test('[web-teacher-students/R1-S6] A student without a language, and a code with no name', async () => {
  // given
  backend({
    [LIST]: () =>
      jsonPage([
        student({ id: '1', name: 'Anna Smith', nativeLanguage: undefined }),
        student({ id: '2', name: 'Sven Berg', nativeLanguage: 'sv' }),
      ]),
  })

  // when
  open()

  // then
  const anna = await rowOf('Anna Smith')
  const cells = studentRow('Anna Smith').cells
  expect(cells[1].textContent).toBe('')
  expect(anna.queryByText('sv')).toBeNull()
  expect(studentRow('Sven Berg').cells[1].textContent).toBe('sv')
})

test.each([
  ['STUDENT', { ...teacherUser, role: 'STUDENT' }, en.cabinet.student],
  ['ADMIN', { ...teacherUser, role: 'ADMIN' }, en.rail.teachers],
  ['signed out', null, en.login.title],
])(
  '[web-teacher-students/R1-S8] Only a teacher reaches the page (%s)',
  async (_who, user, title) => {
    // given
    backend({ [LIST]: () => jsonPage([student()]) }, user)

    // when
    open()

    // then
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: title },
        { timeout: 3000 },
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('table', { name: en.students.table })).toBeNull()
    expect(calls(LIST)).toHaveLength(0)
  },
)

test('[web-teacher-students/R1-S9] Session ends during an action', async () => {
  // given
  let ended = false
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/', '').split('?')[0]}`
    if (key === 'POST auth/login') {
      ended = false
      return Promise.resolve(json(teacherUser))
    }
    if (ended) {
      return Promise.resolve(problem(401, 'UNAUTHENTICATED'))
    }
    if (key === 'GET me') {
      return Promise.resolve(json(teacherUser))
    }
    if (key === LIST) {
      return Promise.resolve(
        jsonPage([student(), student({ id: '11', name: 'Boris Ivanov' })]),
      )
    }
    if (key === RESET) {
      return Promise.resolve(json({ link: 'https://x.test/old#token=1' }, 201))
    }
    ended = true
    return Promise.resolve(problem(401, 'UNAUTHENTICATED'))
  })
  window.history.pushState({}, '', '/teacher/students')
  render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
  // a link is shown first, from a request that still works
  fireEvent.click(resetButton(await rowOf('Anna Smith')))
  await screen.findByDisplayValue('https://x.test/old#token=1')
  const boris = resetButton(within(studentRow('Boris Ivanov')), 'Boris Ivanov')
  await waitFor(() => expect(boris.disabled).toBe(false))

  // when the next request gets a 401
  fireEvent.click(boris)

  // then
  expect((await screen.findByRole('status')).textContent).toBe(
    en.login.sessionEnded,
  )
  fireEvent.change(screen.getByLabelText(en.login.email), {
    target: { value: 'tina@example.com' },
  })
  fireEvent.change(screen.getByLabelText(en.login.password), {
    target: { value: 'secret-pass' },
  })
  fireEvent.click(screen.getByRole('button', { name: en.login.submit }))
  expect(await screen.findByText('Anna Smith')).toBeTruthy()
  expect(window.location.pathname).toBe('/teacher/students')
  expect(screen.queryByDisplayValue('https://x.test/old#token=1')).toBeNull()
})

test.each([
  ['en', en],
  ['ru', ru],
] as const)(
  '[web-teacher-students/R3-S1] The row action names the student (%s)',
  async (code, copy) => {
    // given
    await i18next.changeLanguage(code)
    backend({
      [LIST]: () =>
        jsonPage([
          student({ id: '1' }),
          student({ id: '2', name: 'Boris Ivanov' }),
        ]),
    })

    // when
    open()

    // then
    await screen.findByText('Anna Smith')
    for (const name of ['Anna Smith', 'Boris Ivanov']) {
      const button = within(studentRow(name)).getByRole('button', {
        name: copy.students.resetLink.aria.replace('{{name}}', name),
      })
      expect(button.textContent).toContain(copy.students.resetLink.label)
      expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
        'true',
      )
      expect(button.querySelector('path')?.getAttribute('d')).toBe(
        'M8.5 11.5l3-3M9 6.5l1.5-1.5a3 3 0 0 1 4.2 4.2l-1.5 1.5M11 13.5l-1.5 1.5a3 3 0 0 1-4.2-4.2l1.5-1.5',
      )
    }
    await i18next.changeLanguage('en')
  },
)

test('[web-teacher-students/R3-S2] Issuing a link for an existing student', async () => {
  // given
  let finish!: () => void
  backend({
    [LIST]: () =>
      jsonPage([
        student({ id: '10' }),
        student({ id: '11', name: 'Boris Ivanov' }),
      ]),
    [RESET]: () =>
      new Promise<Response>((resolve) => {
        finish = () =>
          resolve(json({ link: 'https://x.test/set#token=anna' }, 201))
      }),
  })
  open()
  const anna = await rowOf('Anna Smith')
  const boris = within(studentRow('Boris Ivanov'))
  const button = resetButton(anna)
  button.focus()

  // when
  fireEvent.click(button)

  // then while it runs
  await waitFor(() => expect(button.disabled).toBe(true))
  expect(button.getAttribute('aria-busy')).toBe('true')
  expect(button.textContent).toContain(en.students.resetLink.busy)
  expect(resetButton(boris, 'Boris Ivanov').disabled).toBe(true)
  expect(
    resetButton(boris, 'Boris Ivanov').getAttribute('aria-busy'),
  ).toBeNull()
  fireEvent.click(button)
  finish()

  // then after
  await screen.findByDisplayValue('https://x.test/set#token=anna')
  followAfter(studentRow('Anna Smith'))
  expect(calls(RESET)).toHaveLength(1)
  expect(
    within(studentRow('Anna Smith')).queryByText(en.students.justAdded),
  ).toBeNull()
  await waitFor(() => expect(button.disabled).toBe(false))
  expect(document.activeElement).toBe(button)
  expect(button.getAttribute('aria-busy')).toBeNull()
})

test('[web-teacher-students/R3-S3] The link is text with a role-neutral note', async () => {
  // given
  backend({
    [LIST]: () => jsonPage([student()]),
    [RESET]: () => json({ link: 'https://x.test/set#token=anna' }, 201),
  })
  open()
  fireEvent.click(resetButton(await rowOf('Anna Smith')))

  // when
  const field = await screen.findByLabelText<HTMLInputElement>(
    linkLabel('Anna Smith'),
  )

  // then
  expect(field.readOnly).toBe(true)
  expect(field.value).toBe('https://x.test/set#token=anna')
  expect(screen.queryByRole('link', { name: /x\.test/ })).toBeNull()
  expect(
    screen
      .getByRole('button', { name: en.issuedLink.copy })
      .classList.contains(buttonStyles.primary),
  ).toBe(true)
  expect(
    screen
      .getByRole('button', { name: en.issuedLink.close })
      .classList.contains(buttonStyles.secondary),
  ).toBe(true)
  const note = screen.getByText(en.issuedLink.note)
  expect(note.textContent).toContain('your session will end')
  expect(note.textContent).not.toContain('admin')
  expect(ru.issuedLink.note).toContain('ваш сеанс завершится')
  expect(ru.issuedLink.note).not.toContain('администратор')
})

test('[web-teacher-students/R3-S4] Copy puts the link on the clipboard', async () => {
  // given
  backend({
    [LIST]: () => jsonPage([student()]),
    [RESET]: () => json({ link: 'https://x.test/set#token=anna' }, 201),
  })
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  open()
  fireEvent.click(resetButton(await rowOf('Anna Smith')))
  await screen.findByDisplayValue('https://x.test/set#token=anna')

  // when
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))

  // then
  expect((await screen.findByRole('status')).textContent).toBe(
    en.issuedLink.copied,
  )
  expect(writeText).toHaveBeenCalledWith('https://x.test/set#token=anna')
})

test('[web-teacher-students/R3-S4] A refused clipboard asks to copy by hand', async () => {
  // given
  backend({
    [LIST]: () => jsonPage([student()]),
    [RESET]: () => json({ link: 'https://x.test/set#token=anna' }, 201),
  })
  vi.stubGlobal('navigator', {
    clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
  })
  open()
  fireEvent.click(resetButton(await rowOf('Anna Smith')))
  const field = await screen.findByDisplayValue<HTMLInputElement>(
    'https://x.test/set#token=anna',
  )

  // when
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))

  // then
  expect(await screen.findByText(en.issuedLink.copyByHand)).toBeTruthy()
  await waitForFocus(() => field)
  expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length)
})

test('[web-teacher-students/R3-S5] Closing the link focuses the issuing action', async () => {
  // given
  backend({
    [LIST]: () => jsonPage([student()]),
    [RESET]: () => json({ link: 'https://x.test/set#token=anna' }, 201),
  })
  open()
  const issuer = resetButton(await rowOf('Anna Smith'))
  fireEvent.click(issuer)
  const close = await screen.findByRole('button', { name: en.issuedLink.close })
  close.focus()

  // when
  fireEvent.click(close)

  // then
  expect(screen.queryByLabelText(linkLabel('Anna Smith'))).toBeNull()
  expect(document.activeElement).toBe(issuer)
})

test('[web-teacher-students/R3-S5] Closing the link falls back to Add student when the action is gone', async () => {
  // given the issuing row disappears from the refreshed list, then the link row moves above the list
  let issued = false
  backend({
    [LIST]: () =>
      jsonPage(
        issued ? [student({ id: '11', name: 'Boris Ivanov' })] : [student()],
      ),
    [RESET]: () => {
      issued = true
      return json({ link: 'https://x.test/set#token=anna' }, 201)
    },
  })
  open()
  fireEvent.click(resetButton(await rowOf('Anna Smith')))
  const close = await screen.findByRole('button', { name: en.issuedLink.close })
  await screen.findByText('Boris Ivanov')

  // when
  fireEvent.click(close)

  // then
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: en.students.add }),
  )
})

test('[web-teacher-students/R3-S6] A new link replaces the old one', async () => {
  // given
  backend({
    [LIST]: () =>
      jsonPage([
        student({ id: '10' }),
        student({ id: '11', name: 'Boris Ivanov' }),
      ]),
    [RESET]: () => json({ link: 'https://x.test/set#token=anna' }, 201),
    'POST teacher/students/11/reset-link': () =>
      json({ link: 'https://x.test/set#token=boris' }, 201),
  })
  open()
  fireEvent.click(resetButton(await rowOf('Anna Smith')))
  await screen.findByDisplayValue('https://x.test/set#token=anna')
  await waitFor(() =>
    expect(
      resetButton(within(studentRow('Boris Ivanov')), 'Boris Ivanov').disabled,
    ).toBe(false),
  )

  // when
  fireEvent.click(
    resetButton(within(studentRow('Boris Ivanov')), 'Boris Ivanov'),
  )

  // then
  await screen.findByDisplayValue('https://x.test/set#token=boris')
  expect(screen.queryByDisplayValue('https://x.test/set#token=anna')).toBeNull()
  expect(studentRow('Boris Ivanov').nextElementSibling?.textContent).toContain(
    linkLabel('Boris Ivanov'),
  )
  expect(
    studentRow('Anna Smith').nextElementSibling?.textContent,
  ).not.toContain('Link for')
})

test.each(['NOT_FOUND', 'TARGET_ACCOUNT_DEACTIVATED'] as const)(
  '[web-teacher-students/R3-S7] A refused link request is reported (%s)',
  async (code) => {
    // given
    backend({
      [LIST]: () => jsonPage([student()]),
      [RESET]: () => problem(code === 'NOT_FOUND' ? 404 : 409, code),
    })
    open()
    const button = resetButton(await rowOf('Anna Smith'))

    // when
    fireEvent.click(button)

    // then
    expect((await screen.findByRole('alert')).textContent).toBe(en.errors[code])
    expect(screen.queryByLabelText(/^Link for/)).toBeNull()
    await waitFor(() => expect(button.disabled).toBe(false))
    await waitFor(() => expect(calls(LIST)).toHaveLength(2))
  },
)

// ---- Add student (R2, and the add-flow cases of R3) ----

const ADD = 'POST teacher/students'
const LANGUAGES = 'GET languages'

function languages(codes = ['de', 'en', 'ru']) {
  return json(codes.map((code) => ({ code, content: false })))
}

const create = en.students.create

function addButton() {
  return screen.findByRole<HTMLButtonElement>('button', {
    name: en.students.add,
  })
}

async function openDialog() {
  fireEvent.click(await addButton())
  return screen.findByRole('dialog')
}

const nameField = () => screen.getByLabelText<HTMLInputElement>(create.name)
const emailField = () => screen.getByLabelText<HTMLInputElement>(create.email)
const zoneField = () =>
  screen.getByLabelText<HTMLSelectElement>(create.timeZone)
const languageField = () =>
  screen.getByLabelText<HTMLSelectElement>(create.nativeLanguage)
// The header button has the same name, so look inside the dialog.
const submitButton = () =>
  within(screen.getByRole('dialog')).getByRole<HTMLButtonElement>('button', {
    name: create.submit,
  })
const busySubmit = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: create.submitting })

async function fillForm(
  name = 'Zoe Young',
  email = 'zoe@example.com',
  language = 'de',
) {
  await openDialog()
  fireEvent.change(nameField(), { target: { value: name } })
  fireEvent.change(emailField(), { target: { value: email } })
  if (language !== '') {
    await screen.findByRole('option', { name: 'German' })
    fireEvent.change(languageField(), { target: { value: language } })
  }
}

function sentBody() {
  return JSON.parse((calls(ADD)[0][1] as RequestInit).body as string) as Record<
    string,
    unknown
  >
}

function validationFailed(errors: { field: string; code: string }[]) {
  return new Response(
    JSON.stringify({ status: 400, code: 'VALIDATION_FAILED', errors }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

const ZOE_LINK = 'https://x.test/set#token=zoe'

// The list holds Anna first; once the add succeeds Zoe is added, last by name.
function addWorld(extra: Record<string, Handler> = {}) {
  let added = false
  backend({
    [LIST]: () =>
      jsonPage(
        added
          ? [student(), student({ id: '30', name: 'Zoe Young' })]
          : [student()],
      ),
    [LANGUAGES]: () => languages(),
    [ADD]: () => {
      added = true
      return json({ id: '30', setPasswordLink: ZOE_LINK }, 201)
    },
    ...extra,
  })
}

function tableRows() {
  const table = screen.getByRole('table', { name: en.students.table })
  return Array.from(table.querySelectorAll('tbody > tr')).filter(
    (row) => (row as HTMLTableRowElement).cells.length === 4,
  ) as HTMLTableRowElement[]
}

test('[web-teacher-students/R2-S1] The teacher adds a student', async () => {
  // given
  addWorld()
  open()
  await rowOf('Anna Smith')
  await fillForm()
  fireEvent.change(zoneField(), { target: { value: 'Europe/Berlin' } })

  // when
  fireEvent.click(submitButton())

  // then
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sentBody()).toEqual({
    name: 'Zoe Young',
    email: 'zoe@example.com',
    timeZone: 'Europe/Berlin',
    nativeLanguage: 'de',
  })
  const rows = tableRows()
  expect(rows[0].textContent).toContain('Zoe Young')
  expect(rows[0].textContent).toContain(en.students.justAdded)
  expect(
    followAfter(studentRow('Zoe Young')).getByDisplayValue(ZOE_LINK),
  ).toBeTruthy()
  await waitForFocus(() =>
    screen.getByRole('button', { name: en.students.add }),
  )
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: en.students.add }),
  )
})

test('[web-teacher-students/R2-S2] The dialog starts empty with the browser time zone', async () => {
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
  addWorld()
  open()

  // when
  const dialog = await openDialog()
  await screen.findByRole('option', { name: 'German' })

  // then
  const labels = Array.from(dialog.querySelectorAll('label')).map(
    (label) => label.textContent,
  )
  expect(labels).toEqual([
    create.name,
    create.email,
    create.timeZone,
    create.nativeLanguage,
  ])
  expect(zoneField().value).toBe('Europe/Moscow')
  expect(
    within(zoneField())
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toContain('UTC')
  expect(languageField().value).toBe('')
  expect(
    within(languageField())
      .getAllByRole('option')
      .filter((option) => !(option as HTMLOptionElement).hidden)
      .map((option) => option.textContent),
  ).toEqual(['German', 'English', 'Russian'])
  const hint = screen.getByText(create.languageHint)
  expect(
    languageField().getAttribute('aria-describedby')?.split(' '),
  ).toContain(hint.id)
  expect(nameField().hasAttribute('autocomplete')).toBe(false)
  expect(emailField().hasAttribute('autocomplete')).toBe(false)
  expect(document.activeElement).toBe(nameField())
})

test('[web-teacher-students/R2-S3] No language, no request', async () => {
  // given
  addWorld()
  open()
  await fillForm('Zoe Young', 'zoe@example.com', '')

  // when
  fireEvent.click(submitButton())

  // then
  const message = await screen.findByText(en.languages.required)
  expect(calls(ADD)).toHaveLength(0)
  const described = languageField().getAttribute('aria-describedby')!
  expect(described.split(' ')).toContain(message.id)
  expect(described.split(' ')).toContain(
    screen.getByText(create.languageHint).id,
  )
  await waitFor(() => expect(document.activeElement).toBe(languageField()))
})

test('[web-teacher-students/R2-S4] The language list does not load', async () => {
  // given
  let attempt = 0
  addWorld({
    [LANGUAGES]: () =>
      attempt++ === 0 ? problem(500, 'INTERNAL_ERROR') : languages(),
  })
  open()
  await fillForm('Zoe Young', 'zoe@example.com', '')
  const dialog = within(screen.getByRole('dialog'))
  const alert = await dialog.findByRole('alert')
  expect(alert.textContent).toBe(en.languages.loadFailed)
  const retry = dialog.getByRole('button', { name: en.ui.tryAgain })

  // when
  fireEvent.click(submitButton())
  await screen.findByText(en.languages.required)
  expect(calls(ADD)).toHaveLength(0)
  fireEvent.click(retry)

  // then
  await screen.findByRole('option', { name: 'German' })
  expect(screen.queryByText(en.languages.loadFailed)).toBeNull()
  expect(nameField().value).toBe('Zoe Young')
  expect(emailField().value).toBe('zoe@example.com')
})

test('[web-teacher-students/R2-S5] The backend rejects fields', async () => {
  // given
  addWorld({
    [ADD]: () =>
      validationFailed([
        { field: 'nativeLanguage', code: 'INVALID_FORMAT' },
        { field: 'email', code: 'INVALID_FORMAT' },
      ]),
  })
  open()
  await fillForm()
  submitButton().focus()

  // when
  fireEvent.click(submitButton())

  // then
  await waitFor(() =>
    expect(screen.getAllByText(en.fieldErrors.INVALID_FORMAT)).toHaveLength(2),
  )
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(nameField().value).toBe('Zoe Young')
  expect(emailField().value).toBe('zoe@example.com')
  expect(languageField().value).toBe('de')
  expect(emailField().getAttribute('aria-invalid')).toBe('true')
  expect(languageField().getAttribute('aria-invalid')).toBe('true')
  await waitFor(() => expect(document.activeElement).toBe(emailField()))
})

test.each(['EMAIL_TAKEN', 'ALREADY_ENROLLED', 'STUDENT_EXISTS'] as const)(
  '[web-teacher-students/R2-S6] Enrolment conflict %s',
  async (code) => {
    // given
    addWorld({ [ADD]: () => problem(409, code) })
    open()
    await fillForm()
    // A browser drops the focus of the submit button once it is disabled.
    submitButton().blur()

    // when
    fireEvent.click(submitButton())

    // then
    const form = screen.getByRole('dialog').querySelector('form')!
    const alert = await within(form).findByRole('alert')
    expect(alert.textContent).toBe(en.errors[code])
    expect(nameField().value).toBe('Zoe Young')
    expect(emailField().value).toBe('zoe@example.com')
    await waitFor(() => expect(document.activeElement).toBe(nameField()))
    expect(alert.textContent).not.toMatch(/join/i)
  },
)

test('[web-teacher-students/R2-S6] A conflict banner moves focus to Name from another field', async () => {
  // given
  addWorld({ [ADD]: () => problem(409, 'STUDENT_EXISTS') })
  open()
  await fillForm()
  // WebKit does not focus a clicked button: focus stays on the last filled field.
  emailField().focus()

  // when
  fireEvent.click(submitButton())

  // then
  await screen.findByRole('alert')
  await waitFor(() => expect(document.activeElement).toBe(nameField()))
})

test('[web-teacher-students/R2-S6] The conflict messages are in both languages', () => {
  // then
  expect(en.errors.ALREADY_ENROLLED).toMatch(/already in your list/)
  expect(en.errors.STUDENT_EXISTS).toMatch(/password or another teacher/)
  expect(ru.errors.ALREADY_ENROLLED).toBeTruthy()
  expect(ru.errors.STUDENT_EXISTS).toBeTruthy()
})

test('[web-teacher-students/R2-S7] The form is not sent twice', async () => {
  // given
  addWorld({ [ADD]: () => new Promise<Response>(() => {}) })
  open()
  await fillForm()
  const form = submitButton().closest('form')!

  // when
  fireEvent.submit(form)
  await waitFor(() => expect(busySubmit().disabled).toBe(true))
  fireEvent.submit(form)
  fireEvent.click(busySubmit())
  fireEvent(
    screen.getByRole('dialog'),
    new Event('cancel', { cancelable: true }),
  )

  // then
  expect(calls(ADD)).toHaveLength(1)
  expect(busySubmit().getAttribute('aria-busy')).toBe('true')
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: create.cancel })
      .disabled,
  ).toBe(true)
  expect(screen.getByRole('dialog')).toBeTruthy()
})

test('[web-teacher-students/R2-S8] Network failure on add', async () => {
  // given
  addWorld({
    [ADD]: () => {
      throw new TypeError('Failed to fetch')
    },
  })
  open()
  await fillForm()

  // when
  fireEvent.click(submitButton())

  // then
  const form = screen.getByRole('dialog').querySelector('form')!
  expect((await within(form).findByRole('alert')).textContent).toBe(
    en.errors.generic,
  )
  expect(nameField().value).toBe('Zoe Young')
  expect(emailField().value).toBe('zoe@example.com')
  expect(languageField().value).toBe('de')
  expect(submitButton().disabled).toBe(false)
})

test('[web-teacher-students/R2-S9] Cancelling the dialog', async () => {
  // given
  addWorld()
  open()
  await rowOf('Anna Smith')
  const opener = await addButton()
  for (const cancel of [
    (dialog: HTMLElement) =>
      fireEvent.click(
        within(dialog).getByRole('button', { name: create.cancel }),
      ),
    (dialog: HTMLElement) =>
      fireEvent(dialog, new Event('cancel', { cancelable: true })),
  ]) {
    const dialog = await openDialog()
    fireEvent.change(nameField(), { target: { value: 'Typed Name' } })

    // when
    cancel(dialog)

    // then
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls(ADD)).toHaveLength(0)
    await waitForFocus(opener)
    expect(document.activeElement).toBe(opener)
    await openDialog()
    expect(nameField().value).toBe('')
    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', { cancelable: true }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }
})

test('[web-teacher-students/R2-S10] The new student stays first until a reload', async () => {
  // given the backend sorts by name, so Zoe comes last
  addWorld()
  open()
  await rowOf('Anna Smith')
  await fillForm()

  // when
  fireEvent.click(submitButton())

  // then
  await waitFor(() => expect(calls(LIST)).toHaveLength(2))
  const rows = tableRows()
  expect(rows.map((row) => row.querySelector('th, td')?.textContent)).toEqual([
    expect.stringContaining('Zoe Young'),
    expect.stringContaining('Anna Smith'),
  ])
  const badge = within(rows[0]).getByText(en.students.justAdded)
  expect(badge.parentElement?.classList.contains(badgeStyles.neutral)).toBe(
    true,
  )
  const checkIcon = badge.parentElement?.querySelector('svg')
  expect(checkIcon?.getAttribute('aria-hidden')).toBe('true')
  expect(checkIcon?.querySelector('path')?.getAttribute('d')).toBe(
    'M4.5 10.5l3.5 3.5 7.5-8',
  )
  expect(within(rows[1]).queryByText(en.students.justAdded)).toBeNull()
  cleanup()
  open()
  await rowOf('Anna Smith')
  expect(screen.queryByText(en.students.justAdded)).toBeNull()
  expect(
    tableRows().map((row) => row.querySelector('th, td')?.textContent),
  ).toEqual([
    expect.stringContaining('Anna Smith'),
    expect.stringContaining('Zoe Young'),
  ])
})

test('[web-teacher-students/R2-S11] An existing student without a teacher is assigned', async () => {
  // given the stored name differs from the entered one
  let added = false
  backend({
    [LIST]: () =>
      jsonPage(
        added
          ? [student(), student({ id: '30', name: 'Zoe Stored' })]
          : [student()],
      ),
    [LANGUAGES]: () => languages(),
    [ADD]: () => {
      added = true
      return json({ id: '30', setPasswordLink: ZOE_LINK }, 201)
    },
  })
  open()
  await rowOf('Anna Smith')
  await fillForm('Zoe Entered', 'zoe@example.com')

  // when
  fireEvent.click(submitButton())

  // then
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await screen.findByText('Zoe Stored', { exact: true })
  expect(screen.queryByText('Zoe Entered')).toBeNull()
  expect(tableRows()[0].textContent).toContain('Zoe Stored')
  expect(tableRows()[0].textContent).toContain(en.students.justAdded)
  const link = followAfter(studentRow('Zoe Stored'))
  expect(link.getByDisplayValue(ZOE_LINK)).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('[web-teacher-students/R3-S8] A just-added link stays when the list fails to reload', async () => {
  // given
  let added = false
  backend({
    [LIST]: () =>
      added ? problem(500, 'INTERNAL_ERROR') : jsonPage([student()]),
    [LANGUAGES]: () => languages(),
    [ADD]: () => {
      added = true
      return json({ id: '30', setPasswordLink: ZOE_LINK }, 201)
    },
  })
  open()
  await rowOf('Anna Smith')
  await fillForm()

  // when
  fireEvent.click(submitButton())

  // then the link is above the list with the list's error
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.students.loadFailed)
  expect(
    screen.getByLabelText(linkLabel('Zoe Young')) as HTMLInputElement,
  ).toBeTruthy()
  expect(screen.getByDisplayValue(ZOE_LINK)).toBeTruthy()
  expect(screen.queryByText(en.students.justAdded)).toBeNull()

  // when the retry works, the link moves to the new student's row
  added = false
  backend({
    [LIST]: () =>
      jsonPage([student(), student({ id: '30', name: 'Zoe Young' })]),
  })
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  await rowOf('Zoe Young')
  expect(
    followAfter(studentRow('Zoe Young')).getByDisplayValue(ZOE_LINK),
  ).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('[web-teacher-students/R3-S5] Closing the link of an added student focuses Add student', async () => {
  // given
  addWorld()
  open()
  await rowOf('Anna Smith')
  await fillForm()
  fireEvent.click(submitButton())
  const close = await screen.findByRole('button', { name: en.issuedLink.close })
  await screen.findByText('Zoe Young', { exact: true })
  close.focus()

  // when
  fireEvent.click(close)

  // then
  expect(screen.queryByDisplayValue(ZOE_LINK)).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: en.students.add }),
  )
})

test('[web-teacher-students/R2-S1] The add dialog texts exist in both languages', () => {
  // then
  for (const copy of [en, ru]) {
    for (const key of [
      'title',
      'name',
      'email',
      'timeZone',
      'nativeLanguage',
      'languageHint',
      'cancel',
      'submit',
      'submitting',
    ] as const) {
      expect(copy.students.create[key]).toBeTruthy()
    }
    expect(copy.students.justAdded).toBeTruthy()
  }
  expect(ru.students.justAdded).toBe('Только что добавлен')
})

test('A two-page student list shows every row', async () => {
  const requested: string[] = []
  fetchMock.mockImplementation((url: string) => {
    const [path, query = ''] = String(url).replace('/api/', '').split('?')
    if (path === 'me') {
      return Promise.resolve(json(teacherUser))
    }
    if (path === 'teacher/students') {
      const page = new URLSearchParams(query).get('page') ?? '0'
      requested.push(page)
      return Promise.resolve(
        page === '0'
          ? json({ items: [student()], total: 2 })
          : json({
              items: [student({ id: '11', name: 'Boris Ivanov' })],
              total: 2,
            }),
      )
    }
    return Promise.resolve(problem(500, 'INTERNAL_ERROR'))
  })
  open()

  expect(await screen.findByText('Anna Smith')).toBeTruthy()
  expect(await screen.findByText('Boris Ivanov')).toBeTruthy()
  expect(requested).toEqual(['0', '1'])
})

test('A bare-array student list answer shows the load-error state, not the empty state', async () => {
  backend({ [LIST]: () => json([student()]) })
  open()

  expect(await screen.findByText(en.students.loadFailed)).toBeTruthy()
  expect(screen.queryByText(en.students.empty)).toBeNull()
  expect(screen.getByRole('button', { name: en.ui.tryAgain })).toBeTruthy()
})

test('smtp mode: adding a student shows no link and no error, and reloads the list', async () => {
  // given the backend mails the link and answers mailedTo
  let added = false
  backend({
    [LIST]: () =>
      jsonPage(
        added
          ? [student(), student({ id: '30', name: 'Zoe Young' })]
          : [student()],
      ),
    [LANGUAGES]: () => languages(),
    [ADD]: () => {
      added = true
      return json({ id: '30', mailedTo: 'zoe@example.com' }, 201)
    },
  })
  open()
  await rowOf('Anna Smith')
  await fillForm()

  // when
  fireEvent.click(submitButton())

  // then
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await rowOf('Zoe Young')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByDisplayValue(/https?:\/\//)).toBeNull()
  expect(screen.queryByRole('button', { name: en.issuedLink.copy })).toBeNull()
  expect(screen.queryByRole('button', { name: en.issuedLink.close })).toBeNull()
  expect(calls(LIST).length).toBeGreaterThan(1)
})

test('smtp mode: a reset link request shows no link and no error', async () => {
  // given
  backend({
    [LIST]: () => jsonPage([student()]),
    [RESET]: () => json({ mailedTo: 'anna@example.com' }, 202),
  })
  open()
  const anna = await rowOf('Anna Smith')

  // when
  fireEvent.click(resetButton(anna))

  // then
  await waitFor(() => expect(calls(RESET)).toHaveLength(1))
  await waitFor(() => expect(calls(LIST).length).toBeGreaterThan(1))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByDisplayValue(/https?:\/\//)).toBeNull()
  expect(screen.queryByRole('button', { name: en.issuedLink.copy })).toBeNull()
  expect(screen.queryByRole('button', { name: en.issuedLink.close })).toBeNull()
  await waitFor(() => expect(resetButton(anna).disabled).toBe(false))
})
