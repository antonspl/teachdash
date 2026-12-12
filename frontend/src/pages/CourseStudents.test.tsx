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
import { waitForFocus } from '../test-focus'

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

test('[web-course-students/R1-S4] A retry that answers under an open lesson dialog leaves the focus to the dialog opener', async () => {
  const retry = held()
  let calls1 = 0
  backend({
    [`GET ${STUDENTS}`]: () =>
      ++calls1 === 1 ? problem(500, 'INTERNAL_ERROR') : retry.response,
  })
  open()
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  await waitFor(() => expect(calls('GET', STUDENTS)).toHaveLength(2))
  const rename = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Rename: Greetings',
  })
  rename.focus()
  fireEvent.click(rename)
  const dialog = await screen.findByRole('dialog')

  retry.release(json(three))
  await studentsLoaded()
  fireEvent.click(
    within(dialog).getByRole('button', { name: en.lessons.create.cancel }),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(rename))
  expect(document.activeElement).not.toBe(assignButton())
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
  const down = await screen.findByRole<HTMLButtonElement>('button', {
    name: 'Down: Greetings',
  })
  down.focus()
  fireEvent.click(down)
  await waitFor(() =>
    expect(calls('PATCH', `${LESSONS}/l1/position`)).toHaveLength(1),
  )
  students2.release(problem(404, 'NOT_FOUND'))
  expect(await screen.findByText(en.lessons.courseNotFound)).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    ),
  )
  const lessonGets = calls('GET', LESSONS).length
  move.release(json(lesson('l1', 'Greetings', 2)))
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(calls('GET', LESSONS)).toHaveLength(lessonGets)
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
  await waitForFocus(opener)
  expect(document.activeElement).toBe(opener)
  ;({ dialog, opener } = await openUnassign('Boris Ivanov'))
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(opener)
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

  // "Assign student" clears the status too.
  fireEvent.click(assignButton())
  await screen.findByRole('dialog')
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

// The teacher's own students, as the picker's request returns them.
function teacherStudent(id: string, name: string, email: string) {
  return { id, name, email, timeZone: 'UTC' }
}
const LIST = 'teacher/students?page=0&size=100'
const LIST_2 = 'teacher/students?page=1&size=100'
const everyone = [
  teacherStudent('s1', 'Anna Smith', 'anna@example.com'),
  teacherStudent('s2', 'Boris Ivanov', 'boris@example.com'),
  teacherStudent('s3', 'Zed', 'zed1@example.com'),
  teacherStudent('s4', 'Zed', 'zed2@example.com'),
]
function page(items: unknown[], total = items.length) {
  return json({ items, total })
}
const ad = c.assignDialog

async function openAssign() {
  const opener = assignButton()
  fireEvent.click(opener)
  return { dialog: await screen.findByRole('dialog'), opener }
}

function picker() {
  return screen.getByRole<HTMLSelectElement>('combobox', { name: ad.field })
}

function offered() {
  return [...picker().options]
    .filter((option) => option.value !== '')
    .map((option) => option.textContent)
}

function choose(id: string) {
  fireEvent.change(picker(), { target: { value: id } })
}

function press(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

// The course page with Anna assigned and the four students of the teacher.
function assignBackend(routes: Record<string, Route> = {}) {
  backend({
    [`GET ${STUDENTS}`]: () => json([anna]),
    [`GET ${LIST}`]: () => page(everyone),
    ...routes,
  })
}

function isNotFoundPage() {
  return screen.findByText(en.lessons.courseNotFound)
}

test('[web-course-students/R1-S6] The assign dialog offers only students who are not assigned', async () => {
  const list = held()
  assignBackend({ [`GET ${LIST}`]: () => list.response })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()

  expect(within(dialog).getByRole('heading', { name: ad.title })).toBeTruthy()
  expect(calls('GET', LIST)).toHaveLength(1)
  // Loading: "Loading…", Assign disabled, focus on Cancel.
  expect(within(dialog).getByText(en.ui.loading)).toBeTruthy()
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', { name: ad.submit })
      .disabled,
  ).toBe(true)
  const cancel = within(dialog).getByRole('button', { name: ad.cancel })
  expect(document.activeElement).toBe(cancel)
  list.release(page(everyone))

  await waitFor(() => expect(document.activeElement).toBe(picker()))
  expect(
    within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(['', ad.cancel, ad.submit])
  expect(picker().options[0].textContent).toBe(ad.placeholder)
  expect(picker().value).toBe('')
  expect(offered()).toEqual([
    'Boris Ivanov',
    'Zed (zed1@example.com)',
    'Zed (zed2@example.com)',
  ])
  cleanup()
  fetchMock.mockReset()

  // 120 students in two pages: every one that is not assigned is offered.
  const many = Array.from({ length: 120 }, (_, index) =>
    teacherStudent(
      `m${index}`,
      `Student ${String(index).padStart(3, '0')}`,
      `m${index}@example.com`,
    ),
  )
  assignBackend({
    [`GET ${LIST}`]: () => page(many.slice(0, 100), 120),
    [`GET ${LIST_2}`]: () => page(many.slice(100), 120),
  })
  open()
  await studentsLoaded()
  await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(120))
})

