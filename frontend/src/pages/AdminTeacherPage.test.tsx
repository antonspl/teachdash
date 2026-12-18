import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {
  BrowserRouter,
  MemoryRouter,
  useLocation,
  useNavigate,
} from 'react-router'
import { useLayoutEffect } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App'
import { setUiLanguage } from '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { setWide } from '../test-viewport'

// jsdom has no layout: the menu's placement would find its opener off screen.
vi.mock('../ui/overlayPosition', async (importActual) => ({
  ...(await importActual<typeof import('../ui/overlayPosition')>()),
  watchOverlayPosition: () => () => {},
}))

const fetchMock = vi.fn()
const router: {
  navigate?: (to: string | number) => void
  where?: string
} = {}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await setUiLanguage('en')
})

type Handler = (query: URLSearchParams) => Promise<Response> | Response

function problem(status: number, code: string) {
  return new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

function user(role: string) {
  return Response.json({
    id: '1',
    name: 'Ada Admin',
    email: 'a@example.com',
    role,
    timeZone: 'UTC',
    nativeLanguage: role === 'ADMIN' ? undefined : 'en',
  })
}

function pending() {
  let finish!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    finish = resolve
  })
  return { promise, finish }
}

// An id that needs URL encoding.
const ID = 'a b+c'
const ENCODED = 'a%20b%2Bc'
const STUDENTS = `admin/teachers/${ENCODED}/students`

function teacher(over: Record<string, unknown> = {}) {
  return {
    id: ID,
    name: 'Anna Smith',
    email: 'anna@example.com',
    role: 'TEACHER',
    timeZone: 'Europe/Berlin',
    active: true,
    hasPassword: true,
    ...over,
  }
}

function page(items: unknown[]) {
  return Response.json({ items, total: items.length })
}

function student(over: Record<string, unknown> = {}) {
  return {
    id: 's1',
    name: 'Boris Ivanov',
    email: 'boris@example.com',
    timeZone: 'Europe/Moscow',
    active: true,
    nativeLanguage: 'ru',
    ...over,
  }
}

const some = () =>
  Response.json([
    student(),
    student({
      id: 's2',
      name: 'Carl Zimmer',
      email: 'carl@example.com',
      timeZone: 'Europe/Berlin',
      nativeLanguage: 'en',
    }),
  ])
const none = () => Response.json([])
const failing = () => problem(500, 'INTERNAL_ERROR')
const gone = () => problem(404, 'NOT_FOUND')
const list =
  (...items: unknown[]) =>
  () =>
    page(items)

// Answers each API path; anything else is a 401 problem. `lookup` answers the teachers
// list (the row list and the title lookup alike).
function backend(
  students: Handler,
  lookup: Handler = list(teacher()),
  routes: Record<string, Handler> = {},
  role = 'ADMIN',
) {
  const all: Record<string, Handler> = {
    me: () => user(role),
    languages: () =>
      Response.json(['en', 'ru'].map((code) => ({ code, content: false }))),
    'admin/teachers': lookup,
    [STUDENTS]: students,
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const [path, query = ''] = url.replace('/api/', '').split('?')
    const handler = all[path]
    return Promise.resolve(
      handler
        ? handler(new URLSearchParams(query))
        : problem(401, 'UNAUTHENTICATED'),
    )
  })
}

function calls(path: string, size?: string) {
  return fetchMock.mock.calls.filter((call) => {
    const [base, query = ''] = String(call[0]).split('?')
    return (
      base === `/api/${path}` &&
      (size === undefined || new URLSearchParams(query).get('size') === size)
    )
  })
}

// The lookup reads the whole list with size 100; the Teachers page asks for size 20.
const lookups = () => calls('admin/teachers', '100')
const studentCalls = () => calls(STUDENTS)

function Nav() {
  const navigate = useNavigate()
  const location = useLocation()
  useLayoutEffect(() => {
    router.navigate = (to) => void navigate(to as string)
    router.where = location.pathname + location.search
  })
  return null
}

function open(path = `/admin/teachers/${ENCODED}`, wide = true) {
  setWide(wide)
  fetchMock.mockClear()
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Nav />
      <App />
    </MemoryRouter>,
  )
}

