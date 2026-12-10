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
  // The date strings of the section are formatted in the browser zone.
  vi.stubEnv('TZ', 'UTC')
  setWide(true)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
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

const teacher = {
  id: '1',
  name: 'Anna Smith',
  email: 'anna@example.com',
  role: 'TEACHER',
  timeZone: 'UTC',
}
const course = {
  id: 'c1',
  title: 'English B1',
  instructionLanguage: 'en',
  targetLanguage: null,
}

function lesson(id: string, title: string, position: number) {
  return { id, title, position, createdAt: '', updatedAt: '' }
}
const lessonList = [
  lesson('l1', 'Greetings', 1),
  lesson('l2', 'At the market', 2),
  lesson('l3', 'Past simple', 3),
]

const anna = {
  id: 's1',
  name: 'Anna Smith',
  assignedAt: '2026-12-01T10:00:00Z',
}
const boris = {
  id: 's2',
  name: 'Boris Ivanov',
  assignedAt: '2026-12-03T10:00:00Z',
}
const zed = { id: 's3', name: 'Zed', assignedAt: '2026-12-05T10:00:00Z' }
const three = [anna, boris, zed]

const LESSONS = 'teacher/courses/c1/lessons'
const STUDENTS = 'teacher/courses/c1/students'

type Route = (init: RequestInit) => Response | Promise<Response>