test('[web-course-students/R1-S6] Focus stays where the person moved it when the list arrives', async () => {
  const list = held()
  assignBackend({ [`GET ${LIST}`]: () => list.response })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()
  const close = within(dialog).getByRole('button', { name: en.ui.closeDialog })
  close.focus()
  list.release(page(everyone))
  await waitFor(() => expect(offered()).toHaveLength(3))
  expect(document.activeElement).toBe(close)
})

test('[web-course-students/R1-S7] A student is assigned', async () => {
  const reread = held()
  let reads = 0
  assignBackend({
    [`GET ${STUDENTS}`]: () => (++reads === 1 ? json([anna]) : reread.response),
    [`PUT ${STUDENTS}/s2`]: () => new Response(null, { status: 204 }),
  })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)

  // The 204 keeps the dialog open and busy, with the page's lock held, until the re-read.
  await waitFor(() => expect(calls('GET', STUDENTS)).toHaveLength(2))
  const put = calls('PUT', `${STUDENTS}/s2`)
  expect(put).toHaveLength(1)
  expect((put[0][1] as RequestInit).body).toBeUndefined()
  const busy = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: ad.submitting,
  })
  expect(busy.disabled).toBe(true)
  expect(screen.getByRole('dialog')).toBe(dialog)
  fireEvent.click(lessonButton('Down', 'Greetings'))
  fireEvent.click(unassignButton('Anna Smith'))
  expect(calls('PATCH', `${LESSONS}/l1/position`)).toHaveLength(0)
  reread.release(json([anna, boris]))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(rowNames()).toEqual([
    'Anna SmithAssigned December 1, 2026',
    'Boris IvanovAssigned December 3, 2026',
  ])
  const status = screen.getByRole('status')
  expect(status.textContent).toBe('Boris Ivanov is assigned to this course.')
  expect(
    status.compareDocumentPosition(
      screen.getByRole('table', { name: c.tableLabel }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(assignButton()))
  cleanup()
  fetchMock.mockReset()

  // The re-read fails with 500: the dialog closes, no status, the section's load error.
  let again = 0
  assignBackend({
    [`GET ${STUDENTS}`]: () =>
      ++again === 1 ? json([anna]) : problem(500, 'INTERNAL_ERROR'),
    [`PUT ${STUDENTS}/s2`]: () => new Response(null, { status: 204 }),
  })
  open()
  await studentsLoaded()
  await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect((await screen.findByRole('alert')).textContent).toBe(c.loadFailed)
  expect(screen.queryByRole('status')).toBeNull()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: en.ui.tryAgain }),
    ),
  )
  cleanup()
  fetchMock.mockReset()

  // The re-read answers 404: the not-found state with the h1 focused.
  let third = 0
  assignBackend({
    [`GET ${STUDENTS}`]: () =>
      ++third === 1 ? json([anna]) : problem(404, 'NOT_FOUND'),
    [`PUT ${STUDENTS}/s2`]: () => new Response(null, { status: 204 }),
  })
  open()
  await studentsLoaded()
  await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  await isNotFoundPage()
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    ),
  )
})

test('[web-course-students/R1-S8] Assigning without a choice is refused', async () => {
  assignBackend()
  open()
  await studentsLoaded()
  await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  press(ad.submit)
  expect(calls('PUT', `${STUDENTS}/s2`)).toHaveLength(0)
  expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'PUT')).toBe(
    false,
  )
  expect(screen.getByText(ad.required)).toBeTruthy()
  expect(picker().getAttribute('aria-invalid')).toBe('true')
  expect(picker().getAttribute('aria-describedby')).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(picker()))
})