const heading = (name: string) => screen.findByRole('heading', { name })
const status = () => screen.getByRole('status')
const main = () => screen.getByRole('main')
// The page header: the first block of `<main>`.
const header = () => main().firstElementChild as HTMLElement
const tryAgain = (name = en.ui.tryAgain) =>
  screen.getByRole('button', { name }) as HTMLButtonElement

const NBSP = ' '
const counts = {
  en: (n: number) => `${n}${NBSP}${n === 1 ? 'student' : 'students'}`,
  ru: (n: number) => {
    const word =
      n % 10 === 1 && n % 100 !== 11
        ? 'ученик'
        : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
          ? 'ученика'
          : 'учеников'
    return `${n}${NBSP}${word}`
  },
}

// Opens /admin and presses the name link: the router state carries the title.
async function openFromRow(path = '/admin', wide = true) {
  const view = open(path, wide)
  const link = await screen.findByRole('link', { name: 'Anna Smith' })
  fireEvent.click(link)
  return { view, link }
}

test('[web-admin-teachers/R7-S1] The name opens the teacher page', async () => {
  // given
  backend(some)
  const view = open('/admin')
  const link = await screen.findByRole('link', { name: 'Anna Smith' })
  expect(link.getAttribute('href')).toBe(`/admin/teachers/${ENCODED}`)

  // the Tab order of the row: the name link first, then the actions
  const row = link.closest('tr')!
  const controls = [...row.querySelectorAll('a, button')]
  expect(controls[0]).toBe(link)
  expect(controls.length).toBeGreaterThan(1)

  // when
  fireEvent.click(link)

  // then the title is there at once, from the link
  const title = screen.getByRole('heading', { name: 'Anna Smith' })
  await screen.findByRole('table', { name: en.students.table })
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(studentCalls()).toHaveLength(1)
  expect(studentCalls()[0][0] as string).toBe(`/api/${STUDENTS}`)
  expect(lookups()).toHaveLength(0)
  expect(document.activeElement).toBe(title)
  view.unmount()
  fetchMock.mockClear()

  // and in a new tab (no state) the lookup finds the title, and h1 is not focused
  backend(some)
  open()
  expect(await heading(en.adminTeacher.titleFallback)).toBeTruthy()
  await screen.findByRole('table', { name: en.students.table })
  const found = await heading('Anna Smith')
  expect(lookups()).toHaveLength(1)
  expect(studentCalls()).toHaveLength(1)
  expect(document.activeElement).not.toBe(found)
})

test('[web-admin-teachers/R7-S2] The students are shown read-only', async () => {
  for (const missing of ['absent', 'null']) {
    // given
    const third = student({
      id: 's3',
      name: 'Dora Third',
      email: 'dora@example.com',
      timeZone: 'UTC',
      nativeLanguage: missing === 'null' ? null : undefined,
    })
    backend(() =>
      Response.json([
        student({
          name: 'Anna Smith',
          email: 'anna@example.com',
          nativeLanguage: 'en',
          timeZone: 'Europe/Berlin',
        }),
        student({ id: 's2', name: 'Boris Ivanov', email: 'b@example.com' }),
        third,
        student({
          id: 's4',
          name: 'Elsa Fourth',
          email: 'elsa@example.com',
          timeZone: 'Asia/Tokyo',
          nativeLanguage: 'sv',
        }),
      ]),
    )

    // when
    const view = open()

    // then
    const table = await screen.findByRole('table', { name: en.students.table })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      en.students.columns.name,
      en.students.columns.nativeLanguage,
      en.students.columns.timeZone,
    ])
    const rows = within(table)
      .getAllByRole('row')
      .filter((row) => within(row).queryAllByRole('cell').length > 0)
    expect(rows).toHaveLength(4)
    const cells = rows.map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    )
    expect(cells).toEqual([
      ['Anna Smithanna@example.com', 'English', 'Europe/Berlin'],
      ['Boris Ivanovb@example.com', 'Russian', 'Europe/Moscow'],
      ['Dora Thirddora@example.com', '', 'UTC'],
      ['Elsa Fourthelsa@example.com', 'sv', 'Asia/Tokyo'],
    ])
    expect(within(main()).queryByRole('search')).toBeNull()
    expect(within(main()).queryByRole('searchbox')).toBeNull()
    expect(within(main()).queryByRole('navigation')).toBeNull()
    expect(within(main()).queryByRole('button')).toBeNull()
    expect(within(table).queryByRole('button')).toBeNull()
    view.unmount()
  }

  // and below 64rem the back button is the only button of the page body
  backend(some)
  open(undefined, false)
  await screen.findByRole('table', { name: en.students.table })
  expect(within(main()).getAllByRole('button')).toHaveLength(1)
})

