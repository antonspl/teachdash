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
import { waitForFocus } from '../test-focus'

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

// A form banner sits inside the form, before the submit.
function expectAboveSubmit(banner: HTMLElement) {
  const submit = form.submit()
  expect(banner.closest('form')).toBe(submit.closest('form'))
  expect(
    banner.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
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
  // given: the session load that follows the join is held
  const me = held()
  let holding = true
  backend({
    me: () => {
      if (!world.session) return problem(401, 'UNAUTHENTICATED')
      if (!holding) return person(world.session)
      holding = false
      return me.gate
    },
  })
  const view = open()
  await fill()
  // every text added to the page from now on, so a view that flashed is caught
  const added: string[] = []
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => added.push(node.textContent ?? ''))
    }
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  })

  // when
  fireEvent.click(form.submit())

  // then, while the session load is held, no signed-in student view
  await waitFor(() => expect(calls('me')).toHaveLength(2))
  expect(screen.queryByText(/You are signed in as/)).toBeNull()
  expect(screen.queryByRole('button', { name: /^Join / })).toBeNull()

  // when the session load answers
  me.release(person('STUDENT'))

  // then
  expect(
    await screen.findByText(en.join.joined.replace('{{teacher}}', 'Мария')),
  ).toBeTruthy()
  observer.disconnect()
  expect(added.some((text) => text.includes('You are signed in as'))).toBe(
    false,
  )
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
    // the full-width variant of web-client R27 (decision 29); widths in e2e/joinFrame.spec.ts
    expect(
      screen.getByRole('button', { name: text.join.submit }).className,
    ).toContain('fullWidth')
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
  expectAboveSubmit(banner)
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
  // and the pressed submit is gone: focus is on the title
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: en.join.title }),
    ),
  )
})

test('[web-auth/R7-S11] A failed check can be retried', async () => {
  const failures: Array<[() => Promise<Response> | Response, string]> = [
    [() => Promise.reject(new TypeError('Failed to fetch')), en.errors.generic],
    [() => problem(429, 'RATE_LIMITED'), en.errors.RATE_LIMITED],
    [() => problem(500, 'INTERNAL_ERROR'), en.errors.INTERNAL_ERROR],
  ]
  const title = () => screen.getByRole('heading', { name: en.join.title })
  for (const [index, [fail, message]] of failures.entries()) {
    // given, in the first run a check that fails twice
    let failing = index === 0 ? 2 : 1
    backend({
      'join-links/preview': () =>
        failing-- > 0 ? (fail() as Response) : json({ teacherName: 'Мария' }),
    })
    const view = open()

    // then
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(message)
    expect(screen.queryByRole('textbox')).toBeNull()
    const retry = screen.getByRole('button', { name: en.ui.tryAgain })
    expect(retry.className).toContain('secondary')

    if (index === 0) {
      // when Try again is pressed and the check fails again
      fireEvent.click(retry)

      // then the new alert and Try again, and focus is on the title
      await waitFor(() => expect(calls('join-links/preview')).toHaveLength(2))
      expect((await screen.findByRole('alert')).textContent).toContain(message)
      await waitForFocus(() => title())
    }

    // when
    fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

    // then the form, and focus is on the title, not on the page
    await waitForForm()
    expect(calls('join-links/preview')).toHaveLength(index === 0 ? 3 : 2)
    expect(document.activeElement).toBe(title())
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
    expectAboveSubmit(alert)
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

    // then the form, and focus is on the title, not on the page
    await waitForForm()
    expect(calls('join-links/preview')).toHaveLength(1)
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: en.join.title }),
    )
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

