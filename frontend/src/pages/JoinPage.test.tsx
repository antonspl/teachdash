import { StrictMode } from 'react'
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
import '../i18n'
import { App } from '../App'
import { setUiLanguage } from '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { defaultTimeZone } from '../timeZones'

const fetchMock = vi.fn()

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

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function person(role: string, name = 'Anna') {
  return json({
    id: '1',
    name,
    email: 'anna@example.com',
    role,
    timeZone: 'UTC',
    nativeLanguage: role === 'ADMIN' ? undefined : 'en',
  })
}

type Handler = (init: RequestInit) => Response | Promise<Response>

// A visitor is anonymous until `session` is set. `join` sets it unless it is told not to.
const world: { session?: string } = {}
let routes: Record<string, Handler> = {}

function backend(custom: Record<string, Handler> = {}, session?: string) {
  world.session = session
  routes = {
    me: () =>
      world.session ? person(world.session) : problem(401, 'UNAUTHENTICATED'),
    languages: () =>
      json([
        { code: 'en', content: false },
        { code: 'ru', content: false },
      ]),
    'join-links/preview': () => json({ teacherName: 'Мария' }),
    'join-links/join': () => {
      world.session = 'STUDENT'
      return json({ id: '1' }, 201)
    },
    ...custom,
  }
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    const path = String(url).replace('/api/', '').split('?')[0]
    const handler = routes[path]
    return Promise.resolve(handler ? handler(init) : problem(404, 'NOT_FOUND'))
  })
}

function calls(path: string) {
  return fetchMock.mock.calls.filter(
    ([url]) => String(url).replace('/api/', '').split('?')[0] === path,
  )
}

function bodyOf(call: unknown[]) {
  return JSON.parse(String((call[1] as RequestInit).body)) as Record<
    string,
    string
  >
}

function open(path = '/join#token=abc', strict = false) {
  window.history.replaceState(null, '', path)
  const app = (
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  )
  return render(strict ? <StrictMode>{app}</StrictMode> : app)
}

function held() {
  let release: (response: Response) => void = () => undefined
  const gate = new Promise<Response>((resolve) => {
    release = resolve
  })
  return { gate, release }
}

const form = {
  name: () => screen.getByLabelText(en.join.name),
  email: () => screen.getByLabelText(en.join.email),
  zone: () => screen.getByLabelText(en.join.timeZone) as HTMLSelectElement,
  language: () =>
    screen.getByLabelText(en.join.nativeLanguage) as HTMLSelectElement,
  password: () => screen.getByLabelText(en.join.password),
  confirm: () => screen.getByLabelText(en.join.confirm),
  submit: () => screen.getByRole('button', { name: en.join.submit }),
}

async function waitForForm(listed = true) {
  await screen.findByLabelText(en.join.name)
  // the language list has arrived once an option beyond the placeholder exists
  if (listed) {
    await waitFor(() =>
      expect(form.language().options.length).toBeGreaterThan(1),
    )
  }
}

function type(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } })
}

async function fill(options: { language?: string; password?: string } = {}) {
  await waitForForm(options.language !== '')
  type(form.name(), 'Anna Student')
  type(form.email(), 'Anna@Example.com')
  if (options.language !== '') {
    type(form.language(), options.language ?? 'en')
  }
  const password = options.password ?? 'student-pass-1'
  type(form.password(), password)
  type(form.confirm(), password)
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
  await setUiLanguage('en')
})

test('[web-auth/R7-S1] A visitor joins and lands in the student cabinet', async () => {
  // given
  backend()
  const view = open()
  await fill()

  // when
  fireEvent.click(form.submit())

  // then
  expect(
    await screen.findByText(en.join.joined.replace('{{teacher}}', 'Мария')),
  ).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(1)
  expect(calls('join-links/preview')).toHaveLength(1)
  expect(bodyOf(calls('join-links/join')[0])).toEqual({
    token: 'abc',
    name: 'Anna Student',
    email: 'Anna@Example.com',
    timeZone: defaultTimeZone(),
    nativeLanguage: 'en',
    password: 'student-pass-1',
  })
  expect(screen.queryByText(/You are signed in as/)).toBeNull()
  expect(window.location.pathname).toBe('/join')
  // gone after a reload
  view.unmount()
  open('/student')
  await screen.findByRole('heading', { level: 1 })
  expect(screen.queryByText(/You joined/)).toBeNull()
})

