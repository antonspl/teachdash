import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App'
import { setUiLanguage } from '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { setWide } from '../test-viewport'
import { waitForFocus } from '../test-focus'

// jsdom has no layout: the menu's placement would find its opener off screen.
vi.mock('../ui/overlayPosition', async (importActual) => ({
  ...(await importActual<typeof import('../ui/overlayPosition')>()),
  watchOverlayPosition: () => () => {},
}))

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await setUiLanguage('en')
})

type Handler = () => Promise<Response> | Response

function problem(status: number, code: string) {
  return new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

function user(role: string) {
  return Response.json({
    id: '1',
    name: 'Sam Student',
    email: 's@example.com',
    role,
    timeZone: 'UTC',
    nativeLanguage: 'en',
  })
}

function pending() {
  let finish!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    finish = resolve
  })
  return { promise, finish }
}

const lessonList = [
  { id: '1', title: 'Greetings', open: true },
  { id: '2', title: 'Numbers', open: false },
  { id: '3', title: 'Colours', open: true },
]
const lessons = () => Response.json(lessonList)
const none = () => Response.json([])
const failing = () => problem(500, 'INTERNAL_ERROR')
const courses = () =>
  Response.json([
    { id: '11', title: 'Basic English' },
    { id: '12', title: 'Russian for beginners' },
  ])

const LESSONS = 'student/courses/11/lessons'

// Answers each API path; anything else is a 401 problem.
function backend(
  lessonsHandler: Handler,
  routes: Record<string, Handler> = {},
  role = 'STUDENT',
) {
  const all: Record<string, Handler> = {
    me: () => user(role),
    languages: () => Response.json([{ code: 'en', content: false }]),
    'student/courses': courses,
    [LESSONS]: lessonsHandler,
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[url.replace('/api/', '').split('?')[0]]
    return Promise.resolve(
      handler ? handler() : problem(401, 'UNAUTHENTICATED'),
    )
  })
}

function calls(path: string) {
  return fetchMock.mock.calls.filter(
    (call) => String(call[0]).split('?')[0] === `/api/${path}`,
  )
}

function Where() {
  const location = useLocation()
  return <p data-testid="where">{location.pathname}</p>
}

function open(
  entry: string | { pathname: string; state: unknown } = {
    pathname: '/student/courses/11',
    state: { title: 'Basic English' },
  },
  wide = true,
) {
  setWide(wide)
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <Where />
    </MemoryRouter>,
  )
}

const direct = '/student/courses/11'
const heading = (name: string) => screen.findByRole('heading', { name })
const tryAgain = () =>
  screen.getByRole('button', { name: en.ui.tryAgain }) as HTMLButtonElement

test('[web-student-content/R2-S1] Open and closed lessons are marked', async () => {
  for (const language of ['en', 'ru'] as const) {
    // given
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    backend(lessons)

    // when
    const view = open()

    // then
    await heading('Basic English')
    const list = await screen.findByRole('list', {
      name: copy.studentLessons.listLabel,
    })
    const rows = within(list).getAllByRole('listitem')
    // an open row is a link whose name holds the word (a space between), a closed row is not
    expect(rows.map((row) => row.textContent)).toEqual([
      `Greetings ${copy.lessonAccess.state.open}`,
      `Numbers${copy.lessonAccess.state.closed}`,
      `Colours ${copy.lessonAccess.state.open}`,
    ])
    const links = within(list).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/student/courses/11/lessons/1',
      '/student/courses/11/lessons/3',
    ])
    expect(
      within(list).getByRole('link', {
        name: `Greetings ${copy.lessonAccess.state.open}`,
      }),
    ).toBeTruthy()
    expect(within(rows[1]).queryByRole('link')).toBeNull()
    expect(within(list).queryByRole('button')).toBeNull()
    expect(rows[0].querySelector('svg')).toBeNull()
    expect(rows[1].querySelector('svg')).not.toBeNull()
    expect(rows[2].querySelector('svg')).toBeNull()
    // the closed row alone is muted (the row element is the one holding the state word)
    const muted = rows.map((row) =>
      row.firstElementChild!.className.includes('muted'),
    )
    expect(muted).toEqual([false, true, false])
    view.unmount()
    fetchMock.mockReset()
  }

  // and the style rules: state words at --text-base, regular weight, muted closed row
  const css = readFileSync(
    join(import.meta.dirname, '../ui/ShortLinkList.module.css'),
    'utf8',
  )
  const state = /\n\.state \{([^}]*)\}/.exec(css)![1]
  expect(state).not.toContain('--text-small')
  expect(css).not.toContain('--text-small')
  expect(state).not.toContain('--weight-strong')
  const row = /\n\.row \{([^}]*)\}/.exec(css)![1]
  expect(row).not.toContain('--weight-strong')
  expect(css).toMatch(/\.muted[^{]*\{[^}]*--color-text-muted/)
  // the link row: accent, weight 600 and the underline on the name, the word regular
  const link = /\n\.link \{([^}]*)\}/.exec(css)![1]
  expect(link).toContain('--color-accent')
  expect(link).toContain('--weight-strong')
  expect(/\n\.link \.name \{([^}]*)\}/.exec(css)![1]).toContain('underline')
  expect(/\n\.link \.state \{([^}]*)\}/.exec(css)![1]).toContain(
    '--weight-regular',
  )
})