test('[web-admin-teachers/R7-S3] The count is a phrase with the right plural', async () => {
  for (const language of ['en', 'ru'] as const) {
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    for (const n of [1, 2, 5, 21, 0]) {
      // given
      backend(() =>
        Response.json(
          Array.from({ length: n }, (_, index) =>
            student({ id: `s${index}`, name: `Student ${index}` }),
          ),
        ),
      )

      // when
      const view = open()

      // then
      await heading(copy.adminTeacher.titleFallback)
      await waitFor(() =>
        expect(header().textContent).toContain(counts[language](n)),
      )
      const count = header().querySelector('span')
      expect(count?.textContent).toBe(counts[language](n))
      view.unmount()
    }
  }

  // and the count is absent while loading and on a load error
  await setUiLanguage('en')
  const held = pending()
  backend(() => held.promise)
  const view = open()
  await heading(en.adminTeacher.titleFallback)
  expect(header().textContent).not.toMatch(/student/)
  backend(failing)
  held.finish(failing())
  await screen.findByRole('alert')
  expect(header().textContent).not.toMatch(/student/)
  view.unmount()
})

test('[web-admin-teachers/R7-S4] A response that is not a list is a load error', async () => {
  // given
  backend(() => Response.json({ items: [] }))

  // when
  const view = open()

  // then
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.students.loadFailed)
  expect(tryAgain()).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByText(en.adminTeacher.empty)).toBeNull()
  expect(header().textContent).not.toMatch(/student/)
  view.unmount()

  // and a table never has a status column or a badge, whatever `active` says
  backend(() =>
    Response.json([
      student({ active: false }),
      student({ id: 's2', name: 'Carl Zimmer', active: true }),
    ]),
  )
  open()
  const table = await screen.findByRole('table', { name: en.students.table })
  expect(within(table).getAllByRole('columnheader')).toHaveLength(3)
  expect(table.querySelector('svg')).toBeNull()
  expect(table.textContent).not.toMatch(/deactivated|active|status/i)
})

test('[web-admin-teachers/R7-S5] The students are loading', async () => {
  // given
  const held = pending()
  backend(() => held.promise)

  // when
  await openFromRow()

  // then
  await heading('Anna Smith')
  expect(await screen.findByText(en.ui.loading)).toBeTruthy()
  expect(header().textContent).not.toMatch(/student/)
  expect(screen.queryByText(en.adminTeacher.empty)).toBeNull()
  expect(screen.queryByRole('table')).toBeNull()
  held.finish(none())
  expect(
    await screen.findByText(en.adminTeacher.empty, { selector: 'p' }),
  ).toBeTruthy()
  expect(screen.queryByText(en.ui.loading)).toBeNull()
})

test('[web-admin-teachers/R7-S6] An active teacher has no students', async () => {
  const lookupAnswers: Array<[string, () => Response]> = [
    ['active', () => page([teacher()])],
    ['missing', () => page([])],
    ['failing', failing],
  ]
  for (const [name, answer] of lookupAnswers) {
    // given the lookup is held
    const held = pending()
    backend(none, () => held.promise)

    // when
    const view = open()
    await heading(en.adminTeacher.titleFallback)
    await screen.findByText(en.ui.loading)

    // then while it is pending: no count, no sentence, nothing announced
    expect(studentCalls(), name).toHaveLength(1)
    await waitFor(() => expect(lookups()).toHaveLength(1))
    expect(header().textContent).not.toMatch(/student/)
    expect(screen.queryByText(en.adminTeacher.empty)).toBeNull()
    expect(status().textContent).toBe('')

    // when it settles
    held.finish(answer())

    // then the count and the sentence are shown and announced once
    const sentence = await screen.findByText(en.adminTeacher.empty, {
      selector: 'p',
    })
    expect(sentence.tagName).toBe('P')
    expect(header().textContent).toContain(counts.en(0))
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    await waitFor(() =>
      expect(status().textContent).toBe(en.adminTeacher.empty),
    )
    view.unmount()
  }

  // and in Russian
  await setUiLanguage('ru')
  backend(none)
  open()
  expect(
    await screen.findByText(ru.adminTeacher.empty, { selector: 'p' }),
  ).toBeTruthy()
  expect(header().textContent).toContain(counts.ru(0))
})

