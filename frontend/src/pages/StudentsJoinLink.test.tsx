import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { App } from '../App'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { waitForFocus } from '../test-focus'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  window.history.pushState({}, '', '/')
  await i18next.changeLanguage('en')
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

const anna = {
  id: '10',
  name: 'Anna Smith',
  email: 'anna@example.com',
  timeZone: 'Europe/Berlin',
  active: true,
  nativeLanguage: 'en',
}

const L1 = {
  link: 'https://teachdash.test/join#token=abc',
  expiresAt: '2026-12-17T14:05:00Z',
}
const L2 = {
  link: 'https://teachdash.test/join#token=def',
  expiresAt: '2026-12-18T09:30:00Z',
}
const NO_LINK = { link: null, expiresAt: null }

const GET_LINK = 'GET teacher/join-link'
const POST_LINK = 'POST teacher/join-link'
const DELETE_LINK = 'DELETE teacher/join-link'

type Handler = () => Response | Promise<Response>

function backend(routes: Record<string, Handler>) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/', '').split('?')[0]}`
    if (key === 'GET me') return Promise.resolve(json(teacherUser))
    if (key === 'GET teacher/students') {
      return Promise.resolve(json({ items: [anna], total: 1 }))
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

// An answer that stays pending until `release()`.
function held(response: () => Response) {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  return { handler: () => gate.then(response), release }
}

function open() {
  return render(
    <MemoryRouter initialEntries={['/teacher/students']}>
      <App />
    </MemoryRouter>,
  )
}

async function toggle(copy: typeof en | typeof ru = en) {
  return (await screen.findByRole('button', {
    name: copy.students.joinLink.open,
  })) as HTMLButtonElement
}

async function openPanel(copy: typeof en | typeof ru = en) {
  const button = await toggle(copy)
  fireEvent.click(button)
  return button
}

const formatter = (code: string, iso: string) =>
  new Intl.DateTimeFormat(code, {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(iso))

test.each([
  ['en', en],
  ['ru', ru],
] as const)(
  '[web-teacher-students/R4-S1] The header button opens and closes the panel (%s)',
  async (code, copy) => {
    // given
    await i18next.changeLanguage(code)
    backend({ [GET_LINK]: () => json(L1) })
    open()

    // when
    const button = await toggle(copy)
    const addStudent = screen.getByRole('button', { name: copy.students.add })

    // then
    expect(
      button.compareDocumentPosition(addStudent) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(button.querySelector('svg')).toBeTruthy()
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.getAttribute('aria-controls')).toBeNull()
    expect(calls(GET_LINK)).toHaveLength(0)
    expect(screen.queryByDisplayValue(L1.link)).toBeNull()

    // when
    fireEvent.click(button)

    // then
    const field = await screen.findByDisplayValue(L1.link)
    expect(calls(GET_LINK)).toHaveLength(1)
    await waitFor(() => expect(button.disabled).toBe(false))
    expect(button.getAttribute('aria-expanded')).toBe('true')
    const panel = document.getElementById(button.getAttribute('aria-controls')!)
    expect(panel?.contains(field)).toBe(true)

    // when
    fireEvent.click(button)

    // then
    expect(screen.queryByDisplayValue(L1.link)).toBeNull()
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button)

    // when it is opened again
    fireEvent.click(button)

    // then each opening sends one request
    await screen.findByDisplayValue(L1.link)
    expect(calls(GET_LINK)).toHaveLength(2)
  },
)

test('[web-teacher-students/R4-S1] "Join link" is quiet and "Add student" is the only primary button', async () => {
  // given
  backend({ [GET_LINK]: () => json(L1) })
  open()

  // when
  const button = await toggle()

  // then
  const primary = screen
    .getAllByRole('button')
    .filter((item) => /primary/.test(item.className))
  expect(primary.map((item) => item.textContent)).toEqual([en.students.add])
  expect(/quiet/.test(button.className)).toBe(true)
})

test('[web-teacher-students/R4-S2] Loading, then no link', async () => {
  // given
  const answer = held(() => json(NO_LINK))
  backend({ [GET_LINK]: answer.handler })
  open()

  // when
  await openPanel()

  // then
  expect(await screen.findByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByText(en.students.joinLink.none)).toBeNull()

  // when
  answer.release()

  // then
  expect(await screen.findByText(en.students.joinLink.none)).toBeTruthy()
  expect(screen.queryByText(en.ui.loading)).toBeNull()
  const create = screen.getByRole('button', {
    name: en.students.joinLink.create,
  })
  expect(/primary/.test(create.className)).toBe(true)
  const panel = create.closest('section')!
  expect(within(panel).getAllByRole('button')).toEqual([create])
})

test('[web-teacher-students/R4-S3] Creating the first link', async () => {
  // given
  const answer = held(() => json(L1))
  backend({ [GET_LINK]: () => json(NO_LINK), [POST_LINK]: answer.handler })
  open()
  await openPanel()
  const create = await screen.findByRole('button', {
    name: en.students.joinLink.create,
  })

  // when
  fireEvent.click(create)

  // then
  const busy = await screen.findByRole('button', {
    name: en.students.joinLink.creating,
  })
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(calls(POST_LINK)).toHaveLength(1)

  // when
  answer.release()

  // then
  const field = await screen.findByDisplayValue(L1.link)
  await waitFor(() => expect(document.activeElement).toBe(field))
  expect(screen.getByLabelText(en.students.joinLink.label)).toBe(field)
  expect((await screen.findByRole('status')).textContent).toBe(
    en.students.joinLink.created,
  )
  expect(calls(POST_LINK)).toHaveLength(1)
})

test.each([
  ['en', en],
  ['ru', ru],
] as const)(
  '[web-teacher-students/R4-S4] An active link is shown as text with its expiry (%s)',
  async (code, copy) => {
    // given
    await i18next.changeLanguage(code)
    backend({ [GET_LINK]: () => json(L1) })
    open()

    // when
    await openPanel(copy)

    // then
    const field = await screen.findByDisplayValue<HTMLInputElement>(L1.link)
    expect(field.readOnly).toBe(true)
    expect(screen.getByLabelText(copy.students.joinLink.label)).toBe(field)
    expect(
      screen
        .queryAllByRole('link')
        .filter((item) => item.textContent?.includes('join#')),
    ).toHaveLength(0)
    const note = copy.students.joinLink.note.replace(
      '{{date}}',
      formatter(code, L1.expiresAt),
    )
    expect(screen.getByText(note)).toBeTruthy()
    const copyButton = screen.getByRole('button', {
      name: copy.issuedLink.copy,
    })
    expect(/primary/.test(copyButton.className)).toBe(true)
    for (const name of [
      copy.students.joinLink.replace,
      copy.students.joinLink.turnOff,
    ]) {
      expect(
        /secondary/.test(screen.getByRole('button', { name }).className),
      ).toBe(true)
    }
    expect(
      screen.queryByRole('button', { name: copy.issuedLink.close }),
    ).toBeNull()
    expect(screen.queryByText(copy.issuedLink.note)).toBeNull()
  },
)

test('[web-teacher-students/R4-S5] An expired or disabled link is shown as no link', async () => {
  // given
  backend({ [GET_LINK]: () => json(NO_LINK) })
  open()

  // when
  await openPanel()

  // then
  expect(await screen.findByText(en.students.joinLink.none)).toBeTruthy()
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.queryByText(/Works until/)).toBeNull()
})