test('[web-auth/R7-S16] The same for a signed-in student: the retry opens the cabinet', async () => {
  // given a signed-in student; the join answers 200 and the session load that follows fails
  let meFails = false
  backend(
    {
      me: () => (meFails ? problem(500, 'INTERNAL_ERROR') : person('STUDENT')),
      'join-links/join': () => {
        meFails = true
        return json({ teacherId: '2' })
      },
    },
    'STUDENT',
  )
  open()

  // when
  fireEvent.click(await screen.findByRole('button', { name: joinButton() }))

  // then
  expect(await screen.findByText(en.startup.error)).toBeTruthy()
  expect(screen.queryByRole('button', { name: joinButton() })).toBeNull()

  // when the backend recovers
  meFails = false
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

  // then the cabinet with the status, not the Join button again, and no second request
  expect(
    await screen.findByText(en.join.joined.replace('{{teacher}}', 'Мария')),
  ).toBeTruthy()
  expect(
    screen.getByRole('heading', { level: 1, name: en.cabinet.student }),
  ).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(1)
  expect(calls('join-links/preview')).toHaveLength(1)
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

const joinButton = (copy = en) =>
  copy.join.joinButton.replace('{{teacher}}', 'Мария')

test('[web-auth/R8-S1] A signed-in student joins only by pressing the button', async () => {
  // given a signed-in student with no teacher and a held join
  const join = held()
  backend({ 'join-links/join': () => join.gate }, 'STUDENT')
  open()

  // when the page is shown
  const button = await screen.findByRole('button', { name: joinButton() })

  // then the title, the signed-in line and the button, no form and no join yet
  expect(screen.getByRole('heading', { name: en.join.title })).toBeTruthy()
  expect(
    screen.getByText(en.join.signedInAs.replace('{{name}}', 'Anna')),
  ).toBeTruthy()
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.queryByLabelText(en.join.password)).toBeNull()
  expect(calls('join-links/join')).toHaveLength(0)

  // when the button is pressed, twice
  fireEvent.click(button)

  // then it is busy and disabled while the request runs
  const busy = await screen.findByRole('button', { name: en.join.joining })
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect((busy as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(busy)

  // when the join answers 200
  join.release(json({ teacherId: '2' }))

  // then exactly one join with the token only, and the cabinet with the status
  expect(
    await screen.findByText(en.join.joined.replace('{{teacher}}', 'Мария')),
  ).toBeTruthy()
  expect(
    screen.getByRole('heading', { level: 1, name: en.cabinet.student }),
  ).toBeTruthy()
  expect(calls('join-links/join')).toHaveLength(1)
  expect(bodyOf(calls('join-links/join')[0])).toEqual({ token: 'abc' })
  expect(calls('join-links/preview')).toHaveLength(1)
  cleanup()

  // given the same in Russian
  await setUiLanguage('ru')
  const ruJoin = held()
  backend({ 'join-links/join': () => ruJoin.gate }, 'STUDENT')
  open()

  // when
  fireEvent.click(await screen.findByRole('button', { name: joinButton(ru) }))

  // then
  const ruBusy = await screen.findByRole('button', { name: ru.join.joining })
  expect(ruBusy.getAttribute('aria-busy')).toBe('true')
  ruJoin.release(json({ teacherId: '2' }))
  expect(
    await screen.findByText(ru.join.joined.replace('{{teacher}}', 'Мария')),
  ).toBeTruthy()
})

test('[web-auth/R8-S2] A student already with this teacher', async () => {
  // given
  backend(
    { 'join-links/join': () => problem(409, 'ALREADY_ENROLLED') },
    'STUDENT',
  )
  open()

  // when
  fireEvent.click(await screen.findByRole('button', { name: joinButton() }))

  // then the button gives way to a neutral status and the cabinet link
  const status = await screen.findByRole('status')
  expect(status.textContent).toBe(
    en.join.alreadyEnrolled.replace('{{teacher}}', 'Мария'),
  )
  expect(screen.queryByRole('button', { name: joinButton() })).toBeNull()
  const link = screen.getByRole('link', { name: en.join.cabinet })
  expect(link.getAttribute('href')).toBe('/student')
  expect(
    status.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()

  // and focus is on the page title
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: en.join.title }),
    ),
  )
})

test('[web-auth/R8-S3] A student with another teacher', async () => {
  // given
  backend(
    { 'join-links/join': () => problem(409, 'STUDENT_EXISTS') },
    'STUDENT',
  )
  open()

  // when
  fireEvent.click(await screen.findByRole('button', { name: joinButton() }))

  // then a danger alert of the join page and the cabinet link
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.join.studentExists)
  expect(alert.textContent).not.toBe(en.errors.STUDENT_EXISTS)
  expect(screen.queryByText(en.errors.ALREADY_ENROLLED)).toBeNull()
  expect(screen.queryByRole('button', { name: joinButton() })).toBeNull()
  const link = screen.getByRole('link', { name: en.join.cabinet })
  expect(link.getAttribute('href')).toBe('/student')
  expect(
    alert.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()

  // and focus is on the page title
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: en.join.title }),
    ),
  )
})