test('[web-admin-teachers/R7-S7] A deactivated teacher has no students', async () => {
  const inactive = () => page([teacher({ active: false })])
  for (const language of ['en', 'ru'] as const) {
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    for (const fromRow of [true, false]) {
      // given the lookup is held
      const held = pending()
      backend(
        none,
        fromRow ? list(teacher({ active: false })) : () => held.promise,
      )
      let view
      if (fromRow) {
        view = open('/admin')
        const link = await screen.findByRole('link', { name: 'Anna Smith' })
        backend(none, () => held.promise)
        fireEvent.click(link)
      } else {
        view = open()
      }

      // then the loading text first, never "no students yet"
      await screen.findByText(copy.ui.loading)
      expect(screen.queryByText(copy.adminTeacher.empty)).toBeNull()
      expect(status().textContent).toBe('')

      // when it settles
      held.finish(inactive())

      // then
      expect(
        await screen.findByText(copy.adminTeacher.emptyDeactivated, {
          selector: 'p',
        }),
      ).toBeTruthy()
      expect(screen.queryByText(copy.adminTeacher.empty)).toBeNull()
      expect(header().textContent).toContain(counts[language](0))
      await waitFor(() =>
        expect(status().textContent).toBe(copy.adminTeacher.emptyDeactivated),
      )
      view.unmount()
    }
  }

  // and the restored state of a history entry carries no flag: Back, then Forward after
  // the teacher was deactivated shows the deactivated sentence
  await setUiLanguage('en')
  backend(none)
  open('/admin')
  fireEvent.click(await screen.findByRole('link', { name: 'Anna Smith' }))
  expect(
    await screen.findByText(en.adminTeacher.empty, { selector: 'p' }),
  ).toBeTruthy()
  act(() => router.navigate!(-1))
  await heading(en.rail.teachers)
  backend(none, list(teacher({ active: false })))
  act(() => router.navigate!(1))
  expect(
    await screen.findByText(en.adminTeacher.emptyDeactivated, {
      selector: 'p',
    }),
  ).toBeTruthy()
})

test('[web-admin-teachers/R7-S8] The students fail to load and Try again works', async () => {
  for (const language of ['en', 'ru'] as const) {
    // given a failed first load, opened from the row
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    backend(failing)
    const { view } = await openFromRow()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(copy.students.loadFailed)
    expect(header().textContent).not.toMatch(/student|ученик/)
    const button = () => tryAgain(copy.ui.tryAgain)
    expect(button().className).toContain('secondary')
    expect(lookups()).toHaveLength(0)

    // when the retry is pending
    let held = pending()
    backend(() => held.promise)
    button().focus()
    fireEvent.click(button())

    // then the error and the button stay: aria-disabled, not native, one request, focus kept
    await waitFor(() =>
      expect(button().getAttribute('aria-disabled')).toBe('true'),
    )
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(button().getAttribute('aria-disabled')).toBe('true')
    expect(button().disabled).toBe(false)
    expect(button().getAttribute('aria-busy')).toBeNull()
    const sent = calls('students').length
    fireEvent.click(button())
    expect(calls('students')).toHaveLength(sent)
    expect(document.activeElement).toBe(button())

    // when the retry fails
    held.finish(failing())

    // then focus is on "Try again"
    await waitFor(() =>
      expect(button().getAttribute('aria-disabled')).toBeNull(),
    )
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(document.activeElement).toBe(button())

    // when the next retry works
    held = pending()
    backend(() => held.promise)
    fireEvent.click(button())
    held.finish(some())

    // then the table and the count are shown and the h1 has focus
    await screen.findByRole('table', { name: copy.students.table })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(header().textContent).toContain(counts[language](2))
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Anna Smith' }),
    )
    view.unmount()
  }

  // and a successful retry with an empty list shows the empty text and focuses the h1
  await setUiLanguage('en')
  backend(failing)
  await openFromRow()
  await screen.findByRole('alert')
  backend(none)
  fireEvent.click(tryAgain())
  expect(
    await screen.findByText(en.adminTeacher.empty, { selector: 'p' }),
  ).toBeTruthy()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Anna Smith' }),
  )
  cleanup()

  // and a retry that answers 404 shows the not-found state and focuses the h1
  backend(failing)
  await openFromRow()
  await screen.findByRole('alert')
  backend(gone)
  fireEvent.click(tryAgain())
  const notFound = await screen.findByText(en.adminTeacher.notFound)
  expect(notFound.closest('[role="alert"]')).toBeTruthy()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: en.adminTeacher.titleFallback }),
  )
  cleanup()

  // and after a failed lookup together with failed students a retry sends both again
  backend(failing, failing)
  open()
  await screen.findByRole('alert')
  await waitFor(() => expect(lookups()).toHaveLength(1))
  backend(some)
  fireEvent.click(tryAgain())
  await screen.findByRole('table', { name: en.students.table })
  expect(studentCalls()).toHaveLength(2)
  await heading('Anna Smith')
  expect(lookups()).toHaveLength(2)
})