test('[web-student-content/R2-S2] A closed row is not a tab stop and an open row is one (a link, no button or tabindex)', async () => {
  // given
  backend(lessons)
  open()
  const list = await screen.findByRole('list', {
    name: en.studentLessons.listLabel,
  })

  // then the only focusable things are the two open rows, in the list order, one stop each
  const focusable = list.querySelectorAll(
    'a, button, input, select, textarea, [tabindex]',
  )
  expect(Array.from(focusable).map((node) => node.textContent)).toEqual([
    `Greetings ${en.lessonAccess.state.open}`,
    `Colours ${en.lessonAccess.state.open}`,
  ])
  expect(list.querySelectorAll('[tabindex], button')).toHaveLength(0)

  // and the closed row reads as its title followed by its word, with nothing focusable
  const closed = within(list).getAllByRole('listitem')[1]
  expect(closed.textContent).toBe(`Numbers${en.lessonAccess.state.closed}`)
  expect(closed.querySelectorAll('a, button, [tabindex]')).toHaveLength(0)
})

test('[web-student-content/R2-S13] An open row opens the lesson page', async () => {
  // given the lesson list, the lesson held and the courses lookup held
  const lessonHeld = pending()
  const lookupHeld = pending()
  backend(lessons, {
    'student/courses': () => lookupHeld.promise,
    'student/courses/11/lessons/1': () => lessonHeld.promise,
    'student/courses/11/lessons/1/answers': () => Response.json([]),
  })
  open()
  const list = await screen.findByRole('list', {
    name: en.studentLessons.listLabel,
  })
  const link = within(list).getByRole('link', { name: /^Greetings/ })

  // when a click with Cmd, Ctrl or the middle button comes, the app does not intercept it:
  // the browser's default is left alone (a document listener sees it and then stops jsdom's
  // unimplemented navigation)
  const left: boolean[] = []
  const observe = (event: Event) => {
    left.push(!event.defaultPrevented)
    event.preventDefault()
  }
  document.addEventListener('click', observe)
  fireEvent.click(link, { ctrlKey: true })
  fireEvent.click(link, { metaKey: true })
  fireEvent(
    link,
    new MouseEvent('click', { bubbles: true, cancelable: true, button: 1 }),
  )
  document.removeEventListener('click', observe)
  expect(left).toEqual([true, true, true])
  expect(screen.getByTestId('where').textContent).toBe(direct)

  // when a plain click comes
  fireEvent.click(link)

  // then the lesson page is shown with its h1 focused and the titles of the link's state
  await waitFor(() =>
    expect(screen.getByTestId('where').textContent).toBe(
      '/student/courses/11/lessons/1',
    ),
  )
  const title = await heading('Greetings')
  expect(document.activeElement).toBe(title)
  expect(screen.getByRole('link', { name: 'Back: Basic English' })).toBeTruthy()

  // and the closed row stays as it was: not a link
  cleanup()
  backend(lessons)
  open()
  const again = await screen.findByRole('list', {
    name: en.studentLessons.listLabel,
  })
  fireEvent.click(within(again).getByText('Numbers'))
  expect(screen.getByTestId('where').textContent).toBe(direct)
})