function backend(routes: Record<string, Route> = {}) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${String(url).replace('/api/', '')}`
    if (routes[key]) {
      return Promise.resolve(routes[key](init))
    }
    if (key === 'GET me') {
      return Promise.resolve(json(teacher))
    }
    if (key === 'GET teacher/courses/c1') {
      return Promise.resolve(json(course))
    }
    if (key === `GET ${LESSONS}`) {
      return Promise.resolve(json(lessonList))
    }
    if (key === `GET ${STUDENTS}`) {
      return Promise.resolve(json(three))
    }
    return Promise.resolve(problem(500, 'INTERNAL_ERROR'))
  })
}

function calls(method: string, path: string) {
  return fetchMock.mock.calls.filter(
    (call: unknown[]) =>
      String(call[0]) === `/api/${path}` &&
      ((call[1] as RequestInit | undefined)?.method ?? 'GET') === method,
  )
}

function open() {
  window.history.replaceState(null, '', '/teacher/courses/c1')
  return render(
    <MemoryRouter initialEntries={['/teacher/courses/c1']}>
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

const c = en.courseStudents

function assignButton() {
  return screen.getByRole<HTMLButtonElement>('button', { name: c.assign })
}

async function studentsLoaded() {
  await screen.findByRole('table', { name: c.tableLabel })
}

function studentRows() {
  const table = screen.getByRole('table', { name: c.tableLabel })
  return within(table).getAllByRole('row').slice(1)
}

function rowNames() {
  return studentRows().map(
    (row) => within(row).getAllByRole('cell')[0].textContent,
  )
}

function unassignButton(name: string) {
  return screen.getByRole<HTMLButtonElement>('button', {
    name: `${c.unassign.action}: ${name}`,
  })
}

async function openUnassign(name: string) {
  const opener = unassignButton(name)
  fireEvent.click(opener)
  return { dialog: await screen.findByRole('dialog'), opener }
}

function confirmUnassign() {
  fireEvent.click(screen.getByRole('button', { name: c.unassign.confirm }))
}

function lessonButton(kind: string, title: string) {
  return screen.getByRole<HTMLButtonElement>('button', {
    name: `${kind}: ${title}`,
  })
}

test('[web-course-students/R1-S1] The assigned students are listed under the lessons', async () => {
  backend()
  open()
  await studentsLoaded()

  expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('UTC')
  const lessonsTable = screen.getByRole('table', {
    name: en.lessons.tableLabel,
  })
  const heading = screen.getByRole('heading', { level: 2, name: c.title })
  const button = assignButton()
  const table = screen.getByRole('table', { name: c.tableLabel })
  expect(
    lessonsTable.compareDocumentPosition(heading) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(
    heading.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(
    button.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(button.querySelector('svg')).toBeTruthy()
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent),
  ).toEqual([c.columns.name, c.columns.actions])
  expect(rowNames()).toEqual([
    'Anna SmithAssigned December 1, 2026',
    'Boris IvanovAssigned December 3, 2026',
    'ZedAssigned December 5, 2026',
  ])
  const [first] = studentRows()
  const unassign = within(first).getByRole('button')
  expect(unassign.textContent).toBe('Unassign')
  expect(unassign.getAttribute('aria-label')).toBe('Unassign: Anna Smith')
  expect(screen.queryByText(/\b3\b/, { selector: 'h2 *' })).toBeNull()
  expect(heading.textContent).toBe('Students')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'English B1',
  )
  expect(screen.getByRole('button', { name: en.lessons.add })).toBeTruthy()
  expect(within(lessonsTable).getAllByRole('row').slice(1)).toHaveLength(3)
})

test('[web-course-students/R1-S2] The section waits for the course and the lessons', async () => {
  const course1 = held()
  const lessons1 = held()
  backend({
    'GET teacher/courses/c1': () => course1.response,
    [`GET ${LESSONS}`]: () => lessons1.response,
  })
  open()
  expect(await screen.findByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 2, name: c.title })).toBeNull()
  expect(screen.queryByRole('button', { name: c.assign })).toBeNull()
  expect(screen.queryByRole('table')).toBeNull()
  expect(calls('GET', STUDENTS)).toHaveLength(0)
  course1.release(json(course))
  lessons1.release(json(lessonList))
  await studentsLoaded()
  cleanup()
  fetchMock.mockReset()

  // Second run: only the students request is held.
  const students = held()
  backend({ [`GET ${STUDENTS}`]: () => students.response })
  open()
  await screen.findByRole('table', { name: en.lessons.tableLabel })
  expect(screen.getByRole('button', { name: en.lessons.add })).toBeTruthy()
  expect(screen.getByRole('heading', { level: 2, name: c.title })).toBeTruthy()
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByRole('button', { name: c.assign })).toBeNull()
  expect(screen.queryByRole('table', { name: c.tableLabel })).toBeNull()
  students.release(json(three))
  await studentsLoaded()
  expect(assignButton()).toBeTruthy()
  expect(screen.queryByText(en.ui.loading)).toBeNull()
  cleanup()
  fetchMock.mockReset()

  // A failed course or lesson request: no section.
  backend({ [`GET ${LESSONS}`]: () => problem(500, 'INTERNAL_ERROR') })
  open()
  expect(await screen.findByText(en.lessons.loadFailed)).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 2, name: c.title })).toBeNull()
  expect(screen.queryByRole('button', { name: c.assign })).toBeNull()
  expect(calls('GET', STUDENTS)).toHaveLength(0)
})

test('[web-course-students/R1-S3] No student is assigned', async () => {
  backend({ [`GET ${STUDENTS}`]: () => json([]) })
  open()
  const empty = await screen.findByText(c.empty)
  expect(empty.getAttribute('role')).toBeNull()
  expect(screen.getByRole('heading', { level: 2, name: c.title })).toBeTruthy()
  expect(screen.getAllByRole('button', { name: c.assign })).toHaveLength(1)
  expect(screen.queryByRole('table', { name: c.tableLabel })).toBeNull()
  expect(
    assignButton().compareDocumentPosition(empty) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(screen.queryByRole('status')).toBeNull()
})

test('[web-course-students/R1-S4] A failed load of the students can be retried', async () => {
  const retry = held()
  let calls1 = 0
  backend({
    [`GET ${STUDENTS}`]: () =>
      ++calls1 === 1 ? problem(500, 'INTERNAL_ERROR') : retry.response,
  })
  open()
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(c.loadFailed)
  expect(screen.queryByRole('button', { name: c.assign })).toBeNull()
  expect(screen.queryByRole('table', { name: c.tableLabel })).toBeNull()
  // The lessons are shown and work.
  expect(screen.getByRole('button', { name: en.lessons.add })).toBeTruthy()
  expect(lessonButton('Down', 'Greetings').disabled).toBe(false)

  const again = screen.getByRole<HTMLButtonElement>('button', {
    name: en.ui.tryAgain,
  })
  again.focus()
  fireEvent.click(again)
  await waitFor(() => expect(calls('GET', STUDENTS)).toHaveLength(2))
  expect(again.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(again)
  fireEvent.click(again)
  expect(calls('GET', STUDENTS)).toHaveLength(2)

  retry.release(json(three))
  await studentsLoaded()
  expect(screen.queryByRole('alert')).toBeNull()
  await waitFor(() => expect(document.activeElement).toBe(assignButton()))
})

test('[web-course-students/R1-S5] A 404 on the students request is the not-found state', async () => {
  backend({ [`GET ${STUDENTS}`]: () => problem(404, 'NOT_FOUND') })
  open()
  expect(await screen.findByText(en.lessons.courseNotFound)).toBeTruthy()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Course')
  expect(screen.getByRole('link', { name: en.lessons.toCourses })).toBeTruthy()
  expect(screen.queryByRole('button', { name: en.lessons.add })).toBeNull()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByRole('heading', { level: 2, name: c.title })).toBeNull()
  cleanup()
  fetchMock.mockReset()

  // A lesson dialog is open when the students answer 404.
  const students = held()
  backend({ [`GET ${STUDENTS}`]: () => students.response })
  open()
  fireEvent.click(
    await screen.findByRole('button', { name: 'Rename: Greetings' }),
  )
  expect(await screen.findByRole('dialog')).toBeTruthy()
  students.release(problem(404, 'NOT_FOUND'))
  expect(await screen.findByText(en.lessons.courseNotFound)).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    ),
  )
  cleanup()
  fetchMock.mockReset()

  // A lesson move is running when the students answer 404; its late answer changes nothing.
  const students2 = held()
  const move = held()
  backend({
    [`GET ${STUDENTS}`]: () => students2.response,
    [`PATCH ${LESSONS}/l1/position`]: () => move.response,
  })
  open()
  fireEvent.click(
    await screen.findByRole('button', { name: 'Down: Greetings' }),
  )
  await waitFor(() =>
    expect(calls('PATCH', `${LESSONS}/l1/position`)).toHaveLength(1),
  )
  students2.release(problem(404, 'NOT_FOUND'))
  expect(await screen.findByText(en.lessons.courseNotFound)).toBeTruthy()
  move.release(json(lesson('l1', 'Greetings', 2)))
  await waitFor(() => expect(calls('GET', LESSONS).length).toBeGreaterThan(0))
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.getByText(en.lessons.courseNotFound)).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Course')
})

test('[web-course-students/R1-S13] The unassign dialog asks first and puts the safe choice first', async () => {
  backend({ [`GET ${STUDENTS}`]: () => json([anna]) })
  open()
  await studentsLoaded()
  const { dialog } = await openUnassign('Anna Smith')

  expect(
    within(dialog).getByRole('heading', { name: 'Unassign Anna Smith?' }),
  ).toBeTruthy()
  expect(within(dialog).getByText(c.unassign.body)).toBeTruthy()
  const buttons = within(dialog)
    .getAllByRole('button')
    .map((button) => button.textContent)
  expect(buttons.slice(1)).toEqual([c.unassign.keep, c.unassign.confirm])
  expect(document.activeElement).toBe(
    within(dialog).getByRole('button', { name: c.unassign.keep }),
  )
  expect(calls('DELETE', `${STUDENTS}/s1`)).toHaveLength(0)
})

test('[web-course-students/R1-S14] Keeping the student closes the dialog without a request', async () => {
  backend({ [`GET ${STUDENTS}`]: () => json([anna, boris]) })
  open()
  await studentsLoaded()
  let { dialog, opener } = await openUnassign('Anna Smith')
  fireEvent.click(within(dialog).getByRole('button', { name: c.unassign.keep }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(opener)
  ;({ dialog, opener } = await openUnassign('Boris Ivanov'))
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(opener)
  expect(
    fetchMock.mock.calls.some((call) => call[1]?.method === 'DELETE'),
  ).toBe(false)
  expect(rowNames()).toHaveLength(2)
})

test('[web-course-students/R1-S15] An unassigned student is removed and focus moves on', async () => {
  const del = () => new Response(null, { status: 204 })
  backend({ [`DELETE ${STUDENTS}/s2`]: del })
  open()
  await studentsLoaded()
  await openUnassign('Boris Ivanov')
  confirmUnassign()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(calls('DELETE', `${STUDENTS}/s2`)).toHaveLength(1)
  expect(calls('GET', STUDENTS)).toHaveLength(1)
  expect(rowNames()).toEqual([
    'Anna SmithAssigned December 1, 2026',
    'ZedAssigned December 5, 2026',
  ])
  const status = screen.getByRole('status')
  expect(status.textContent).toBe(
    'Boris Ivanov is unassigned from this course.',
  )
  expect(
    status.compareDocumentPosition(
      screen.getByRole('table', { name: c.tableLabel }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(unassignButton('Zed')),
  )
  cleanup()
  fetchMock.mockReset()

  // The last row: focus goes to the row before it.
  backend({ [`DELETE ${STUDENTS}/s3`]: del })
  open()
  await studentsLoaded()
  await openUnassign('Zed')
  confirmUnassign()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() =>
    expect(document.activeElement).toBe(unassignButton('Boris Ivanov')),
  )
  cleanup()
  fetchMock.mockReset()

  // The only student: the empty text, the status between the button and the text.
  backend({
    [`GET ${STUDENTS}`]: () => json([anna]),
    [`DELETE ${STUDENTS}/s1`]: del,
  })
  open()
  await studentsLoaded()
  await openUnassign('Anna Smith')
  confirmUnassign()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const empty = screen.getByText(c.empty)
  const only = screen.getByRole('status')
  expect(
    assignButton().compareDocumentPosition(only) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(
    only.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(screen.queryByRole('table', { name: c.tableLabel })).toBeNull()
  await waitFor(() => expect(document.activeElement).toBe(assignButton()))
})

test('[web-course-students/R1-S16] The unassign dialog is locked while the request runs and failures stay in it', async () => {
  const pending = held()
  backend({ [`DELETE ${STUDENTS}/s3`]: () => pending.response })
  open()
  await studentsLoaded()
  const { dialog } = await openUnassign('Zed')
  within(dialog).getByRole('button', { name: c.unassign.confirm }).focus()
  confirmUnassign()

  const busy = await within(dialog).findByRole<HTMLButtonElement>('button', {
    name: c.unassign.confirming,
  })
  expect(busy.disabled).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(busy.querySelector('[aria-hidden="true"]')?.textContent).toBe(
    c.unassign.confirm,
  )
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: c.unassign.keep,
    }).disabled,
  ).toBe(true)
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: en.ui.closeDialog,
    }).disabled,
  ).toBe(true)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('dialog')).toBeTruthy()
  pending.release(problem(500, 'INTERNAL_ERROR'))

  expect((await within(dialog).findByRole('alert')).textContent).toBe(
    en.errors.INTERNAL_ERROR,
  )
  expect(screen.queryByRole('dialog')).toBeTruthy()
  expect(studentRows()).toHaveLength(3)
  expect(screen.queryByRole('status')).toBeNull()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: c.unassign.confirm }),
    ),
  )
})

test('[web-course-students/R1-S17] A student who is already unassigned', async () => {
  backend({ [`DELETE ${STUDENTS}/s1`]: () => problem(404, 'NOT_FOUND') })
  open()
  await studentsLoaded()
  await openUnassign('Anna Smith')
  confirmUnassign()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect((await screen.findByRole('alert')).textContent).toBe(
    c.errors.notAssigned,
  )
  expect(calls('GET', STUDENTS)).toHaveLength(1)
  expect(rowNames()).toEqual([
    'Boris IvanovAssigned December 3, 2026',
    'ZedAssigned December 5, 2026',
  ])
  await waitFor(() =>
    expect(document.activeElement).toBe(unassignButton('Boris Ivanov')),
  )
  cleanup()
  fetchMock.mockReset()

  backend({
    [`GET ${STUDENTS}`]: () => json([anna]),
    [`DELETE ${STUDENTS}/s1`]: () => problem(404, 'NOT_FOUND'),
  })
  open()
  await studentsLoaded()
  await openUnassign('Anna Smith')
  confirmUnassign()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const alert = await screen.findByRole('alert')
  expect(
    assignButton().compareDocumentPosition(alert) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(
    alert.compareDocumentPosition(screen.getByText(c.empty)) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(assignButton()))
})

test('[web-course-students/R1-S18] Row actions are ignored while a request runs', async () => {
  const move = held()
  const reload = held()
  let listCalls = 0
  backend({
    [`GET ${LESSONS}`]: () =>
      ++listCalls === 1 ? json(lessonList) : reload.response,
    [`PATCH ${LESSONS}/l1/position`]: () => move.response,
  })
  open()
  await studentsLoaded()
  fireEvent.click(lessonButton('Down', 'Greetings'))
  await waitFor(() =>
    expect(calls('PATCH', `${LESSONS}/l1/position`)).toHaveLength(1),
  )

  const attempts = () => {
    fireEvent.click(assignButton())
    fireEvent.click(unassignButton('Anna Smith'))
  }
  attempts()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(assignButton().disabled).toBe(false)
  expect(unassignButton('Anna Smith').disabled).toBe(false)
  move.release(json(lesson('l1', 'Greetings', 2)))
  await waitFor(() => expect(calls('GET', LESSONS)).toHaveLength(2))
  attempts()
  expect(screen.queryByRole('dialog')).toBeNull()
  reload.release(json(lessonList))
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain(
      'moved to position',
    ),
  )
  fireEvent.click(unassignButton('Anna Smith'))
  expect(await screen.findByRole('dialog')).toBeTruthy()
  expect(calls('GET', STUDENTS)).toHaveLength(1)
})

test('[web-course-students/R1-S19] The status of the section is replaced by the next action', async () => {
  const reload = held()
  let listCalls = 0
  backend({
    [`GET ${LESSONS}`]: () =>
      ++listCalls < 2
        ? json(lessonList)
        : listCalls === 2
          ? json(lessonList)
          : reload.response,
    [`DELETE ${STUDENTS}/s1`]: () => new Response(null, { status: 204 }),
    [`DELETE ${STUDENTS}/s2`]: () => new Response(null, { status: 204 }),
    [`PATCH ${LESSONS}/l1/position`]: () => json(lesson('l1', 'Greetings', 2)),
  })
  open()
  await studentsLoaded()
  await openUnassign('Anna Smith')
  confirmUnassign()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByRole('status').textContent).toBe(
    'Anna Smith is unassigned from this course.',
  )

  // A press that opens a dialog clears the status.
  fireEvent.click(unassignButton('Boris Ivanov'))
  await screen.findByRole('dialog')
  expect(screen.queryByRole('status')).toBeNull()
  confirmUnassign()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getAllByRole('status')).toHaveLength(1)
  expect(screen.getByRole('status').textContent).toBe(
    'Boris Ivanov is unassigned from this course.',
  )

  // A lesson action clears it and shows the lessons status only.
  fireEvent.click(lessonButton('Down', 'Greetings'))
  await waitFor(() => expect(calls('GET', LESSONS)).toHaveLength(2))
  expect(
    screen.queryByText('Boris Ivanov is unassigned from this course.'),
  ).toBeNull()
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain(
      'moved to position',
    ),
  )
  expect(screen.getAllByRole('status')).toHaveLength(1)
  // The lesson reload did not request the students again.
  expect(calls('GET', STUDENTS)).toHaveLength(1)
  expect(rowNames()).toEqual(['ZedAssigned December 5, 2026'])

  // "Assign student" clears the status too (the dialog arrives with slice 2).
  fireEvent.click(assignButton())
  expect(screen.queryByRole('status')).toBeNull()
})

test('[web-course-students/R1-S20] The session ends during a request', async () => {
  const unauthenticated = () => problem(401, 'UNAUTHENTICATED')
  const runs: Record<string, Route>[] = [
    { [`GET ${STUDENTS}`]: unauthenticated },
    { [`DELETE ${STUDENTS}/s1`]: unauthenticated },
  ]
  for (const [index, routes] of runs.entries()) {
    backend(routes)
    open()
    if (index === 1) {
      await studentsLoaded()
      await openUnassign('Anna Smith')
      confirmUnassign()
    }
    expect(
      await screen.findByRole('heading', { name: en.login.title }),
    ).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    cleanup()
    fetchMock.mockReset()
  }
})