test('[web-admin-teachers/R7-S9] The teacher is not found', async () => {
  for (const id of ['unknown', 'bad%20id', 'a-student-id']) {
    for (const language of ['en', 'ru'] as const) {
      // given
      const copy = language === 'en' ? en : ru
      await setUiLanguage(language)
      backend(gone, list(teacher()), {
        [`admin/teachers/${id}/students`]: gone,
      })

      // when
      const view = open(`/admin/teachers/${id}`)

      // then
      const title = await heading(copy.adminTeacher.titleFallback)
      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toBe(copy.adminTeacher.notFound)
      expect(screen.queryByRole('table')).toBeNull()
      expect(header().textContent).not.toMatch(/student|ученик/)
      expect(screen.getAllByRole('heading', { level: 1 })).toEqual([title])
      expect(
        screen.getByRole('navigation', { name: copy.rail.label }),
      ).toBeTruthy()
      const back = screen.getByRole('link', {
        name: copy.adminTeacher.toTeachers,
      })
      expect(back.getAttribute('href')).toBe('/admin')

      // when
      fireEvent.click(back)

      // then
      expect(await heading(copy.rail.teachers)).toBeTruthy()
      view.unmount()
    }
  }

  // and a 404 wins over a lookup that found a teacher with that id
  await setUiLanguage('en')
  backend(gone, list(teacher()))
  open()
  expect(await screen.findByText(en.adminTeacher.notFound)).toBeTruthy()
  await waitFor(() => expect(lookups()).toHaveLength(1))
  expect(
    screen.getByRole('heading', { name: en.adminTeacher.titleFallback }),
  ).toBeTruthy()
})