test('[web-auth/R7-S2] The token stays in the address bar', async () => {
  // given
  backend()

  // when
  const view = open('/join#token=abc', true)
  await waitForForm()

  // then
  expect(window.location.hash).toBe('#token=abc')
  expect(calls('join-links/preview').length).toBeGreaterThan(0)
  for (const call of calls('join-links/preview')) {
    expect(bodyOf(call)).toEqual({ token: 'abc' })
  }

  // when the page is loaded again
  view.unmount()
  fetchMock.mockClear()
  open('/join#token=abc', true)
  await waitForForm()

  // then
  expect(window.location.hash).toBe('#token=abc')
  expect(bodyOf(calls('join-links/preview')[0])).toEqual({ token: 'abc' })
})

test('[web-auth/R7-S3] A link without a token', async () => {
  for (const path of ['/join', '/join#token=']) {
    // given a visitor
    backend()
    const view = open(path)

    // then
    expect(
      await screen.findByRole('heading', { name: en.join.title }),
    ).toBeTruthy()
    expect(await screen.findByText(en.join.linkIncomplete)).toBeTruthy()
    expect(
      screen.getByRole('link', { name: en.join.signIn }).getAttribute('href'),
    ).toBe('/login')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(calls('join-links/preview')).toHaveLength(0)
    view.unmount()
    fetchMock.mockReset()
  }

  // given a signed-in teacher
  backend({}, 'TEACHER')
  open('/join')

  // then
  expect(await screen.findByText(en.join.linkIncomplete)).toBeTruthy()
  expect(
    screen.getByRole('link', { name: en.join.cabinet }).getAttribute('href'),
  ).toBe('/teacher')
  expect(screen.queryByRole('link', { name: en.join.signIn })).toBeNull()
  expect(screen.queryByText(en.join.staff)).toBeNull()
  expect(calls('join-links/preview')).toHaveLength(0)
  expect(calls('join-links/join')).toHaveLength(0)
})

test('[web-auth/R7-S4] The check waits for the session check', async () => {
  // given
  const me = held()
  backend({ me: () => problem(401, 'UNAUTHENTICATED') })
  fetchMock.mockImplementationOnce(() => me.gate)

  // when
  open()

  // then
  expect(screen.getByRole('heading', { name: en.join.title })).toBeTruthy()
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(calls('join-links/preview')).toHaveLength(0)

  // when the session check ends
  me.release(problem(401, 'UNAUTHENTICATED'))

  // then
  await waitForForm()
  expect(calls('join-links/preview')).toHaveLength(1)
})

test('[web-auth/R7-S5] The form and its native-language hint', async () => {
  for (const [code, text] of [
    ['en', en],
    ['ru', ru],
  ] as const) {
    // given
    backend()
    await setUiLanguage(code)
    const view = open()

    // when
    await screen.findByLabelText(text.join.name)

    // then
    expect(screen.getByRole('heading', { name: text.join.title })).toBeTruthy()
    expect(
      screen.getByText(text.join.intro.replace('{{teacher}}', 'Мария')),
    ).toBeTruthy()
    const labels = [
      text.join.name,
      text.join.email,
      text.join.timeZone,
      text.join.nativeLanguage,
      text.join.password,
      text.join.confirm,
    ]
    const controls = labels.map((label) => screen.getByLabelText(label))
    const all = Array.from(
      document.querySelectorAll('main input, main select'),
    ).filter((element) => (element as HTMLInputElement).type !== 'hidden')
    expect(all).toEqual(controls)
    const zone = controls[2] as HTMLSelectElement
    const language = controls[3] as HTMLSelectElement
    expect(zone.value).toBe(defaultTimeZone())
    expect(language.value).toBe('')
    expect(language.selectedOptions[0].textContent).toBe(text.languages.choose)
    const hint = document.getElementById(
      language.getAttribute('aria-describedby') ?? '',
    )
    expect(hint?.textContent).toBe(text.join.languageHint)
    expect(controls[4].getAttribute('autocomplete')).toBe('new-password')
    expect(controls[5].getAttribute('autocomplete')).toBe('new-password')
    expect(screen.getByRole('button', { name: text.join.submit })).toBeTruthy()
    view.unmount()
  }
})

test('[web-auth/R7-S6] No language chosen sends nothing', async () => {
  // given
  backend()
  open()
  await fill({ language: '' })

  // when
  fireEvent.click(form.submit())

  // then
  expect(await screen.findByText(en.languages.required)).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(0)
  expect(document.activeElement).toBe(form.language())
})

test('[web-auth/R7-S7] Password checks are those of set-password', async () => {
  // given
  backend()
  open()
  await fill()

  // when a pair that differs
  type(form.password(), 'abc')
  type(form.confirm(), 'abd')
  fireEvent.click(form.submit())

  // then
  expect(await screen.findByText(en.password.tooShort)).toBeTruthy()
  expect(screen.getByText(en.password.mismatch)).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(0)
  expect(form.submit().hasAttribute('disabled')).toBe(false)

  // when the password is too long in bytes
  const long = 'ж'.repeat(40)
  type(form.password(), long)
  type(form.confirm(), long)
  fireEvent.click(form.submit())

  // then
  expect(await screen.findByText(en.password.tooLong)).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(0)
  expect(form.submit().hasAttribute('disabled')).toBe(false)
})

