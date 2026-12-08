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
import iconStyles from '../ui/icons.module.css'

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
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/', '')}`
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
      `${(call[1] as RequestInit | undefined)?.method ?? 'GET'} ${String(call[0]).replace('/api/', '')}` ===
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
      json([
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
  expect(current.querySelector('path')?.getAttribute('d')).toBeTruthy()
})

test('[web-teacher-students/R1-S2] No students yet', async () => {
  // given
  backend({ [LIST]: () => json([]) })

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
    resolveList(json(empty ? [] : [student()]))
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
      attempt++ === 0 ? problem(500, 'INTERNAL_ERROR') : json([student()]),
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
    [LIST]: () => (issued ? problem(500, 'INTERNAL_ERROR') : json([student()])),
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
      json([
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
  ['STUDENT', { ...teacherUser, role: 'STUDENT' }],
  ['ADMIN', { ...teacherUser, role: 'ADMIN' }],
  ['signed out', null],
])(
  '[web-teacher-students/R1-S8] Only a teacher reaches the page (%s)',
  async (_who, user) => {
    // given
    backend({ [LIST]: () => json([student()]) }, user)

    // when
    open()

    // then
    await waitFor(() => {
      expect(screen.queryByText(en.ui.loading)).toBeNull()
      expect(
        screen.queryByRole('table', { name: en.students.table }),
      ).toBeNull()
      expect(
        screen.queryByRole('heading', { name: en.rail.students }),
      ).toBeNull()
    })
    expect(calls(LIST)).toHaveLength(0)
  },
)

test('[web-teacher-students/R1-S9] Session ends during an action', async () => {
  // given
  let ended = false
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/', '')}`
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
        json([student(), student({ id: '11', name: 'Boris Ivanov' })]),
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
        json([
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
      expect(
        button.querySelector('svg')?.classList.contains(iconStyles.small),
      ).toBeDefined()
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
      json([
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
    [LIST]: () => json([student()]),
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
    [LIST]: () => json([student()]),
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
    [LIST]: () => json([student()]),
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
  expect(document.activeElement).toBe(field)
  expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length)
})

test('[web-teacher-students/R3-S5] Closing the link focuses the issuing action', async () => {
  // given
  backend({
    [LIST]: () => json([student()]),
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
      json(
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
      json([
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
      [LIST]: () => json([student()]),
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