test('[web-teacher-students/R4-S6] Copy puts the link on the clipboard', async () => {
  // given
  backend({ [GET_LINK]: () => json(L1) })
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  open()
  await openPanel()
  await screen.findByDisplayValue(L1.link)

  // when
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))

  // then
  expect((await screen.findByRole('status')).textContent).toBe(
    en.issuedLink.copied,
  )
  expect(writeText).toHaveBeenCalledWith(L1.link)
})

test('[web-teacher-students/R4-S6] A refused clipboard asks to copy by hand', async () => {
  // given
  backend({ [GET_LINK]: () => json(L1) })
  vi.stubGlobal('navigator', {
    clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
  })
  open()
  await openPanel()
  const field = await screen.findByDisplayValue<HTMLInputElement>(L1.link)

  // when
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.copy }))

  // then
  expect(await screen.findByText(en.issuedLink.copyByHand)).toBeTruthy()
  await waitForFocus(() => field)
  expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length)
})

test('[web-teacher-students/R4-S7] Replacing the link needs no confirmation', async () => {
  // given
  const answer = held(() => json(L2))
  backend({ [GET_LINK]: () => json(L1), [POST_LINK]: answer.handler })
  open()
  await openPanel()
  await screen.findByDisplayValue(L1.link)
  expect(screen.getByText(/A replacement stops this link/)).toBeTruthy()
  const replace = screen.getByRole('button', {
    name: en.students.joinLink.replace,
  })

  // when
  fireEvent.click(replace)

  // then
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.querySelector('dialog[open]')).toBeNull()
  const busy = await screen.findByRole('button', {
    name: en.students.joinLink.replacing,
  })
  expect(busy.getAttribute('aria-busy')).toBe('true')
  const panel = busy.closest('section')!
  for (const button of within(panel).getAllByRole('button')) {
    expect((button as HTMLButtonElement).disabled).toBe(true)
  }
  expect(calls(POST_LINK)).toHaveLength(1)

  // when
  answer.release()

  // then
  const field = await screen.findByDisplayValue(L2.link)
  expect(field).toBeTruthy()
  expect((await screen.findByRole('status')).textContent).toBe(
    en.students.joinLink.replaced,
  )
  const again = screen.getByRole('button', {
    name: en.students.joinLink.replace,
  })
  await waitFor(() => expect(document.activeElement).toBe(again))
})