test('[web-admin-teachers/R7-S10] A reload or a direct open finds the title by lookup', async () => {
  // given a non-empty list and a held lookup: the students show under "Teacher"
  const held = pending()
  backend(some, () => held.promise)
  let view = open()
  await screen.findByRole('table', { name: en.students.table })
  expect(screen.getByRole('heading', { name: en.adminTeacher.titleFallback }))
  expect(lookups()).toHaveLength(1)
  expect(studentCalls()).toHaveLength(1)

  // when the lookup arrives
  held.finish(page([teacher()]))

  // then the title changes
  expect(await heading('Anna Smith')).toBeTruthy()
  view.unmount()

  // and an empty list waits for the lookup, then shows the sentence for the flag
  for (const [active, sentence] of [
    [false, en.adminTeacher.emptyDeactivated],
    [true, en.adminTeacher.empty],
  ] as const) {
    const lookup = pending()
    backend(none, () => lookup.promise)
    view = open()
    await screen.findByText(en.ui.loading)
    expect(status().textContent).toBe('')
    lookup.finish(page([teacher({ active })]))
    expect(await screen.findByText(sentence, { selector: 'p' })).toBeTruthy()
    expect(await heading('Anna Smith')).toBeTruthy()
    view.unmount()
  }

  // and a lookup that finds no such teacher, or fails, leaves the title and shows no error
  for (const answer of [() => page([teacher({ id: 'other' })]), failing]) {
    backend(some, answer)
    view = open()
    await screen.findByRole('table', { name: en.students.table })
    await waitFor(() => expect(lookups()).toHaveLength(1))
    await act(async () => {})
    expect(
      screen.getByRole('heading', { name: en.adminTeacher.titleFallback }),
    ).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    view.unmount()
    fetchMock.mockClear()
  }
  backend(none, failing)
  open()
  expect(
    await screen.findByText(en.adminTeacher.empty, { selector: 'p' }),
  ).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('[web-admin-teachers/R7-S11] Back on a phone keeps the search and page of the list', async () => {
  // given the list for ?q=an&page=2 (0-based page 1)
  const teachers = (query: URLSearchParams) => {
    expect(query.get('size')).not.toBeNull()
    // 25 teachers in the list; the lookup (size 100) reads them all
    return Response.json({
      items: [teacher()],
      total: query.get('size') === '20' ? 25 : 1,
    })
  }
  backend(some, teachers)
  open('/admin?q=an&page=2', false)
  const link = await screen.findByRole('link', { name: 'Anna Smith' })

  // when
  fireEvent.click(link)

  // then the title bar has the parent line, the back button and the name
  const title = await heading('Anna Smith')
  await screen.findByRole('table', { name: en.students.table })
  expect(router.where).toBe(`/admin/teachers/${ENCODED}`)
  const parent = within(main()).getByText(en.rail.teachers, { selector: 'p' })
  expect(parent).toBeTruthy()
  const back = document.querySelector('[data-frame-back]') as HTMLElement
  expect(back).toBeTruthy()
  expect(title).toBeTruthy()

  // when the back button is pressed
  fireEvent.click(back)

  // then the list is back with the search and page, and its h1 is focused
  const listTitle = await heading(en.rail.teachers)
  expect(router.where).toBe('/admin?q=an&page=2')
  expect(
    (await screen.findByRole('searchbox')) as HTMLInputElement,
  ).toHaveProperty('value', 'an')
  await waitFor(() => expect(document.activeElement).toBe(listTitle))
  cleanup()

  // and a direct open, or a `from` that does not start with `?`, goes back to /admin
  for (const path of [`/admin/teachers/${ENCODED}`, '/admin?']) {
    backend(some, teachers)
    open(path, false)
    if (path === '/admin?') {
      fireEvent.click(await screen.findByRole('link', { name: 'Anna Smith' }))
    }
    await screen.findByRole('table', { name: en.students.table })
    fireEvent.click(document.querySelector('[data-frame-back]') as HTMLElement)
    await heading(en.rail.teachers)
    expect(router.where?.split('?')[0]).toBe('/admin')
    cleanup()
  }

  // and at 64rem and wider there is no back button
  backend(some, teachers)
  open(`/admin/teachers/${ENCODED}`, true)
  await screen.findByRole('table', { name: en.students.table })
  expect(document.querySelector('[data-frame-back]')).toBeNull()
})

test('[web-admin-teachers/R7-S12] The result is announced once per load', async () => {
  // records every text the status region takes
  async function watch() {
    await screen.findByRole('status')
    const texts: string[] = [status().textContent ?? '']
    const observer = new MutationObserver(() =>
      texts.push(status().textContent ?? ''),
    )
    observer.observe(status(), {
      childList: true,
      characterData: true,
      subtree: true,
    })
    return {
      announced: () => texts.filter((text) => text !== ''),
      stop: () => observer.disconnect(),
    }
  }

  // given three students
  const first = pending()
  backend(() => first.promise)
  let view = open()
  let watcher = await watch()
  expect(status().textContent).toBe('')
  first.finish(
    Response.json([
      student({ id: '1' }),
      student({ id: '2', name: 'Two' }),
      student({ id: '3', name: 'Three' }),
    ]),
  )
  await screen.findByRole('table', { name: en.students.table })
  expect(watcher.announced()).toEqual([counts.en(3)])
  // the same text, once on the page besides the status region
  expect(
    [...main().querySelectorAll('*')].filter(
      (element) =>
        element.children.length === 0 &&
        element.getAttribute('role') !== 'status' &&
        element.textContent === counts.en(3),
    ),
  ).toHaveLength(1)
  watcher.stop()
  view.unmount()

  // none (with a pending lookup first)
  const held = pending()
  backend(none, () => held.promise)
  view = open()
  watcher = await watch()
  await screen.findByText(en.ui.loading)
  expect(watcher.announced()).toEqual([])
  held.finish(page([teacher()]))
  expect(
    await screen.findByText(en.adminTeacher.empty, { selector: 'p' }),
  ).toBeTruthy()
  expect(watcher.announced()).toEqual([en.adminTeacher.empty])
  watcher.stop()
  view.unmount()

  // a failed first load, then a successful Try again
  backend(failing)
  open()
  watcher = await watch()
  await screen.findByRole('alert')
  expect(watcher.announced()).toEqual([])
  backend(some)
  fireEvent.click(tryAgain())
  await screen.findByRole('table', { name: en.students.table })
  expect(watcher.announced()).toEqual([counts.en(2)])
  watcher.stop()
})

test('[web-admin-teachers/R7-S14] Only an admin reaches the page', async () => {
  for (const role of ['TEACHER', 'STUDENT']) {
    // given
    backend(some, list(teacher()), {}, role)

    // when
    const view = open()

    // then the guard sends them to their own page
    await heading(role === 'TEACHER' ? en.rail.courses : en.cabinet.student)
    expect(studentCalls()).toHaveLength(0)
    view.unmount()
  }

  // and a signed-out visitor is sent to the login page
  backend(some, list(teacher()), { me: () => problem(401, 'UNAUTHENTICATED') })
  open()
  await heading(en.login.title)
  expect(studentCalls()).toHaveLength(0)
})

test('[web-admin-teachers/R7-S15] Session ends on the teacher page', async () => {
  // given a failed load, then Try again gets 401 (a real browser history, as the remembered path is read from it)
  backend(failing)
  setWide(true)
  window.history.pushState({}, '', `/admin/teachers/${ENCODED}`)
  render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
  await screen.findByRole('alert')
  let ended = true
  backend(
    () => (ended ? problem(401, 'UNAUTHENTICATED') : some()),
    list(teacher()),
    {
      me: () => (ended ? problem(401, 'UNAUTHENTICATED') : user('ADMIN')),
      'auth/login': () => {
        ended = false
        return user('ADMIN')
      },
    },
  )

  // when
  fireEvent.click(tryAgain())

  // then
  expect(await heading(en.login.title)).toBeTruthy()
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()

  // and after logging in again the teacher page is shown, at its path
  fireEvent.change(screen.getByLabelText(en.login.email), {
    target: { value: 'a@example.com' },
  })
  fireEvent.change(screen.getByLabelText(en.login.password), {
    target: { value: 'secret-pass' },
  })
  fireEvent.click(screen.getByRole('button', { name: en.login.submit }))
  expect(await heading('Anna Smith')).toBeTruthy()
  expect(window.location.pathname).toBe(`/admin/teachers/${ENCODED}`)
  cleanup()
  window.history.pushState({}, '', '/')

  // and a reload that gets 401 does the same
  backend(() => problem(401, 'UNAUTHENTICATED'), list(teacher()))
  open()
  expect(await heading(en.login.title)).toBeTruthy()
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
})

test('[web-client/R36-S11] A failed Log out shows an error on the admin teacher page', async () => {
  const failures: Array<[string, Handler]> = [
    ['network error', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['500', failing],
  ]
  for (const wide of [true, false]) {
    for (const [name, fail] of failures) {
      // given
      backend(some, list(teacher()), { 'auth/logout': fail })
      const view = open(`/admin/teachers/${ENCODED}`, wide)
      await screen.findByRole('table', { name: en.students.table })
      const trigger = await screen.findByRole('button', {
        name: en.header.profile,
      })
      fireEvent.click(trigger)
      const menu = screen.getByRole('menu')

      // when
      fireEvent.click(
        within(menu).getByRole('menuitem', { name: en.header.logout }),
      )

      // then
      const alert = await within(main()).findByRole('alert')
      expect(alert.textContent, name).toBe(en.header.logoutError)
      const h1 = within(main()).getByRole('heading', { level: 1 })
      expect(
        h1.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(menu.hidden).toBe(true)
      expect(document.activeElement).toBe(trigger)
      view.unmount()
    }
  }
})