test('[web-course-students/R1-S9] The assign dialog is locked while the request runs and failures stay in it', async () => {
  const pending = held()
  assignBackend({ [`PUT ${STUDENTS}/s2`]: () => pending.response })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  within(dialog).getByRole('button', { name: ad.submit }).focus()
  press(ad.submit)

  const busy = await within(dialog).findByRole<HTMLButtonElement>('button', {
    name: ad.submitting,
  })
  expect(busy.disabled).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(busy.querySelector('[aria-hidden="true"]')?.textContent).toBe(
    ad.submit,
  )
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', { name: ad.cancel })
      .disabled,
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
  expect(picker().value).toBe('s2')
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: ad.submit }),
    ),
  )
  fireEvent.click(within(dialog).getByRole('button', { name: ad.cancel }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(studentRows()).toHaveLength(1)
  expect(screen.queryByRole('status')).toBeNull()
})

test('[web-course-students/R1-S10] The student list of the dialog cannot be loaded or is empty', async () => {
  // A failed list, a retry that fails, then a retry that works.
  let reads = 0
  const retry = held()
  assignBackend({
    [`GET ${LIST}`]: () => {
      reads++
      return reads === 1
        ? problem(500, 'INTERNAL_ERROR')
        : reads === 2
          ? retry.response
          : page(everyone)
    },
  })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()
  expect((await within(dialog).findByRole('alert')).textContent).toBe(
    ad.loadFailed,
  )
  expect(
    within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(['', en.ui.tryAgain, ad.cancel])
  const again = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: en.ui.tryAgain,
  })
  again.focus()
  fireEvent.click(again)
  expect(again.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(again)
  retry.release(problem(500, 'INTERNAL_ERROR'))
  await waitFor(() => expect(again.getAttribute('aria-disabled')).toBeNull())
  expect(document.activeElement).toBe(again)
  fireEvent.click(again)
  await waitFor(() => expect(offered()).toHaveLength(3))
  expect(document.activeElement).toBe(picker())
  cleanup()
  fetchMock.mockReset()

  // No students at all.
  assignBackend({ [`GET ${LIST}`]: () => page([]) })
  open()
  await studentsLoaded()
  const none = await openAssign()
  const banner = await within(none.dialog).findByRole('status')
  expect(banner.textContent).toBe(ad.none)
  const link = within(none.dialog).getByRole('link', { name: ad.toStudents })
  expect(link.getAttribute('href')).toBe('/teacher/students')
  expect(
    within(none.dialog)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(['', ad.close])
  expect(within(none.dialog).queryByRole('combobox')).toBeNull()
  expect(
    within(none.dialog).queryByRole('button', { name: ad.submit }),
  ).toBeNull()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(none.dialog).getByRole('button', { name: ad.close }),
    ),
  )
  cleanup()
  fetchMock.mockReset()

  // Everyone is assigned already; the list arrives after a retry.
  let tries = 0
  assignBackend({
    [`GET ${STUDENTS}`]: () => json([anna, boris]),
    [`GET ${LIST}`]: () =>
      ++tries === 1
        ? problem(500, 'INTERNAL_ERROR')
        : page(everyone.slice(0, 2)),
  })
  open()
  await studentsLoaded()
  const all = await openAssign()
  fireEvent.click(
    await within(all.dialog).findByRole('button', { name: en.ui.tryAgain }),
  )
  const note = await within(all.dialog).findByRole('status')
  expect(note.textContent).toBe(ad.allAssigned)
  expect(within(all.dialog).queryByRole('link')).toBeNull()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(all.dialog).getByRole('button', { name: ad.close }),
    ),
  )
  fireEvent.click(within(all.dialog).getByRole('button', { name: ad.close }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(assignButton)
  expect(document.activeElement).toBe(assignButton())
})