test('[web-student-content/R2-S14] A link row has a visible focus ring and a hover fill', () => {
  // the styles of the row: the fill only where a pointer can hover, on the link row alone
  const css = readFileSync(
    join(import.meta.dirname, '../ui/ShortLinkList.module.css'),
    'utf8',
  )
  const hover = /@media \(hover: hover\) \{([\s\S]*?)\n\}/.exec(css)![1]
  expect(hover).toContain('.link:hover')
  expect(hover).toContain('background: var(--color-surface-sunken)')
  expect(css).not.toMatch(/\.muted:hover/)
  // from 64rem the row has the radius, and a row is at least a control high
  expect(
    /@media \(min-width: 64rem\) \{[\s\S]*border-radius: var\(--radius\)/.test(
      css,
    ),
  ).toBe(true)
  expect(/\n\.row \{([^}]*)\}/.exec(css)![1]).toContain(
    'min-block-size: var(--control-height)',
  )
  // the focus ring is the global one, kept whole inside the row (no overflow clipping)
  expect(css).not.toContain('overflow: hidden')
  expect(/\n\.link:focus-visible \{([^}]*)\}/.exec(css)![1]).toContain(
    'outline-offset',
  )
  const base = readFileSync(
    join(import.meta.dirname, '../styles/base.css'),
    'utf8',
  )
  expect(/:focus-visible \{([^}]*)\}/.exec(base)![1]).toMatch(
    /--border-width-strong[\s\S]*--color-focus-ring[\s\S]*--focus-offset/,
  )
})

test('[web-student-content/R2-S3] The title comes from the router state', async () => {
  // given a link state with a title
  backend(lessons)
  open({ pathname: direct, state: { title: 'From the link' } })
  await heading('From the link')
  await screen.findByRole('list', { name: en.studentLessons.listLabel })
  // then no lookup is sent
  expect(calls('student/courses')).toHaveLength(0)
  cleanup()
  fetchMock.mockReset()

  // given states without a non-empty string title
  for (const state of [{ title: '' }, { title: 5 }, {}, null]) {
    backend(lessons)
    const view = open({ pathname: direct, state })
    // then they are ignored and the lookup runs
    await heading('Basic English')
    expect(calls('student/courses')).toHaveLength(1)
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R2-S4] A direct open takes the title from a lookup', async () => {
  // given the lookup is held
  const held = pending()
  backend(lessons, { 'student/courses': () => held.promise })

  // when the page is opened without state
  open(direct)

  // then the list is shown at once with the fallback h1
  await screen.findByRole('list', { name: en.studentLessons.listLabel })
  expect(
    screen.getByRole('heading', { name: en.lessons.pageTitleFallback }),
  ).toBeTruthy()
  expect(screen.queryByText(en.ui.loading)).toBeNull()
  expect(calls('student/courses')).toHaveLength(1)

  // when the lookup answers
  held.finish(courses())

  // then the h1 is the course title
  await heading('Basic English')
})

test('[web-student-content/R2-S5] The title falls back to "Course"', async () => {
  for (const lookup of [
    failing,
    () => Response.json([{ id: '99', title: 'X' }]),
  ]) {
    // given a lookup that is held, then answers with a failure or without the id
    const held = pending()
    backend(lessons, { 'student/courses': () => held.promise })

    // when
    const view = open(direct)
    await screen.findByRole('list', { name: en.studentLessons.listLabel })
    const answer = lookup()
    held.finish(answer)
    await answer.clone().text()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    // then
    expect(
      screen.getByRole('heading', { name: en.lessons.pageTitleFallback }),
    ).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R2-S6] A course that is not the student one is not found', async () => {
  for (const language of ['en', 'ru'] as const) {
    // given a 404 and a title from the link
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    backend(() => problem(404, 'COURSE_NOT_FOUND'))

    // when
    const view = open()

    // then
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(copy.studentLessons.notFound)
    expect(
      screen.getByRole('heading', { name: copy.lessons.pageTitleFallback }),
    ).toBeTruthy()
    expect(screen.queryByText('Basic English')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    const home = screen.getByRole('link', { name: copy.studentLessons.toHome })
    expect(home.getAttribute('href')).toBe('/student')
    view.unmount()
    fetchMock.mockReset()
  }

  // and a retry that answers 404 shows the same state with focus on the h1
  await setUiLanguage('en')
  backend(failing)
  open()
  await screen.findByRole('alert')
  backend(() => problem(404, 'COURSE_NOT_FOUND'))
  fireEvent.click(tryAgain())
  await screen.findByText(en.studentLessons.notFound)
  expect(screen.queryByRole('button', { name: en.ui.tryAgain })).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: en.lessons.pageTitleFallback }),
  )
})

