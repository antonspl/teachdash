import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { setUiLanguage } from './i18n'
import { App } from './App'
import en from './i18n/en.json'
import ru from './i18n/ru.json'
import { setWide } from './test-viewport'

// jsdom has no layout: the menu's placement would find its opener off screen. Placement
// is checked in the browser (e2e/rail.spec.ts).
vi.mock('./ui/overlayPosition', async (importActual) => ({
  ...(await importActual<typeof import('./ui/overlayPosition')>()),
  watchOverlayPosition: () => () => {},
}))

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function userResponse(role: string, name = 'Anna Smith') {
  return new Response(
    JSON.stringify({
      id: '1',
      name,
      email: 'a@example.com',
      role,
      timeZone: 'UTC',
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function problem(
  status: number,
  code: string,
  errors?: Array<{ field: string; code: string }>,
) {
  return new Response(JSON.stringify({ status, code, errors }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

// `wide` is the layout: false below 64rem (the header), true at 64rem and wider (the rail).
function open(path: string, wide = false) {
  setWide(wide)
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

test('[web-auth/R2-S1] Anonymous user opening a cabinet goes to login', async () => {
  // given
  fetchMock.mockResolvedValue(problem(401, 'UNAUTHENTICATED'))

  // when
  open('/teacher')

  // then
  expect(
    await screen.findByRole('heading', { name: en.login.title }),
  ).toBeTruthy()
  expect(screen.queryByText(en.rail.courses)).toBeNull()
})

test.each([true, false])(
  '[web-content-structure/R1-S2] The teacher lands on Courses at /teacher; the admin and the student have no Courses item (wide: %s)',
  async (wide) => {
    setWide(wide)
    fetchMock.mockResolvedValueOnce(userResponse('TEACHER'))
    const teacher = open('/', wide)
    const nav = await screen.findByRole('navigation', { name: en.rail.label })
    const link = within(nav).getByRole('link', { name: en.rail.courses })
    expect(link.getAttribute('href')).toBe('/teacher')
    expect(link.getAttribute('aria-current')).toBe('page')
    teacher.unmount()

    for (const role of ['ADMIN', 'STUDENT']) {
      fetchMock.mockResolvedValueOnce(userResponse(role))
      const view = open('/', wide)
      const rail = await screen.findByRole('navigation', {
        name: en.rail.label,
      })
      expect(
        within(rail).queryByRole('link', { name: en.rail.courses }),
        role,
      ).toBeNull()
      view.unmount()
    }
  },
)

test('[web-auth/R2-S2] Root path sends each role to its cabinet', async () => {
  const cases = [
    ['ADMIN', en.rail.teachers],
    ['TEACHER', en.rail.courses],
    ['STUDENT', en.cabinet.student],
  ]
  for (const [role, title] of cases) {
    // given
    fetchMock.mockResolvedValueOnce(userResponse(role))

    // when
    const view = open('/')

    // then
    const heading = await screen.findByRole('heading', { name: title })
    expect(heading, role).toBeTruthy()
    view.unmount()
  }
})

test('[web-auth/R2-S3] Root path sends an anonymous user to login', async () => {
  // given
  fetchMock.mockResolvedValue(problem(401, 'UNAUTHENTICATED'))

  // when
  open('/')

  // then
  expect(
    await screen.findByRole('heading', { name: en.login.title }),
  ).toBeTruthy()
})

test("[web-auth/R2-S4] Another role's cabinet sends the user to their own", async () => {
  // given
  fetchMock.mockResolvedValue(userResponse('TEACHER'))

  // when
  open('/admin')

  // then
  expect(
    await screen.findByRole('heading', { name: en.rail.courses }),
  ).toBeTruthy()
  expect(screen.queryByText(en.rail.teachers)).toBeNull()
})

test("[web-auth/R2-S4] A student on the lesson page's address is sent to the student cabinet", async () => {
  // given
  fetchMock.mockResolvedValue(userResponse('STUDENT'))

  // when
  open('/teacher/courses/c1/lessons/l1')

  // then
  expect(
    await screen.findByRole('heading', { name: en.cabinet.student }),
  ).toBeTruthy()
})

test('[web-auth/R2-S5] Logged-in user opening login goes to the cabinet', async () => {
  // given
  fetchMock.mockResolvedValue(userResponse('STUDENT'))

  // when
  open('/login')

  // then
  expect(
    await screen.findByRole('heading', { name: en.cabinet.student }),
  ).toBeTruthy()
  expect(screen.queryByRole('heading', { name: en.login.title })).toBeNull()
})

test('[web-auth/R2-S6] Nothing is shown before the user is known', async () => {
  // given
  fetchMock.mockReturnValue(new Promise(() => undefined))

  // when
  open('/teacher')

  // then
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByText(en.rail.courses)).toBeNull()
  expect(screen.queryByRole('heading', { name: en.login.title })).toBeNull()
})

test('[web-client/R31-S5] Each startup guard shows localized plain loading text', async () => {
  // given
  fetchMock.mockReturnValue(new Promise(() => undefined))

  try {
    for (const [language, copy] of [
      ['en', en],
      ['ru', ru],
    ] as const) {
      await setUiLanguage(language)
      for (const path of ['/teacher', '/profile', '/login', '/']) {
        // when
        const view = open(path)
        const main = screen.getByRole('main')

        // then
        const paragraph = main.firstElementChild
        expect(main.childNodes, path).toHaveLength(1)
        expect(paragraph?.tagName, path).toBe('P')
        expect(paragraph?.childNodes, path).toHaveLength(1)
        expect(paragraph?.firstChild?.nodeType, path).toBe(Node.TEXT_NODE)
        expect(paragraph?.textContent, path).toBe(copy.ui.loading)
        expect(within(main).queryByRole('status'), path).toBeNull()
        expect(within(main).queryByRole('alert'), path).toBeNull()
        view.unmount()
      }
    }
  } finally {
    cleanup()
    await setUiLanguage('en')
  }
})

test('[web-client/R31-S4] A startup retry stays outside its alert and repeats the check', async () => {
  // given
  fetchMock
    .mockResolvedValueOnce(problem(500, 'INTERNAL_ERROR'))
    .mockResolvedValueOnce(userResponse('TEACHER'))
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }))

  // when
  open('/teacher')
  const alert = await screen.findByRole('alert')
  const retry = screen.getByRole('button', { name: en.ui.tryAgain })

  // then
  expect(alert.textContent).toBe(en.startup.error)
  expect(alert.contains(retry)).toBe(false)
  fireEvent.click(retry)
  expect(
    await screen.findByRole('heading', { name: en.rail.courses }),
  ).toBeTruthy()
  // the check, then the Courses page's list
  expect(await screen.findByText(en.courses.empty)).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

test('[web-auth/R2-S7] Failure to load the user is not a logout', async () => {
  const failures: Array<[string, () => Promise<Response>]> = [
    ['network error', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['500', async () => problem(500, 'INTERNAL_ERROR')],
  ]
  for (const [name, fail] of failures) {
    // given
    fetchMock.mockImplementationOnce(fail)
    fetchMock.mockResolvedValueOnce(userResponse('TEACHER'))

    // when
    const view = open('/teacher')

    // then
    expect(await screen.findByText(en.startup.error), name).toBeTruthy()
    expect(screen.queryByRole('heading', { name: en.login.title })).toBeNull()

    // when the backend has recovered
    fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

    // then
    expect(
      await screen.findByRole('heading', { name: en.rail.courses }),
      name,
    ).toBeTruthy()
    view.unmount()
  }
})

async function openProfileMenu() {
  const trigger = await screen.findByRole('button', { name: en.header.profile })
  fireEvent.click(trigger)
  return screen.getByRole('menu')
}

test("[web-auth/R3-S1] Cabinet shows the role and the user's name in the Profile menu", async () => {
  fetchMock.mockResolvedValue(userResponse('TEACHER', 'Anna Smith'))
  open('/teacher')

  expect(
    await screen.findByRole('heading', { level: 1, name: en.rail.courses }),
  ).toBeTruthy()
  const menu = await openProfileMenu()
  expect(menu.getAttribute('aria-labelledby')).toBeTruthy()
  expect(screen.getByText('Anna Smith')).toBeTruthy()
  expect(
    within(menu).getByRole('menuitem', { name: en.header.profile }),
  ).toBeTruthy()
  expect(
    within(menu).getByRole('menuitem', { name: en.header.logout }),
  ).toBeTruthy()
})

test('[web-auth/R3-S2] The Profile menu link opens the profile', async () => {
  fetchMock.mockResolvedValue(userResponse('ADMIN'))
  open('/admin')

  await openProfileMenu()
  fireEvent.click(screen.getByRole('menuitem', { name: en.header.profile }))

  expect(
    await screen.findByRole('heading', { name: en.profile.title }),
  ).toBeTruthy()
})

// Answers each API path with the given response factory; anything else is a 401 problem.
function backend(routes: Record<string, () => Promise<Response> | Response>) {
  fetchMock.mockImplementation((url: string) => {
    const handler = { 'student/courses': () => Response.json([]), ...routes }[
      url.replace('/api/', '')
    ]
    return Promise.resolve(
      handler ? handler() : problem(401, 'UNAUTHENTICATED'),
    )
  })
}

function loginCalls() {
  return fetchMock.mock.calls.filter(([url]) => url === '/api/auth/login')
}

async function submitLogin(email = 'a@example.com', password = 'secret-pass') {
  fireEvent.change(await screen.findByLabelText(en.login.email), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText(en.login.password), {
    target: { value: password },
  })
  fireEvent.click(screen.getByRole('button', { name: en.login.submit }))
}

function expectFormReset(email = 'a@example.com') {
  expect(
    (screen.getByLabelText(en.login.email) as HTMLInputElement).value,
  ).toBe(email)
  expect(
    (screen.getByLabelText(en.login.password) as HTMLInputElement).value,
  ).toBe('')
}

test('[web-auth/R1-S2] Wrong credentials show the translated message', async () => {
  // given
  backend({ 'auth/login': () => problem(401, 'INVALID_CREDENTIALS') })
  open('/login')

  // when
  await submitLogin()

  // then
  expect(await screen.findByText(en.errors.INVALID_CREDENTIALS)).toBeTruthy()
  expectFormReset()
})

test('[web-client/R31-S3] A login error appears as an alert in the login form', async () => {
  // given
  backend({ 'auth/login': () => problem(401, 'INVALID_CREDENTIALS') })
  open('/login')

  // when
  await submitLogin()

  // then
  const form = screen.getByLabelText(en.login.email).closest('form')!
  expect((await within(form).findByRole('alert')).textContent).toBe(
    en.errors.INVALID_CREDENTIALS,
  )
})

test('[web-auth/R1-S3] Deactivated account shows its own message', async () => {
  // given
  backend({ 'auth/login': () => problem(401, 'ACCOUNT_DEACTIVATED') })
  open('/login')

  // when
  await submitLogin()

  // then
  expect(await screen.findByText(en.errors.ACCOUNT_DEACTIVATED)).toBeTruthy()
})

test('[web-auth/R1-S4] Form is not sent twice', async () => {
  // given
  backend({ 'auth/login': () => new Promise<Response>(() => undefined) })
  open('/login')
  await submitLogin()
  await waitFor(() => expect(loginCalls()).toHaveLength(1))

  // when the same button, now named by its busy label, is pressed again
  const busy = screen.getByRole<HTMLButtonElement>('button', {
    name: en.login.submitting,
  })
  fireEvent.click(busy)
  fireEvent.submit(busy)

  // then
  expect(busy.disabled).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(loginCalls()).toHaveLength(1)
})

test('[web-auth/R1-S5] Page explains how to get a link', async () => {
  // given
  backend({})

  // when
  open('/login')

  // then
  const hint = await screen.findByText(en.login.linkHint)
  expect(hint.textContent).toMatch(/ask your teacher or administrator/i)
  expect(hint.textContent).toMatch(/link/i)
})

test('[web-auth/R1-S6] Network error or rejected CSRF check', async () => {
  const failures: Array<[string, () => Promise<Response> | Response, string]> =
    [
      [
        'network error',
        () => Promise.reject(new TypeError('Failed to fetch')),
        en.errors.generic,
      ],
      [
        'CSRF_INVALID',
        () => problem(403, 'CSRF_INVALID'),
        en.errors.CSRF_INVALID,
      ],
    ]
  for (const [name, fail, message] of failures) {
    // given
    backend({ 'auth/login': fail })
    const view = open('/login')

    // when
    await submitLogin()

    // then
    expect(await screen.findByText(message), name).toBeTruthy()
    expect(
      (
        screen.getByRole('button', {
          name: en.login.submit,
        }) as HTMLButtonElement
      ).disabled,
      name,
    ).toBe(false)
    view.unmount()
  }
})

test('[web-auth/R4-S2] Logout with an already ended session', async () => {
  // given
  backend({
    me: () => userResponse('STUDENT'),
    'auth/logout': () => problem(401, 'UNAUTHENTICATED'),
  })
  open('/student')
  await openProfileMenu()
  fireEvent.click(screen.getByRole('menuitem', { name: en.header.logout }))

  // then
  const login = await screen.findByRole('heading', { name: en.login.title })
  await waitFor(() => expect(document.activeElement).toBe(login))
  expect(screen.queryByText(en.login.sessionEnded)).toBeNull()
  expect(screen.queryByText(en.header.logoutError)).toBeNull()
})

test('[web-auth/R4-S3] Logout that fails for another reason', async () => {
  const failures: Array<[string, () => Promise<Response> | Response]> = [
    ['network error', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['500', () => problem(500, 'INTERNAL_ERROR')],
  ]
  for (const [name, fail] of failures) {
    // given
    backend({ me: () => userResponse('STUDENT'), 'auth/logout': fail })
    const view = open('/student')

    // when
    await openProfileMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: en.header.logout }))

    // then
    expect(await screen.findByText(en.header.logoutError), name).toBeTruthy()
    expect(
      screen.getByRole('heading', { name: en.cabinet.student }),
      name,
    ).toBeTruthy()
    view.unmount()
  }
})

test('[web-client/R31-S2] Logout failures are page alerts', async () => {
  for (const wide of [false, true]) {
    for (const [path, title] of [
      ['/student', en.cabinet.student],
      ['/profile', en.profile.title],
    ]) {
      // given
      backend({
        me: () => userResponse('STUDENT'),
        'auth/logout': () => problem(500, 'INTERNAL_ERROR'),
        languages: () => Response.json([{ code: 'en', content: false }]),
      })
      const view = open(path, wide)

      // when Log out is selected in the Profile menu
      await openProfileMenu()
      const logout = screen.getByRole('menuitem', { name: en.header.logout })
      fireEvent.click(logout)

      // then the alert is inside <main>, under the h1
      const main = screen.getByRole('main')
      const heading = within(main).getByRole('heading', { name: title })
      const alert = await within(main).findByRole('alert')
      expect(alert.textContent).toBe(en.header.logoutError)
      expect(
        heading.compareDocumentPosition(alert) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      view.unmount()
    }
  }
})

test('[web-client/R17-S2] The login form places an email error under the email field', async () => {
  // given
  backend({
    'auth/login': () =>
      problem(400, 'VALIDATION_FAILED', [{ field: 'email', code: 'TOO_LONG' }]),
  })
  open('/login')

  // when
  await submitLogin()

  // then
  expect(await screen.findByText(en.fieldErrors.TOO_LONG)).toBeTruthy()
  const email = screen.getByLabelText(en.login.email)
  expect(email.getAttribute('aria-invalid')).toBe('true')
  expect(
    document.getElementById(email.getAttribute('aria-describedby') ?? '')
      ?.textContent,
  ).toBe(en.fieldErrors.TOO_LONG)
  expect(
    email.closest('form')?.querySelector('[role="status"], [role="alert"]'),
  ).toBeNull()
})

test('[web-client/R17-S2] The login form places a password error under the emptied password field', async () => {
  // given
  backend({
    'auth/login': () =>
      problem(400, 'VALIDATION_FAILED', [
        { field: 'password', code: 'REQUIRED' },
      ]),
  })
  open('/login')

  // when
  await submitLogin()

  // then
  expect(await screen.findByText(en.fieldErrors.REQUIRED)).toBeTruthy()
  const password = screen.getByLabelText(en.login.password)
  expect(password.getAttribute('aria-invalid')).toBe('true')
  expect((password as HTMLInputElement).value).toBe('')
  await waitFor(() => expect(document.activeElement).toBe(password))
  expect(
    password.closest('form')?.querySelector('[role="status"], [role="alert"]'),
  ).toBeNull()
})

test('[web-client/R29-S3] The login button shows its busy label while the request runs and its idle label after a failure', async () => {
  // given a login request that is held
  let release: (response: Response) => void = () => undefined
  backend({
    'auth/login': () =>
      new Promise<Response>((resolve) => {
        release = resolve
      }),
  })
  open('/login')
  const idle = await screen.findByRole<HTMLButtonElement>('button', {
    name: en.login.submit,
  })
  expect(idle.disabled).toBe(false)
  expect(idle.getAttribute('aria-busy')).toBeNull()

  // when the form is submitted
  await submitLogin()

  // then the same button is found by its busy label, disabled and marked busy
  const busy = await screen.findByRole<HTMLButtonElement>('button', {
    name: en.login.submitting,
  })
  expect(busy).toBe(idle)
  expect(busy.disabled).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(screen.queryByRole('button', { name: en.login.submit })).toBeNull()

  // and when the request fails it is found by its idle label again
  release(problem(401, 'INVALID_CREDENTIALS'))
  expect(await screen.findByText(en.errors.INVALID_CREDENTIALS)).toBeTruthy()
  const again = screen.getByRole<HTMLButtonElement>('button', {
    name: en.login.submit,
  })
  expect(again.disabled).toBe(false)
  expect(again.getAttribute('aria-busy')).toBeNull()
})

test('[web-client/R29-S7] Starting a login announces nothing and moves no focus, and a field error then takes the focus', async () => {
  // given a login request that is held, submitted from the password field
  let release: (response: Response) => void = () => undefined
  backend({
    'auth/login': () =>
      new Promise<Response>((resolve) => {
        release = resolve
      }),
  })
  open('/login')
  fireEvent.change(await screen.findByLabelText(en.login.email), {
    target: { value: 'a@example.com' },
  })
  const password = screen.getByLabelText<HTMLInputElement>(en.login.password)
  fireEvent.change(password, { target: { value: 'secret-pass' } })
  password.focus()
  const announcers = () =>
    document.querySelectorAll('[role="status"],[role="alert"],[aria-live]')
  const before = announcers().length

  // when the form is submitted
  fireEvent.submit(password.closest('form')!)
  await waitFor(() => expect(loginCalls()).toHaveLength(1))
  await screen.findByRole('button', { name: en.login.submitting })

  // then nothing was announced and the focus is where it was
  expect(announcers()).toHaveLength(before)
  expect(document.activeElement).toBe(password)

  // and a failure with a field error moves the focus to that field
  release(
    problem(400, 'VALIDATION_FAILED', [
      { field: 'password', code: 'REQUIRED' },
    ]),
  )
  expect(await screen.findByText(en.fieldErrors.REQUIRED)).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(password))
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: en.login.submit })
      .disabled,
  ).toBe(false)
})