test('[web-teacher-students/R4-S8] Turning off asks first and keeping is the safe choice', async () => {
  // given
  backend({ [GET_LINK]: () => json(L1) })
  open()
  await openPanel()
  await screen.findByDisplayValue(L1.link)
  const turnOff = screen.getByRole('button', {
    name: en.students.joinLink.turnOff,
  })

  // when
  fireEvent.click(turnOff)

  // then
  const dialog = await screen.findByRole('dialog')
  const inside = within(dialog)
  expect(inside.getByText(en.students.joinLink.confirm.body)).toBeTruthy()
  const buttons = inside
    .getAllByRole('button')
    .filter((button) => button.textContent)
  expect(buttons.map((button) => button.textContent)).toEqual([
    en.students.joinLink.confirm.keep,
    en.students.joinLink.confirm.submit,
  ])
  expect(/danger/.test(buttons[1].className)).toBe(true)
  await waitFor(() => expect(document.activeElement).toBe(buttons[0]))

  // when Keep is pressed
  fireEvent.click(buttons[0])

  // then
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(turnOff)
  expect(calls(DELETE_LINK)).toHaveLength(0)
  expect(screen.getByDisplayValue(L1.link)).toBeTruthy()

  // when Escape closes it
  fireEvent.click(turnOff)
  fireEvent(
    await screen.findByRole('dialog'),
    new Event('cancel', { cancelable: true }),
  )

  // then
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(turnOff)
  expect(calls(DELETE_LINK)).toHaveLength(0)
})