test('[web-student-content/R2-S7] A course with no lessons', async () => {
  // given
  backend(none)

  // when
  open()

  // then
  await screen.findByText(en.studentLessons.empty)
  expect(screen.queryByRole('list')).toBeNull()
  expect(
    within(screen.getByRole('main')).queryByRole('button', {
      name: en.ui.tryAgain,
    }),
  ).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('[web-student-content/R2-S8] The lessons are loading', async () => {
  // given
  const held = pending()
  backend(() => held.promise)

  // when
  open()

  // then
  await screen.findByText(en.ui.loading)
  expect(screen.getByRole('heading', { name: 'Basic English' })).toBeTruthy()
  expect(screen.queryByRole('list')).toBeNull()
  expect(screen.queryByText(en.studentLessons.empty)).toBeNull()
  expect(screen.queryByText(en.studentLessons.notFound)).toBeNull()
})

test('[web-student-content/R2-S9] The lessons fail to load and Try again works', async () => {
  for (const language of ['en', 'ru'] as const) {
    // given a failed first load
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    backend(failing)
    const view = open()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(copy.studentLessons.loadFailed)
    expect(screen.queryByRole('list')).toBeNull()
    const button = () =>
      screen.getByRole('button', {
        name: copy.ui.tryAgain,
      }) as HTMLButtonElement
    expect(button().className).toContain('secondary')

    // when the retry is pending
    let held = pending()
    backend(() => held.promise)
    button().focus()
    fireEvent.click(button())

    // then the error and the button stay, aria-disabled, focused, one request
    await waitFor(() =>
      expect(button().getAttribute('aria-disabled')).toBe('true'),
    )
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(button().disabled).toBe(false)
    expect(document.activeElement).toBe(button())
    const sent = calls(LESSONS).length
    fireEvent.click(button())
    expect(calls(LESSONS)).toHaveLength(sent)

    // when the retry fails
    held.finish(failing())

    // then focus is on the button
    await waitFor(() =>
      expect(button().getAttribute('aria-disabled')).toBeNull(),
    )
    expect(document.activeElement).toBe(button())

    // when the next retry works
    held = pending()
    backend(() => held.promise)
    fireEvent.click(button())
    held.finish(lessons())

    // then the list is shown and the h1 has focus
    await screen.findByText('Greetings')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Basic English' }),
    )
    view.unmount()
  }

  // a successful retry with no lessons also focuses the h1
  await setUiLanguage('en')
  backend(failing)
  open()
  await screen.findByRole('alert')
  backend(none)
  fireEvent.click(tryAgain())
  await screen.findByText(en.studentLessons.empty)
  await waitForFocus(() =>
    screen.getByRole('heading', { name: 'Basic English' }),
  )
  cleanup()

  // and a 200 that is not a list is the same load error
  for (const body of [{ items: [] }, null, 'x']) {
    backend(() => Response.json(body))
    const view = open()
    await screen.findByText(en.studentLessons.loadFailed)
    expect(screen.queryByText(en.studentLessons.empty)).toBeNull()
    view.unmount()
  }
})

test('[web-student-content/R2-S12] Only a student reaches the page, and a session end is handled', async () => {
  for (const [role, landing] of [
    ['ADMIN', en.rail.teachers],
    ['TEACHER', en.rail.courses],
  ] as const) {
    backend(lessons, {}, role)
    const view = open()
    await heading(landing)
    expect(calls(LESSONS)).toHaveLength(0)
    view.unmount()
    fetchMock.mockReset()
  }

  // a signed-out visitor goes to the login page
  backend(lessons, { me: () => problem(401, 'UNAUTHENTICATED') })
  const visitor = open()
  await heading(en.login.title)
  expect(calls(LESSONS)).toHaveLength(0)
  visitor.unmount()

  // the student's 401 on Try again shows the login page and its message
  backend(failing)
  open()
  await screen.findByRole('alert')
  backend(() => problem(401, 'UNAUTHENTICATED'), {
    me: () => problem(401, 'UNAUTHENTICATED'),
  })
  fireEvent.click(tryAgain())
  await heading(en.login.title)
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
})