test('[web-course-students/R1-S11] A student that no longer exists', async () => {
  const gone = () => problem(404, 'NOT_FOUND')
  let lists = 0
  assignBackend({
    [`GET ${LIST}`]: () =>
      page(++lists === 1 ? everyone : [everyone[0], everyone[2], everyone[3]]),
    [`PUT ${STUDENTS}/s2`]: gone,
  })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  expect((await within(dialog).findByRole('alert')).textContent).toBe(ad.gone)
  expect(screen.queryByRole('dialog')).toBeTruthy()
  await waitFor(() =>
    expect(offered()).toEqual([
      'Zed (zed1@example.com)',
      'Zed (zed2@example.com)',
    ]),
  )
  expect(calls('GET', LIST)).toHaveLength(2)
  expect(calls('GET', 'teacher/courses/c1')).toHaveLength(2)
  expect(picker().value).toBe('')
  await waitFor(() => expect(document.activeElement).toBe(picker()))
  cleanup()
  fetchMock.mockReset()

  // The course is gone too: the not-found state with the h1 focused.
  let checks = 0
  assignBackend({
    'GET teacher/courses/c1': () =>
      ++checks === 1 ? json(course) : problem(404, 'NOT_FOUND'),
    [`PUT ${STUDENTS}/s2`]: gone,
  })
  open()
  await studentsLoaded()
  await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  await isNotFoundPage()
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    ),
  )
  cleanup()
  fetchMock.mockReset()

  // The course check fails with 500: the generic banner, the choice cleared.
  let third = 0
  assignBackend({
    'GET teacher/courses/c1': () =>
      ++third === 1 ? json(course) : problem(500, 'INTERNAL_ERROR'),
    [`PUT ${STUDENTS}/s2`]: gone,
  })
  open()
  await studentsLoaded()
  const last = await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  expect((await within(last.dialog).findByRole('alert')).textContent).toBe(
    en.errors.INTERNAL_ERROR,
  )
  expect(screen.queryByText(ad.gone)).toBeNull()
  expect(picker().value).toBe('')
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(last.dialog).getByRole('button', { name: ad.submit }),
    ),
  )
})