test('[web-auth/R8-S4] A link that does not work for a student', async () => {
  const runs: Array<Record<string, Handler>> = [
    { 'join-links/preview': () => problem(410, 'LINK_INVALID') },
    { 'join-links/join': () => problem(410, 'LINK_INVALID') },
  ]
  for (const [index, custom] of runs.entries()) {
    // given a signed-in student with no teacher
    backend(custom, 'STUDENT')
    const view = open()

    // when the preview answers 410, or the join does after the press
    if (index === 1) {
      fireEvent.click(await screen.findByRole('button', { name: joinButton() }))
    }

    // then the invalid banner and the cabinet link, no button and no Sign in link
    expect((await screen.findByRole('alert')).textContent).toBe(
      en.errors.LINK_INVALID,
    )
    expect(screen.queryByRole('button', { name: joinButton() })).toBeNull()
    expect(screen.queryByRole('link', { name: en.join.signIn })).toBeNull()
    expect(
      screen.getByRole('link', { name: en.join.cabinet }).getAttribute('href'),
    ).toBe('/student')
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-auth/R8-S5] A failed join of a signed-in student can be repeated', async () => {
  const runs = [
    { status: 429, code: 'RATE_LIMITED', text: en.errors.RATE_LIMITED },
    { status: 500, code: 'INTERNAL_ERROR', text: en.errors.INTERNAL_ERROR },
  ]
  for (const run of runs) {
    // given a join that fails
    backend(
      { 'join-links/join': () => problem(run.status, run.code) },
      'STUDENT',
    )
    const view = open()

    // when the student presses the button
    fireEvent.click(await screen.findByRole('button', { name: joinButton() }))

    // then a danger alert above the button, which is enabled again
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(run.text)
    const button = await screen.findByRole('button', { name: joinButton() })
    expect((button as HTMLButtonElement).disabled).toBe(false)
    expect(
      alert.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // when it is pressed again, then a new request is sent
    fireEvent.click(button)
    await waitFor(() => expect(calls('join-links/join')).toHaveLength(2))
    view.unmount()
    fetchMock.mockReset()
  }

  // given a failed preview
  let failing = true
  backend(
    {
      'join-links/preview': () =>
        failing ? problem(429, 'RATE_LIMITED') : json({ teacherName: 'Мария' }),
    },
    'STUDENT',
  )
  open()

  // then the alert and Try again of R7-S11, no button
  expect((await screen.findByRole('alert')).textContent).toBe(
    en.errors.RATE_LIMITED,
  )
  expect(screen.queryByRole('button', { name: joinButton() })).toBeNull()

  // when Try again is pressed and the check answers
  failing = false
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))

  // then the button follows, and focus is on the title
  expect(await screen.findByRole('button', { name: joinButton() })).toBeTruthy()
  await waitForFocus(() => screen.getByRole('heading', { name: en.join.title }))
})

test('[web-auth/R8-S6] A teacher or admin on the join page', async () => {
  for (const [role, cabinet] of [
    ['TEACHER', '/teacher'],
    ['ADMIN', '/admin'],
  ] as const) {
    for (const [language, copy] of [
      ['en', en],
      ['ru', ru],
    ] as const) {
      // given
      await setUiLanguage(language)
      backend({}, role)

      // when the page is shown
      const view = open()

      // then the title, the neutral staff status and the person's own cabinet link
      expect(
        await screen.findByRole('heading', { name: copy.join.title }),
      ).toBeTruthy()
      expect((await screen.findByRole('status')).textContent).toBe(
        copy.join.staff,
      )
      const link = screen.getByRole('link', { name: copy.join.cabinet })
      expect(link.getAttribute('href')).toBe(cabinet)

      // and no form, no button (so no Log out) and no preview or join request
      expect(screen.queryByRole('textbox')).toBeNull()
      expect(screen.queryAllByRole('button')).toHaveLength(0)
      expect(calls('join-links/preview')).toHaveLength(0)
      expect(calls('join-links/join')).toHaveLength(0)
      view.unmount()
      fetchMock.mockReset()
    }
  }

  // and with no token the incomplete-link message of R7-S3 instead
  await setUiLanguage('en')
  backend({}, 'ADMIN')
  open('/join')
  expect(await screen.findByText(en.join.linkIncomplete)).toBeTruthy()
  expect(screen.queryByText(en.join.staff)).toBeNull()
  expect(
    screen.getByRole('link', { name: en.join.cabinet }).getAttribute('href'),
  ).toBe('/admin')
})
