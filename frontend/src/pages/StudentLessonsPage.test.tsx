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
import { setWide } from '../test-viewport'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  setWide(true)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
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

function user(role: string) {
  return json({
    id: '1',
    name: 'Anna Smith',
    email: 'anna@example.com',
    role,
    timeZone: 'UTC',
  })
}

function lesson(
  id: string,
  title: string,
  position: number,
  open = false,
  openedAt: string | null = null,
) {
  return { id, title, position, open, openedAt }
}
const lessonList = [
  lesson('l1', 'Greetings', 1),
  lesson('l2', 'At the market', 2, true, '2026-12-02T10:00:00Z'),
  lesson('l3', 'Past simple', 3),
]

const students = [
  { id: 's1', name: 'Anna Smith', assignedAt: '2026-12-01T10:00:00Z' },
  { id: 's2', name: 'Boris Ivanov', assignedAt: '2026-12-03T10:00:00Z' },
]

const PATH = '/teacher/courses/c1/students/s1'
const LESSONS = 'GET teacher/courses/c1/students/s1/lessons'
const STUDENTS = 'GET teacher/courses/c1/students'

type Route = (init: RequestInit) => Response | Promise<Response>

function backend(routes: Record<string, Route> = {}, role = 'TEACHER') {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${String(url).replace('/api/', '')}`
    if (routes[key]) {
      return Promise.resolve(routes[key](init))
    }
    if (key === 'GET me') {
      return Promise.resolve(user(role))
    }
    if (key === LESSONS) {
      return Promise.resolve(json(lessonList))
    }
    if (key === STUDENTS) {
      return Promise.resolve(json(students))
    }
    if (key === 'GET teacher/courses/c1') {
      return Promise.resolve(
        json({
          id: 'c1',
          title: 'English B1',
          instructionLanguage: 'en',
          targetLanguage: null,
        }),
      )
    }
    if (key === 'GET teacher/courses/c1/lessons') {
      return Promise.resolve(json([]))
    }
    return Promise.resolve(problem(500, 'INTERNAL_ERROR'))
  })
}

function calls(key: string) {
  return fetchMock.mock.calls.filter((call: unknown[]) => {
    const init = (call[1] ?? {}) as RequestInit
    return (
      `${init.method ?? 'GET'} ${String(call[0]).replace('/api/', '')}` === key
    )
  })
}

function open(state?: unknown, path = PATH) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
      <App />
    </MemoryRouter>,
  )
}

function held() {
  let release: (response: Response) => void = () => undefined
  const response = new Promise<Response>((resolve) => {
    release = resolve
  })
  return { response, release }
}

const a = en.lessonAccess
const linkState = { title: 'Anna Smith', courseTitle: 'English B1' }

function h1() {
  return screen.getByRole('heading', { level: 1 })
}

async function heading(name: string) {
  return screen.findByRole('heading', { level: 1, name })
}

function tryAgain() {
  return screen.getByRole<HTMLButtonElement>('button', { name: en.ui.tryAgain })
}

test('[web-course-students/R3-S3] A page opened without the link finds the name itself', async () => {
  // given the lessons answer before the students and there is no link state
  const studentsAnswer = held()
  backend({ [STUDENTS]: () => studentsAnswer.response as unknown as Response })
  open()

  // then both are requested once, and the page keeps the loading state meanwhile
  expect(await heading(a.titleFallback)).toBeTruthy()
  await waitFor(() => expect(calls(LESSONS)).toHaveLength(1))
  expect(calls(STUDENTS)).toHaveLength(1)
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  expect(within(screen.getByRole('main')).queryByRole('button')).toBeNull()

  // when the students answer
  studentsAnswer.release(json(students))

  // then the name is the entry whose id is s1, and the table is shown
  expect(await heading('Lessons for Anna Smith')).toBeTruthy()
  const table = await screen.findByRole('table', { name: a.tableLabel })
  expect(within(table).getByText('At the market')).toBeTruthy()
  cleanup()

  // and a failing students request is the load error, whose retry requests both again
  fetchMock.mockReset()
  let failing = true
  backend({
    [STUDENTS]: () =>
      failing ? problem(500, 'INTERNAL_ERROR') : json(students),
  })
  open()
  expect(await screen.findByText(a.loadFailed)).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  expect(h1().textContent).toBe(a.titleFallback)
  failing = false
  fireEvent.click(tryAgain())
  expect(await heading('Lessons for Anna Smith')).toBeTruthy()
  expect(calls(LESSONS)).toHaveLength(2)
  expect(calls(STUDENTS)).toHaveLength(2)
  cleanup()

  // and an answer without s1 and a 404 are the not-assigned state, with no wrong name
  for (const answer of [
    () => json([students[1]]),
    () => problem(404, 'NOT_FOUND'),
  ]) {
    fetchMock.mockReset()
    backend({ [STUDENTS]: answer })
    const view = open()
    expect(await screen.findByText(a.notAssigned)).toBeTruthy()
    expect(h1().textContent).toBe(a.titleFallback)
    expect(screen.queryByRole('table')).toBeNull()
    view.unmount()
  }
  fetchMock.mockReset()

  // and with a name in the link state the students request is not made, and the title bar
  // names the course (the state's title, or the word "Course" without one)
  backend()
  setWide(false)
  open(linkState)
  expect(await heading('Lessons for Anna Smith')).toBeTruthy()
  await screen.findByRole('table', { name: a.tableLabel })
  expect(calls(STUDENTS)).toHaveLength(0)
  expect(screen.getByText('English B1')).toBeTruthy()
  cleanup()
  backend()
  open()
  await screen.findByRole('table', { name: a.tableLabel })
  expect(screen.getByText(en.lessons.pageTitleFallback)).toBeTruthy()
})

test('[web-course-students/R3-S4] The lessons are loading, or cannot be loaded and can be retried', async () => {
  // given the lessons request is held
  const lessonsAnswer = held()
  backend({ [LESSONS]: () => lessonsAnswer.response as unknown as Response })
  open(linkState)

  // then the h1 and "Loading…" show, with no table
  expect(await heading('Lessons for Anna Smith')).toBeTruthy()
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  lessonsAnswer.release(json(lessonList))
  await screen.findByRole('table', { name: a.tableLabel })
  cleanup()
  fetchMock.mockReset()

  // given the lessons request fails
  let mode: 'fail' | 'held' | 'ok' = 'fail'
  const retryAnswer = held()
  backend({
    [LESSONS]: () =>
      mode === 'fail'
        ? problem(500, 'INTERNAL_ERROR')
        : mode === 'held'
          ? (retryAnswer.response as unknown as Response)
          : json(lessonList),
  })
  open(linkState)

  // then an alert with a separate secondary "Try again" shows, and no table
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toContain(a.loadFailed)
  expect(screen.queryByRole('table')).toBeNull()

  // when "Try again" is pressed, the button keeps focus while the request is pending
  tryAgain().focus()
  mode = 'held'
  fireEvent.click(tryAgain())
  await waitFor(() =>
    expect(tryAgain().getAttribute('aria-disabled')).toBe('true'),
  )
  expect(tryAgain().disabled).toBe(false)
  expect(document.activeElement).toBe(tryAgain())

  // and after another failure the alert stays and focus stays on "Try again"
  mode = 'fail'
  retryAnswer.release(problem(500, 'INTERNAL_ERROR'))
  await waitFor(() =>
    expect(tryAgain().getAttribute('aria-disabled')).toBeNull(),
  )
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(document.activeElement).toBe(tryAgain())

  // and after a success the table shows and focus is on the h1
  mode = 'ok'
  fireEvent.click(tryAgain())
  await screen.findByRole('table', { name: a.tableLabel })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(document.activeElement).toBe(h1())
})

test('[web-course-students/R3-S5] A course without lessons', async () => {
  backend({ [LESSONS]: () => json([]) })
  open(linkState)

  const text = await screen.findByText(a.empty)
  expect(text.getAttribute('role')).toBeNull()
  expect(text.closest('[role]')).toBeNull()
  const link = screen.getByRole('link', { name: a.toCourse })
  expect(link.getAttribute('href')).toBe('/teacher/courses/c1')
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(within(screen.getByRole('main')).queryByRole('button')).toBeNull()
})

test('[web-course-students/R3-S9] The student is no longer assigned', async () => {
  // given the lessons request answers 404, with and without a name from the link
  for (const state of [linkState, undefined]) {
    backend({
      [LESSONS]: () => problem(404, 'NOT_FOUND'),
      // without a link name the lookup finds no such student, so no name is known
      [STUDENTS]: () => json([students[1]]),
    })
    const view = open(state)

    // then the alert and the link to the course show, with no table and no button
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(a.notAssigned)
    expect(
      screen.getByRole('link', { name: a.toCourse }).getAttribute('href'),
    ).toBe('/teacher/courses/c1')
    expect(screen.queryByRole('table')).toBeNull()
    expect(within(screen.getByRole('main')).queryByRole('button')).toBeNull()

    // and the h1 shows the name when it is known and "Lessons" otherwise
    expect(h1().textContent).toBe(
      state ? 'Lessons for Anna Smith' : a.titleFallback,
    )
    view.unmount()
  }

  // and a malformed id is the same 404
  backend({
    'GET teacher/courses/c1/students/not-a-uuid/lessons': () =>
      problem(404, 'NOT_FOUND'),
  })
  open(undefined, '/teacher/courses/c1/students/not-a-uuid')
  expect(await screen.findByText(a.notAssigned)).toBeTruthy()
  expect(h1().textContent).toBe(a.titleFallback)
})

test('[web-course-students/R3-S12] The phone back button leads to the course', async () => {
  // given the page below 64rem, reached with the course title in the link state
  backend()
  setWide(false)
  open(linkState)
  await screen.findByRole('table', { name: a.tableLabel })

  // then the title bar shows the back button with the course title as its parent line
  const back = screen.getByRole('button', { name: /^Back/ })
  expect(within(screen.getByRole('main')).getAllByRole('button')).toHaveLength(
    1,
  )
  expect(screen.getByText('English B1')).toBeTruthy()

  // when it is pressed
  fireEvent.click(back)

  // then the course page shows, and its h1 has focus
  const title = await heading('English B1')
  expect(title.closest('main')).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(title))
  cleanup()

  // and at 64rem and wider there is no back button and no link to the course
  setWide(true)
  open(linkState)
  await screen.findByRole('table', { name: a.tableLabel })
  expect(screen.queryByRole('button', { name: /^Back/ })).toBeNull()
  expect(within(screen.getByRole('main')).queryByRole('link')).toBeNull()
  const nav = screen.getByRole('navigation', { name: en.rail.label })
  expect(
    within(nav)
      .getByRole('link', { name: en.rail.courses })
      .getAttribute('aria-current'),
  ).toBe('page')
})

test('[web-course-students/R3-S13] The session ends during a request', async () => {
  // given the lessons request answers 401
  backend({ [LESSONS]: () => problem(401, 'UNAUTHENTICATED') })

  // when the page loads
  open(linkState)

  // then the session-ended flow runs and the login page shows
  expect(await heading(en.login.title)).toBeTruthy()
})

test('[web-course-students/R3-S14] Only a teacher gets the page', async () => {
  // given an admin and a student
  for (const role of ['ADMIN', 'STUDENT']) {
    backend({}, role)
    const view = open()

    // then the guard sends them to their own page and no lessons or students request is made
    await heading(role === 'ADMIN' ? en.rail.teachers : en.cabinet.student)
    expect(calls(LESSONS)).toHaveLength(0)
    expect(calls(STUDENTS)).toHaveLength(0)
    view.unmount()
    fetchMock.mockReset()
  }

  // and a signed-out visitor is sent to the login page
  backend({ 'GET me': () => problem(401, 'UNAUTHENTICATED') })
  open()
  expect(await heading(en.login.title)).toBeTruthy()
  expect(calls(LESSONS)).toHaveLength(0)
  expect(calls(STUDENTS)).toHaveLength(0)
})