test('[web-course-students/R1-S12] Cancel and Escape close the assign dialog without a request', async () => {
  assignBackend()
  open()
  await studentsLoaded()

  let { dialog, opener } = await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  fireEvent.click(within(dialog).getByRole('button', { name: ad.cancel }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(opener)
  expect(document.activeElement).toBe(opener)

  ;({ dialog, opener } = await openAssign())
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(opener)
  expect(document.activeElement).toBe(opener)

  // A second Escape: Chrome closes the dialog by itself, which the guard ignores once
  // the dialog is gone; the page stays usable.
  ;({ dialog, opener } = await openAssign())
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  fireEvent(dialog, new Event('close'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(opener)
  expect(document.activeElement).toBe(opener)
  fireEvent.click(unassignButton('Anna Smith'))
  expect(await screen.findByRole('dialog')).toBeTruthy()
  expect(fetchMock.mock.calls.some((call) => call[1]?.method === 'PUT')).toBe(
    false,
  )
  expect(studentRows()).toHaveLength(1)
})

test('[web-course-students/R1-S12] A late list answer after close or reopen changes nothing', async () => {
  const first = held()
  const second = held()
  let reads = 0
  assignBackend({
    [`GET ${LIST}`]: () => (++reads === 1 ? first.response : second.response),
  })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()
  fireEvent.click(within(dialog).getByRole('button', { name: ad.cancel }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // Reopened: only the answer of its own request shows.
  const reopened = await openAssign()
  first.release(page([teacherStudent('x1', 'Earlier list', 'x@example.com')]))
  await Promise.resolve()
  expect(within(reopened.dialog).getByText(en.ui.loading)).toBeTruthy()
  second.release(page(everyone))
  await waitFor(() => expect(offered()).toHaveLength(3))
  expect(offered()).not.toContain('Earlier list')
  fireEvent.click(
    within(reopened.dialog).getByRole('button', { name: ad.cancel }),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  cleanup()
  fetchMock.mockReset()

  // A late failure after the close shows no error anywhere.
  const late = held()
  assignBackend({ [`GET ${LIST}`]: () => late.response })
  open()
  await studentsLoaded()
  const closing = await openAssign()
  fireEvent(closing.dialog, new Event('cancel', { cancelable: true }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitForFocus(assignButton)
  late.release(problem(500, 'INTERNAL_ERROR'))
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(document.activeElement).toBe(assignButton())
})

test('[web-course-students/R1-S18] The assign dialog holds the page until the assigned list is re-read', async () => {
  const reread = held()
  let reads = 0
  assignBackend({
    [`GET ${STUDENTS}`]: () => (++reads === 1 ? json([anna]) : reread.response),
    [`PUT ${STUDENTS}/s2`]: () => new Response(null, { status: 204 }),
  })
  open()
  await studentsLoaded()
  const { dialog } = await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  await waitFor(() => expect(calls('GET', STUDENTS)).toHaveLength(2))

  // Dialog still open and busy; no page action can start.
  const busy = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: ad.submitting,
  })
  expect(busy.disabled).toBe(true)
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', { name: ad.cancel })
      .disabled,
  ).toBe(true)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('dialog')).toBe(dialog)
  fireEvent.click(lessonButton('Down', 'Greetings'))
  fireEvent.click(lessonButton('Delete', 'Greetings'))
  fireEvent.click(assignButton())
  fireEvent.click(unassignButton('Anna Smith'))
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(calls('PATCH', `${LESSONS}/l1/position`)).toHaveLength(0)
  expect(calls('GET', LIST)).toHaveLength(1)

  reread.release(json([anna, boris]))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  // The lock is free again.
  fireEvent.click(unassignButton('Boris Ivanov'))
  expect(await screen.findByRole('dialog')).toBeTruthy()
})

test('[web-course-students/R1-S19] The assigned status is replaced by the next action', async () => {
  let reads = 0
  assignBackend({
    [`GET ${STUDENTS}`]: () => json(++reads === 1 ? [anna] : [anna, boris]),
    [`PUT ${STUDENTS}/s2`]: () => new Response(null, { status: 204 }),
    [`PATCH ${LESSONS}/l1/position`]: () => json(lesson('l1', 'Greetings', 2)),
  })
  open()
  await studentsLoaded()
  await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByRole('status').textContent).toBe(
    'Boris Ivanov is assigned to this course.',
  )

  // A lesson reload does not request the students again, and the lessons status replaces it.
  fireEvent.click(lessonButton('Down', 'Greetings'))
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain(
      'moved to position',
    ),
  )
  expect(screen.getAllByRole('status')).toHaveLength(1)
  expect(calls('GET', STUDENTS)).toHaveLength(2)
  expect(rowNames()).toHaveLength(2)
  cleanup()
  fetchMock.mockReset()

  // Pressing "Assign student" clears the status when the dialog opens.
  let again = 0
  assignBackend({
    [`GET ${STUDENTS}`]: () => json(++again === 1 ? [anna] : [anna, boris]),
    [`PUT ${STUDENTS}/s2`]: () => new Response(null, { status: 204 }),
  })
  open()
  await studentsLoaded()
  await openAssign()
  await waitFor(() => expect(offered()).toHaveLength(3))
  choose('s2')
  press(ad.submit)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByRole('status')).toBeTruthy()
  fireEvent.click(assignButton())
  await screen.findByRole('dialog')
  expect(screen.queryByRole('status')).toBeNull()
})

test('[web-course-students/R1-S20] The session ends during an assign request', async () => {
  const unauthenticated = () => problem(401, 'UNAUTHENTICATED')
  const runs: Record<string, Route>[] = [
    { [`PUT ${STUDENTS}/s2`]: unauthenticated },
    { [`GET ${LIST}`]: unauthenticated },
  ]
  for (const [index, routes] of runs.entries()) {
    assignBackend(routes)
    open()
    await studentsLoaded()
    await openAssign()
    if (index === 0) {
      await waitFor(() => expect(offered()).toHaveLength(3))
      choose('s2')
      press(ad.submit)
    }
    expect(
      await screen.findByRole('heading', { name: en.login.title }),
    ).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-course-students/R3-S2] The student name is a link and nothing else about the row changes', async () => {
  backend({ [`GET ${STUDENTS}`]: () => json([anna, boris]) })
  open()
  await studentsLoaded()

  // then each name is a link to the student's lessons page
  const table = screen.getByRole('table', { name: c.tableLabel })
  for (const student of [anna, boris]) {
    const link = within(table).getByRole('link', { name: student.name })
    expect(link.getAttribute('href')).toBe(
      `/teacher/courses/c1/students/${student.id}`,
    )

    // and the tab order in the row is the name link, then "Unassign"
    const unassign = within(table).getByRole('button', {
      name: `${c.unassign.action}: ${student.name}`,
    })
    expect(
      link.compareDocumentPosition(unassign) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  }

  // and the muted date line is unchanged
  expect(within(table).getByText('Assigned December 1, 2026')).toBeTruthy()

  // and the link carries the name and the course title, so the target page needs no lookup
  fireEvent.click(within(table).getByRole('link', { name: 'Anna Smith' }))
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'Lessons for Anna Smith',
    }),
  ).toBeTruthy()
  expect(calls('GET', STUDENTS)).toHaveLength(1)
})
