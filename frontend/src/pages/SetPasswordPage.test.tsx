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
import en from '../i18n/en.json'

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

function teacher() {
  return new Response(
    JSON.stringify({
      id: '1',
      name: 'Tina Teacher',
      email: 't@example.com',
      role: 'TEACHER',
      timeZone: 'UTC',
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

// Answers /api/me as anonymous and the password-link request with `linkAnswer`.
function backend(linkAnswer: () => Response) {
  fetchMock.mockImplementation((url: string) =>
    Promise.resolve(
      url.endsWith('/password-links')
        ? linkAnswer()
        : problem(401, 'UNAUTHENTICATED'),
    ),
  )
}

function linkCalls() {
  return fetchMock.mock.calls.filter(([url]) =>
    String(url).endsWith('/password-links'),
  )
}

function open(hash: string, strict = false) {
  window.history.replaceState(null, '', `/set-password${hash}`)
  const app = (
    <MemoryRouter initialEntries={['/set-password']}>
      <App />
    </MemoryRouter>
  )
  return render(strict ? <StrictMode>{app}</StrictMode> : app)
}

async function submit(first: string, second = first) {
  fireEvent.change(await screen.findByLabelText(en.setPassword.password), {
    target: { value: first },
  })
  fireEvent.change(screen.getByLabelText(en.setPassword.confirm), {
    target: { value: second },
  })
  fireEvent.click(screen.getByRole('button', { name: en.setPassword.submit }))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

test('[web-auth/R5-S2] Token is removed from the address bar', async () => {
  // given
  backend(teacher)

  // when
  open('#token=abc', true)

  // then
  expect(window.location.pathname).toBe('/set-password')
  expect(window.location.hash).toBe('')
  await submit('long-enough-1')
  await waitFor(() => expect(linkCalls()).toHaveLength(1))
  const body = JSON.parse(String(linkCalls()[0][1].body)) as { token: string }
  expect(body.token).toBe('abc')
})

test('[web-auth/R5-S3] Passwords that differ are not sent', async () => {
  // given
  backend(teacher)
  open('#token=abc')

  // when
  await submit('long-enough-1', 'long-enough-2')

  // then
  expect(await screen.findByText(en.password.mismatch)).toBeTruthy()
  expect(linkCalls()).toHaveLength(0)
  const id = (
    screen.getByLabelText(en.setPassword.confirm) as HTMLElement
  ).getAttribute('aria-describedby')
  expect(document.getElementById(id ?? '')?.textContent).toBe(
    en.password.mismatch,
  )
})

test('[web-auth/R5-S4] A short password is not sent', async () => {
  // given
  backend(teacher)
  open('#token=abc')

  // when
  await submit('1234567')

  // then
  expect(await screen.findByText(en.password.tooShort)).toBeTruthy()
  expect(linkCalls()).toHaveLength(0)
  const id = (
    screen.getByLabelText(en.setPassword.password) as HTMLElement
  ).getAttribute('aria-describedby')
  expect(document.getElementById(id ?? '')?.textContent).toBe(
    en.password.tooShort,
  )
})

test('[web-auth/R5-S5] A used, expired or replaced link shows a clear message', async () => {
  // given
  backend(() => problem(410, 'LINK_INVALID'))
  open('#token=abc')

  // when
  await submit('long-enough-1')

  // then
  expect(await screen.findByText(en.errors.LINK_INVALID)).toBeTruthy()
})

test('[web-auth/R5-S6] A link without a token', async () => {
  // given
  backend(teacher)

  // when
  open('')

  // then
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.setPassword.incompleteLink)
  const heading = screen.getByRole('heading', { name: en.setPassword.title })
  expect(
    heading.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(screen.queryByLabelText(en.setPassword.password)).toBeNull()
  expect(
    screen.queryByRole('button', { name: en.setPassword.submit }),
  ).toBeNull()
})

test('[web-client/R31-S3] A rejected password link shows an alert in its form', async () => {
  // given
  backend(() => problem(400, 'LINK_INVALID'))
  open('#token=abc')

  // when
  await submit('long-enough-1')

  // then
  const form = screen.getByLabelText(en.setPassword.password).closest('form')!
  expect((await within(form).findByRole('alert')).textContent).toBe(
    en.errors.LINK_INVALID,
  )
})

test('[web-auth/R5-S7] Link for a deactivated account', async () => {
  // given
  backend(() => problem(401, 'ACCOUNT_DEACTIVATED'))
  open('#token=abc')

  // when
  await submit('long-enough-1')

  // then
  expect(await screen.findByText(en.errors.ACCOUNT_DEACTIVATED)).toBeTruthy()
})

test('[web-auth/R5-S8] A password over 72 bytes is not sent', async () => {
  // given
  backend(teacher)
  open('#token=abc')

  // when
  await submit('я'.repeat(40))

  // then
  expect(await screen.findByText(en.password.tooLong)).toBeTruthy()
  expect(linkCalls()).toHaveLength(0)
  const id = (
    screen.getByLabelText(en.setPassword.password) as HTMLElement
  ).getAttribute('aria-describedby')
  expect(document.getElementById(id ?? '')?.textContent).toBe(
    en.password.tooLong,
  )
})

test('[web-auth/R5-S9] A link used at the same moment elsewhere', async () => {
  // given
  backend(() => problem(409, 'LINK_CONFLICT'))
  open('#token=abc')

  // when
  await submit('long-enough-1')

  // then
  expect(await screen.findByText(en.errors.LINK_CONFLICT)).toBeTruthy()
  const button = screen.getByRole('button', { name: en.setPassword.submit })
  await waitFor(() => expect(button).toHaveProperty('disabled', false))
  fireEvent.click(button)
  await waitFor(() => expect(linkCalls()).toHaveLength(2))
})

test('[web-client/R17-S2] The set-password page places a password error under the new password', async () => {
  // given
  backend(() =>
    problem(400, 'VALIDATION_FAILED', [
      { field: 'password', code: 'TOO_SHORT' },
    ]),
  )
  open('#token=abc')

  // when
  await submit('long-enough-1')

  // then
  expect(await screen.findByText(en.fieldErrors.TOO_SHORT)).toBeTruthy()
  const field = screen.getByLabelText(en.setPassword.password)
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(
    document.getElementById(field.getAttribute('aria-describedby') ?? '')
      ?.textContent,
  ).toBe(en.fieldErrors.TOO_SHORT)
  expect(
    screen.getByLabelText(en.setPassword.confirm).getAttribute('aria-invalid'),
  ).not.toBe('true')
  await waitFor(() => expect(document.activeElement).toBe(field))
  expect(
    field.closest('form')?.querySelector('[role="status"], [role="alert"]'),
  ).toBeNull()
})

test('[web-client/R17-S4] The set-password page keeps its form-level message when the token has an error', async () => {
  // given
  backend(() =>
    problem(400, 'VALIDATION_FAILED', [
      { field: 'password', code: 'TOO_SHORT' },
      { field: 'token', code: 'TOO_LONG' },
    ]),
  )
  open('#token=abc')

  // when
  await submit('long-enough-1')

  // then
  expect(await screen.findByText(en.errors.VALIDATION_FAILED)).toBeTruthy()
  expect(screen.queryByText(en.fieldErrors.TOO_SHORT)).toBeNull()
  expect(
    screen.getByLabelText(en.setPassword.password).getAttribute('aria-invalid'),
  ).not.toBe('true')
})

test.each([
  ['new password', en.setPassword.password],
  ['repeat', en.setPassword.confirm],
])(
  '[web-client/R18-S2] Editing the %s field removes the set-password form-level message',
  async (_name, label) => {
    // given
    backend(() => problem(409, 'LINK_CONFLICT'))
    open('#token=abc')
    await submit('long-enough-1')
    expect(await screen.findByText(en.errors.LINK_CONFLICT)).toBeTruthy()

    // when
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: 'long-enough-2' },
    })

    // then
    expect(screen.queryByText(en.errors.LINK_CONFLICT)).toBeNull()
    for (const [field, value] of [
      [
        en.setPassword.password,
        label === en.setPassword.password ? 'long-enough-2' : 'long-enough-1',
      ],
      [
        en.setPassword.confirm,
        label === en.setPassword.confirm ? 'long-enough-2' : 'long-enough-1',
      ],
    ]) {
      expect((screen.getByLabelText(field) as HTMLInputElement).value).toBe(
        value,
      )
    }
  },
)

test('[web-client/R29-S3] The set-password button shows its busy label while the request runs and its idle label after a failure', async () => {
  // given a password-link request that is held
  let release: (response: Response) => void = () => undefined
  fetchMock.mockImplementation((url: string) =>
    url.endsWith('/password-links')
      ? new Promise<Response>((resolve) => {
          release = resolve
        })
      : Promise.resolve(problem(401, 'UNAUTHENTICATED')),
  )
  open('#token=abc')
  const idle = await screen.findByRole<HTMLButtonElement>('button', {
    name: en.setPassword.submit,
  })

  // when the form is submitted
  await submit('long-enough-1')

  // then the same button is found by its busy label, disabled and marked busy
  const busy = await screen.findByRole<HTMLButtonElement>('button', {
    name: en.setPassword.submitting,
  })
  expect(busy).toBe(idle)
  expect(busy.disabled).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')

  // and when the request fails it is found by its idle label again
  release(problem(410, 'LINK_INVALID'))
  expect(await screen.findByText(en.errors.LINK_INVALID)).toBeTruthy()
  const again = screen.getByRole<HTMLButtonElement>('button', {
    name: en.setPassword.submit,
  })
  expect(again.disabled).toBe(false)
  expect(again.getAttribute('aria-busy')).toBeNull()
})