test('[web-teacher-students/R4-S9] Turning off disables the link', async () => {
  // given
  const answer = held(() => new Response(null, { status: 204 }))
  backend({ [GET_LINK]: () => json(L1), [DELETE_LINK]: answer.handler })
  open()
  await openPanel()
  await screen.findByDisplayValue(L1.link)
  fireEvent.click(
    screen.getByRole('button', { name: en.students.joinLink.turnOff }),
  )
  const dialog = await screen.findByRole('dialog')

  // when
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: en.students.joinLink.confirm.submit,
    }),
  )

  // then
  const busy = await within(dialog).findByRole('button', {
    name: en.students.joinLink.turningOff,
  })
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(
    (
      within(dialog).getByRole('button', {
        name: en.students.joinLink.confirm.keep,
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(calls(DELETE_LINK)).toHaveLength(1)

  // when
  answer.release()

  // then
  const create = await screen.findByRole('button', {
    name: en.students.joinLink.create,
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect((await screen.findByRole('status')).textContent).toBe(
    en.students.joinLink.off,
  )
  await waitFor(() => expect(document.activeElement).toBe(create))
  expect(calls(DELETE_LINK)).toHaveLength(1)
})

test('[web-teacher-students/R4-S10] A failed load shows an alert and a retry', async () => {
  // given a load that fails twice, then answers with a link
  let answers: Handler[] = [
    () => problem(500, 'INTERNAL_ERROR'),
    () => problem(500, 'INTERNAL_ERROR'),
    () => json(L1),
  ]
  backend({ [GET_LINK]: () => (answers.shift() as Handler)() })
  open()

  // when
  await openPanel()

  // then
  expect((await screen.findByRole('alert')).textContent).toContain(
    en.students.joinLink.loadFailed,
  )
  const retry = screen.getByRole('button', { name: en.ui.tryAgain })
  expect(/secondary/.test(retry.className)).toBe(true)

  // when Try again is pressed and the load fails again
  fireEvent.click(retry)

  // then the new Try again has focus
  await waitFor(() => expect(calls(GET_LINK)).toHaveLength(2))
  const second = await screen.findByRole('button', { name: en.ui.tryAgain })
  await waitFor(() => expect(document.activeElement).toBe(second))

  // when it is pressed and the link loads
  fireEvent.click(second)

  // then the link field has focus
  const field = await screen.findByDisplayValue(L1.link)
  expect(calls(GET_LINK)).toHaveLength(3)
  await waitFor(() => expect(document.activeElement).toBe(field))

  // given the panel reopened, a failed load, then no link
  answers = [() => problem(500, 'INTERNAL_ERROR'), () => json(NO_LINK)]
  fireEvent.click(await toggle())
  fireEvent.click(await toggle())

  // when Try again is pressed and the teacher has no link
  fireEvent.click(await screen.findByRole('button', { name: en.ui.tryAgain }))

  // then "Create link" has focus
  const create = await screen.findByRole('button', {
    name: en.students.joinLink.create,
  })
  await waitFor(() => expect(document.activeElement).toBe(create))
})

test('[web-teacher-students/R4-S10] A 401 goes to the session-ended flow', async () => {
  const runs: Array<{ routes: Record<string, Handler>; press?: string }> = [
    { routes: { [GET_LINK]: () => problem(401, 'UNAUTHENTICATED') } },
    {
      routes: {
        [GET_LINK]: () => json(NO_LINK),
        [POST_LINK]: () => problem(401, 'UNAUTHENTICATED'),
      },
      press: en.students.joinLink.create,
    },
    {
      routes: {
        [GET_LINK]: () => json(L1),
        [DELETE_LINK]: () => problem(401, 'UNAUTHENTICATED'),
      },
      press: en.students.joinLink.turnOff,
    },
  ]
  for (const run of runs) {
    // given
    backend(run.routes)
    const view = open()

    // when the load, "Create link" or "Turn off link" answers 401
    await openPanel()
    if (run.press) {
      fireEvent.click(await screen.findByRole('button', { name: run.press }))
    }
    if (run.press === en.students.joinLink.turnOff) {
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: en.students.joinLink.confirm.submit,
        }),
      )
    }

    // then the login page with the session-ended message
    expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-teacher-students/R4-S10] A failed create or replace is an alert in the panel', async () => {
  // given
  let link: unknown = NO_LINK
  backend({
    [GET_LINK]: () => json(link),
    [POST_LINK]: () =>
      link === NO_LINK
        ? problem(429, 'RATE_LIMITED')
        : problem(500, 'INTERNAL_ERROR'),
  })
  open()
  await openPanel()
  const create = await screen.findByRole('button', {
    name: en.students.joinLink.create,
  })

  // when
  fireEvent.click(create)

  // then the translated message of the error code
  expect((await screen.findByRole('alert')).textContent).toBe(
    en.errors.RATE_LIMITED,
  )
  await waitFor(() => expect(document.activeElement).toBe(create))
  expect(create.hasAttribute('disabled')).toBe(false)

  // when a link exists and replacing fails
  link = L1
  fireEvent.click(await toggle())
  fireEvent.click(await toggle())
  const replace = await screen.findByRole('button', {
    name: en.students.joinLink.replace,
  })
  fireEvent.click(replace)

  // then
  expect((await screen.findByRole('alert')).textContent).toBe(
    en.errors.INTERNAL_ERROR,
  )
  await waitFor(() => expect(document.activeElement).toBe(replace))
  expect(screen.getByDisplayValue(L1.link)).toBeTruthy()
  expect(replace.hasAttribute('disabled')).toBe(false)
})

test('[web-teacher-students/R4-S10] A failed turn off is an alert in the open dialog', async () => {
  // given
  backend({
    [GET_LINK]: () => json(L1),
    [DELETE_LINK]: () => problem(500, 'INTERNAL_ERROR'),
  })
  open()
  await openPanel()
  await screen.findByDisplayValue(L1.link)
  fireEvent.click(
    screen.getByRole('button', { name: en.students.joinLink.turnOff }),
  )
  const dialog = await screen.findByRole('dialog')

  // when
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: en.students.joinLink.confirm.submit,
    }),
  )

  // then
  expect((await within(dialog).findByRole('alert')).textContent).toBe(
    en.errors.INTERNAL_ERROR,
  )
  expect(screen.getByRole('dialog')).toBe(dialog)
  for (const name of [
    en.students.joinLink.confirm.submit,
    en.students.joinLink.confirm.keep,
  ]) {
    expect(
      (within(dialog).getByRole('button', { name }) as HTMLButtonElement)
        .disabled,
    ).toBe(false)
  }
})