test('[web-auth/R7-S8] A field the backend rejects is marked', async () => {
  // given
  backend({
    'join-links/join': () =>
      problem(400, 'VALIDATION_FAILED', [
        { field: 'email', code: 'INVALID_FORMAT' },
        { field: 'name', code: 'REQUIRED' },
      ]),
  })
  open()
  await fill()

  // when
  fireEvent.click(form.submit())

  // then
  expect(await screen.findByText(en.fieldErrors.REQUIRED)).toBeTruthy()
  expect(screen.getByText(en.fieldErrors.INVALID_FORMAT)).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(form.name()))
  expect((form.name() as HTMLInputElement).value).toBe('Anna Student')
  expect((form.email() as HTMLInputElement).value).toBe('Anna@Example.com')
  expect(screen.queryByRole('alert')).toBeNull()
})

test('[web-auth/R7-S9] An email that has an account', async () => {
  // given
  backend({ 'join-links/join': () => problem(409, 'EMAIL_TAKEN') })
  open()
  await fill()

  // when
  fireEvent.click(form.submit())

  // then
  const banner = await screen.findByRole('alert')
  expect(banner.textContent).toContain(
    en.join.emailTaken.replace('{{teacher}}', 'Мария'),
  )
  expect(
    within(banner)
      .getByRole('link', { name: en.join.signIn })
      .getAttribute('href'),
  ).toBe('/login')
  await waitFor(() => expect(document.activeElement).toBe(form.email()))
  expect(form.email().getAttribute('aria-invalid')).toBe('true')
  expect(form.email().getAttribute('aria-describedby')).toBe(banner.id)
  expect((form.name() as HTMLInputElement).value).toBe('Anna Student')
  expect((form.email() as HTMLInputElement).value).toBe('Anna@Example.com')
})

test('[web-auth/R7-S10] An invalid, used or replaced link', async () => {
  // given a preview that answers 410
  backend({ 'join-links/preview': () => problem(410, 'LINK_INVALID') })
  const view = open()

  // then
  expect(await screen.findByText(en.errors.LINK_INVALID)).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toContain(
    en.errors.LINK_INVALID,
  )
  expect(screen.getByRole('heading', { name: en.join.title })).toBeTruthy()
  expect(screen.getByRole('link', { name: en.join.signIn })).toBeTruthy()
  expect(screen.queryByRole('textbox')).toBeNull()
  view.unmount()

  // given a join that answers 410
  backend({ 'join-links/join': () => problem(410, 'LINK_INVALID') })
  open()
  await fill()

  // when
  fireEvent.click(form.submit())

  // then
  expect(await screen.findByText(en.errors.LINK_INVALID)).toBeTruthy()
  expect(screen.getByRole('heading', { name: en.join.title })).toBeTruthy()
  expect(screen.getByRole('link', { name: en.join.signIn })).toBeTruthy()
  expect(screen.queryByLabelText(en.join.name)).toBeNull()
})

test('[web-auth/R7-S11] A failed check can be retried', async () => {
  const failures: Array<[() => Promise<Response> | Response, string]> = [
    [() => Promise.reject(new TypeError('Failed to fetch')), en.errors.generic],
    [() => problem(429, 'RATE_LIMITED'), en.errors.RATE_LIMITED],
    [() => problem(500, 'INTERNAL_ERROR'), en.errors.INTERNAL_ERROR],
  ]
  for (const [fail, message] of failures) {
    // given
    let failing = true
    backend({
      'join-links/preview': () =>
        failing ? (fail() as Response) : json({ teacherName: 'Мария' }),
    })
    const view = open()

    // then
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(message)
    expect(screen.queryByRole('textbox')).toBeNull()

    // when
    failing = false
    fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

    // then
    await waitForForm()
    expect(calls('join-links/preview')).toHaveLength(2)
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-auth/R7-S12] A failed join keeps the entered values', async () => {
  for (const [answer, message] of [
    [() => problem(429, 'RATE_LIMITED'), en.errors.RATE_LIMITED],
    [() => problem(500, 'INTERNAL_ERROR'), en.errors.INTERNAL_ERROR],
  ] as const) {
    // given
    backend({ 'join-links/join': answer })
    const view = open()
    await fill()

    // when
    fireEvent.click(form.submit())

    // then
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(message)
    expect((form.name() as HTMLInputElement).value).toBe('Anna Student')
    expect((form.email() as HTMLInputElement).value).toBe('Anna@Example.com')
    expect(form.language().value).toBe('en')
    expect((form.password() as HTMLInputElement).value).toBe('student-pass-1')
    expect(form.submit().hasAttribute('disabled')).toBe(false)

    // when a second submit
    fireEvent.click(form.submit())

    // then
    await waitFor(() => expect(calls('join-links/join')).toHaveLength(2))
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-auth/R7-S13] While the join runs', async () => {
  // given
  const join = held()
  backend({ 'join-links/join': () => join.gate as unknown as Response })
  open()
  await fill()

  // when
  fireEvent.click(form.submit())
  fireEvent.submit(form.name().closest('form') as HTMLFormElement)

  // then
  const busy = await screen.findByRole('button', {
    name: en.join.submitting,
  })
  expect(busy.hasAttribute('disabled')).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(calls('join-links/join')).toHaveLength(1)
  world.session = 'STUDENT'
  join.release(json({ id: '1' }, 201))
  await screen.findByText(en.join.joined.replace('{{teacher}}', 'Мария'))
})