test('[web-teacher-students/R4-S11] The panel and the password-link box do not disturb each other', async () => {
  // given
  backend({
    [GET_LINK]: () => json(L1),
    'POST teacher/students/10/reset-link': () =>
      json({ link: 'https://x.test/set#token=anna' }, 201),
  })
  open()
  await openPanel()
  await screen.findByDisplayValue(L1.link)

  // when
  const issuer = (await screen.findByRole('button', {
    name: en.students.resetLink.aria.replace('{{name}}', 'Anna Smith'),
  })) as HTMLButtonElement
  fireEvent.click(issuer)
  await screen.findByDisplayValue('https://x.test/set#token=anna')

  // then
  expect(screen.getByDisplayValue(L1.link)).toBeTruthy()
  expect(screen.getAllByText(en.issuedLink.note)).toHaveLength(1)

  // when
  fireEvent.click(await toggle())

  // then
  expect(screen.queryByDisplayValue(L1.link)).toBeNull()
  expect(screen.getByDisplayValue('https://x.test/set#token=anna')).toBeTruthy()

  // when
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.close }))

  // then
  await waitFor(() => expect(document.activeElement).toBe(issuer))
})

for (const request of ['load', 'create', 'replace', 'off'] as const) {
  test(`[web-teacher-students/R4-S13] The header button is disabled while a request runs (${request})`, async () => {
    // given
    const answer = held(() =>
      request === 'off' ? new Response(null, { status: 204 }) : json(L2),
    )
    backend({
      [GET_LINK]:
        request === 'load'
          ? answer.handler
          : () => json(request === 'create' ? NO_LINK : L1),
      [POST_LINK]: answer.handler,
      [DELETE_LINK]: answer.handler,
    })
    open()
    const button = await openPanel()
    if (request === 'create') {
      fireEvent.click(
        await screen.findByRole('button', {
          name: en.students.joinLink.create,
        }),
      )
    } else if (request === 'replace') {
      fireEvent.click(
        await screen.findByRole('button', {
          name: en.students.joinLink.replace,
        }),
      )
    } else if (request === 'off') {
      fireEvent.click(
        await screen.findByRole('button', {
          name: en.students.joinLink.turnOff,
        }),
      )
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: en.students.joinLink.confirm.submit,
        }),
      )
    }

    // when
    await waitFor(() => expect(button.disabled).toBe(true))
    fireEvent.click(button)

    // then
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(calls(GET_LINK)).toHaveLength(1)
    expect(calls(POST_LINK).length + calls(DELETE_LINK).length).toBe(
      request === 'load' ? 0 : 1,
    )

    // when
    answer.release()

    // then
    await waitFor(() => expect(button.disabled).toBe(false))
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(calls(GET_LINK)).toHaveLength(1)
  })
}