test('[web-auth/R7-S14] A visitor with an account is pointed to Sign in', async () => {
  // given
  backend()
  open()

  // when
  await waitForForm()

  // then
  const line = screen.getByText(en.join.haveAccount, { exact: false })
  const link = within(line).getByRole('link', { name: en.join.signIn })
  expect(link.getAttribute('href')).toBe('/login')
  expect(line.textContent).toBe(`${en.join.haveAccount} ${en.join.signIn}`)
})

test('[web-auth/R7-S15] The session check fails', async () => {
  for (const answer of [
    () => Promise.reject(new TypeError('Failed to fetch')),
    () => problem(500, 'INTERNAL_ERROR'),
  ]) {
    // given
    let failing = true
    backend({
      me: () =>
        failing ? (answer() as Response) : problem(401, 'UNAUTHENTICATED'),
    })
    const view = open()

    // then
    expect(await screen.findByText(en.startup.error)).toBeTruthy()
    expect(screen.getByRole('banner')).toBeTruthy()
    expect(screen.getByRole('heading', { name: en.join.title })).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByText(/Мария/)).toBeNull()
    expect(calls('join-links/preview')).toHaveLength(0)

    // when the backend recovers
    failing = false
    fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

    // then
    await waitForForm()
    expect(calls('join-links/preview')).toHaveLength(1)
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-auth/R7-S16] A join that worked but the session load fails', async () => {
  // given: the join answers 201 and the session load that follows fails
  let meFails = false
  backend({
    me: () =>
      meFails
        ? problem(500, 'INTERNAL_ERROR')
        : world.session
          ? person('STUDENT')
          : problem(401, 'UNAUTHENTICATED'),
    'join-links/join': () => {
      world.session = 'STUDENT'
      meFails = true
      return json({ id: '1' }, 201)
    },
  })
  open()
  await fill()

  // when
  fireEvent.click(form.submit())

  // then
  expect(await screen.findByText(en.startup.error)).toBeTruthy()
  expect(screen.getByRole('heading', { name: en.join.title })).toBeTruthy()
  expect(screen.queryByLabelText(en.join.name)).toBeNull()
  expect(calls('join-links/join')).toHaveLength(1)

  // when the backend recovers
  meFails = false
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

  // then
  expect(
    await screen.findByText(en.join.joined.replace('{{teacher}}', 'Мария')),
  ).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(1)
  expect(screen.queryByLabelText(en.join.name)).toBeNull()
})

test('[web-auth/R7-S17] The language list fails or is slow', async () => {
  // given a held list
  const list = held()
  backend({ languages: () => list.gate as unknown as Response })
  const view = open()

  // when
  const name = await screen.findByLabelText(en.join.name)

  // then only the first option, and the other fields work
  expect(form.language().options).toHaveLength(1)
  type(name, 'Anna')
  expect((name as HTMLInputElement).value).toBe('Anna')
  list.release(json([{ code: 'en', content: false }]))
  await waitFor(() => expect(form.language().options).toHaveLength(2))
  view.unmount()

  // given a failing list
  let failing = true
  backend({
    languages: () =>
      failing
        ? problem(500, 'INTERNAL_ERROR')
        : json([{ code: 'en', content: false }]),
  })
  open()
  await screen.findByText(en.languages.loadFailed)
  await fill({ language: '' })

  // when
  fireEvent.click(form.submit())

  // then
  expect(await screen.findByText(en.languages.required)).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(0)

  // when
  failing = false
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

  // then
  await waitFor(() => expect(form.language().options).toHaveLength(2))
  expect(screen.queryByText(en.languages.loadFailed)).toBeNull()
})
