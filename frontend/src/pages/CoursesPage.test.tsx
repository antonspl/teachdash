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

function jsonPage(items: unknown[]) {
  return json({ items, total: items.length })
}

function problem(status: number, code: string, errors?: unknown[]) {
  return new Response(JSON.stringify({ status, code, errors }), {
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

function course(over: Record<string, unknown> = {}) {
  return {
    id: '100',
    title: 'English B1',
    instructionLanguage: 'en',
    targetLanguage: null,
    ...over,
  }
}

type Route = (init: RequestInit) => Response | Promise<Response>

const contentLanguages = [
  { code: 'de', content: false },
  { code: 'en', content: true },
  { code: 'ru', content: true },
]

// Answers by "METHOD path" (a PATCH on a course is "PATCH teacher/courses/<id>").
function backend(routes: Record<string, Route> = {}) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${String(url).replace('/api/', '').split('?')[0]}`
    if (routes[key]) {
      return Promise.resolve(routes[key](init))
    }
    if (key === 'GET me') {
      return Promise.resolve(json(teacher))
    }
    if (key === 'GET languages') {
      return Promise.resolve(json(contentLanguages))
    }
    if (key === 'GET teacher/courses') {
      return Promise.resolve(jsonPage([course()]))
    }
    return Promise.resolve(problem(500, 'INTERNAL_ERROR'))
  })
}

function calls(method: string, path: string) {
  return fetchMock.mock.calls.filter(
    (call: unknown[]) =>
      String(call[0]).split('?')[0] === `/api/${path}` &&
      ((call[1] as RequestInit | undefined)?.method ?? 'GET') === method,
  )
}

function bodyOf(call: unknown[]) {
  return JSON.parse((call[1] as RequestInit).body as string) as unknown
}

function open() {
  window.history.replaceState(null, '', '/teacher')
  return render(
    <MemoryRouter initialEntries={['/teacher']}>
      <App />
    </MemoryRouter>,
  )
}

async function addButton() {
  return screen.findByRole<HTMLButtonElement>('button', {
    name: en.courses.add,
  })
}

async function openCreate() {
  fireEvent.click(await addButton())
  const dialog = await screen.findByRole('dialog')
  await within(dialog).findAllByRole('option', { name: 'Russian' })
  return dialog
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function submitCreate() {
  fireEvent.click(
    screen.getByRole('button', { name: en.courses.create.submit }),
  )
}

function titleField() {
  return screen.getByLabelText<HTMLInputElement>(en.courses.create.titleLabel)
}

function rows() {
  const table = screen.getByRole('table', { name: en.courses.tableLabel })
  return within(table).getAllByRole('row').slice(1)
}

function rowTitles() {
  return rows().map((row) => within(row).getAllByRole('cell')[0].textContent)
}

async function rowTitlesLoaded() {
  await screen.findByRole('table', { name: en.courses.tableLabel })
  return rowTitles()
}

function held() {
  let release: (response: Response) => void = () => undefined
  const response = new Promise<Response>((resolve) => {
    release = resolve
  })
  return { response, release }
}

test('[web-content-structure/R1-S1] Each course is shown with its title and language', async () => {
  setWide(true)
  backend({
    'GET teacher/courses': () =>
      jsonPage([
        course(),
        course({
          id: '101',
          title: 'Russian for beginners',
          targetLanguage: 'ru',
        }),
      ]),
  })
  open()

  const table = await screen.findByRole('table', {
    name: en.courses.tableLabel,
  })
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(
    screen.getByRole('heading', { level: 1, name: en.courses.tableLabel }),
  ).toBeTruthy()
  expect(await addButton()).toBeTruthy()
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent),
  ).toEqual([
    en.courses.columns.title,
    en.courses.columns.language,
    en.courses.columns.actions,
  ])
  const [first, second] = rows()
  expect(within(first).getAllByRole('cell')[0].textContent).toBe('English B1')
  expect(
    within(first)
      .getByRole('link', { name: 'English B1' })
      .getAttribute('href'),
  ).toBe('/teacher/courses/100')
  expect(
    within(second)
      .getByRole('link', { name: 'Russian for beginners' })
      .getAttribute('href'),
  ).toBe('/teacher/courses/101')
  expect(within(first).getAllByRole('cell')[1].textContent).toBe('English')
  expect(within(second).getAllByRole('cell')[1].textContent).toBe(
    'EnglishTarget language: Russian',
  )
  expect(
    within(first).getByRole('button', { name: 'Rename: English B1' }),
  ).toBeTruthy()
  expect(
    within(second).getByRole('button', {
      name: 'Rename: Russian for beginners',
    }),
  ).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: en.rail.courses })
      .getAttribute('aria-current'),
  ).toBe('page')
})

test('[web-content-structure/R5-S1] A course title opens the course page', async () => {
  setWide(true)
  backend({
    'GET teacher/courses/100': () => json(course()),
    'GET teacher/courses/100/lessons': () => json([]),
  })
  open()

  const link = await screen.findByRole('link', { name: 'English B1' })
  fireEvent.click(link)

  const heading = await screen.findByRole('heading', {
    level: 1,
    name: 'English B1',
  })
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  await waitFor(() => expect(document.activeElement).toBe(heading))
  expect(
    await screen.findByRole('button', { name: en.lessons.add }),
  ).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: en.rail.courses })
      .getAttribute('aria-current'),
  ).toBe('page')
})

test('[web-content-structure/R1-S3] No courses yet', async () => {
  backend({ 'GET teacher/courses': () => jsonPage([]) })
  open()

  expect(await screen.findByText(en.courses.empty)).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.getAllByRole('button', { name: en.courses.add })).toHaveLength(
    1,
  )
})

test('[web-content-structure/R1-S4] Loading and a failed load', async () => {
  const list = held()
  backend({ 'GET teacher/courses': () => list.response })
  const view = open()

  expect(await screen.findByText(en.ui.loading)).toBeTruthy()
  expect(await addButton()).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  list.release(jsonPage([course()]))
  await rowTitlesLoaded()
  view.unmount()
  fetchMock.mockReset()

  let failing = true
  backend({
    'GET teacher/courses': () =>
      failing ? problem(500, 'INTERNAL_ERROR') : jsonPage([course()]),
  })
  open()
  expect((await screen.findByRole('alert')).textContent).toContain(
    en.courses.loadFailed,
  )
  expect(await addButton()).toBeTruthy()
  failing = false
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  expect(await rowTitlesLoaded()).toEqual(['English B1'])
})

test('[web-content-structure/R1-S5] The session ends during a request', async () => {
  backend({ 'GET teacher/courses': () => problem(401, 'UNAUTHENTICATED') })
  open()
  expect(
    await screen.findByRole('heading', { name: en.login.title }),
  ).toBeTruthy()

  cleanup()
  fetchMock.mockReset()
  backend({ 'POST teacher/courses': () => problem(401, 'UNAUTHENTICATED') })
  open()
  await openCreate()
  type(en.courses.create.titleLabel, 'Reading club')
  type(en.courses.create.language, 'en')
  submitCreate()
  expect(
    await screen.findByRole('heading', { name: en.login.title }),
  ).toBeTruthy()

  cleanup()
  fetchMock.mockReset()
  backend({
    'PATCH teacher/courses/100': () => problem(401, 'UNAUTHENTICATED'),
  })
  open()
  fireEvent.click(
    await screen.findByRole('button', { name: 'Rename: English B1' }),
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Rename' }))
  expect(
    await screen.findByRole('heading', { name: en.login.title }),
  ).toBeTruthy()
})

test('[web-content-structure/R2-S1] The dialog offers only content languages', async () => {
  backend()
  open()
  const dialog = await openCreate()

  expect(within(dialog).getByText(en.courses.create.title)).toBeTruthy()
  expect(document.activeElement).toBe(titleField())
  const instruction = within(dialog).getByLabelText<HTMLSelectElement>(
    en.courses.create.language,
  )
  expect(instruction.value).toBe('')
  const names = (select: HTMLElement) =>
    within(select)
      .getAllByRole('option')
      .filter((option) => !(option as HTMLOptionElement).hidden)
      .map((option) => option.textContent)
  expect(names(instruction)).toEqual(['English', 'Russian'])
  const target = within(dialog).getByLabelText<HTMLSelectElement>(
    en.courses.create.targetLanguage,
  )
  expect(target.value).toBe('')
  expect(names(target)).toEqual(['None', 'English', 'Russian'])
  const hint = within(dialog).getByText(en.courses.create.languageHint)
  for (const select of [instruction, target]) {
    expect(select.getAttribute('aria-describedby')).toContain(hint.id)
  }
  const submit = within(dialog).getByRole('button', {
    name: en.courses.create.submit,
  })
  expect(submit.querySelector('svg')).toBeNull()
  expect(
    within(dialog).getByRole('button', { name: en.courses.create.cancel }),
  ).toBeTruthy()
})

test('[web-content-structure/R2-S2] A course is created without a target language', async () => {
  backend({
    'POST teacher/courses': () =>
      json(course({ id: '102', title: 'Reading club' }), 201),
  })
  open()
  await rowTitlesLoaded()
  const add = await addButton()
  await openCreate()
  type(en.courses.create.titleLabel, 'Reading club')
  type(en.courses.create.language, 'en')
  submitCreate()

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(bodyOf(calls('POST', 'teacher/courses')[0])).toEqual({
    title: 'Reading club',
    instructionLanguage: 'en',
    targetLanguage: null,
  })
  expect(rowTitles()).toEqual(['Reading club', 'English B1'])
  expect(calls('GET', 'teacher/courses')).toHaveLength(1)
  expect(screen.getByRole('status').textContent).toBe(
    'Course “Reading club” added.',
  )
  await waitForFocus(add)
  expect(document.activeElement).toBe(add)
})

test('A course created before the first list answers is not overwritten by the late answer', async () => {
  const first = held()
  let lists = 0
  backend({
    'GET teacher/courses': () =>
      ++lists === 1
        ? first.response
        : jsonPage([course({ id: '102', title: 'Reading club' }), course()]),
    'POST teacher/courses': () =>
      json(course({ id: '102', title: 'Reading club' }), 201),
  })
  open()
  await openCreate()
  type(en.courses.create.titleLabel, 'Reading club')
  type(en.courses.create.language, 'en')
  submitCreate()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  first.release(jsonPage([course()]))

  await waitFor(() =>
    expect(rowTitles()).toEqual(['Reading club', 'English B1']),
  )
  expect(screen.getByRole('status').textContent).toBe(
    'Course “Reading club” added.',
  )
})

test('A course created after a failed first load reloads the list instead of showing one row', async () => {
  let lists = 0
  backend({
    'GET teacher/courses': () =>
      ++lists === 1
        ? problem(500, 'INTERNAL_ERROR')
        : jsonPage([course({ id: '102', title: 'Reading club' }), course()]),
    'POST teacher/courses': () =>
      json(course({ id: '102', title: 'Reading club' }), 201),
  })
  open()
  expect((await screen.findByRole('alert')).textContent).toContain(
    en.courses.loadFailed,
  )
  await openCreate()
  type(en.courses.create.titleLabel, 'Reading club')
  type(en.courses.create.language, 'en')
  submitCreate()

  await waitFor(() =>
    expect(rowTitles()).toEqual(['Reading club', 'English B1']),
  )
  expect(screen.queryByText(en.courses.loadFailed)).toBeNull()
})

test('[web-content-structure/R2-S3] A course is created with a target language', async () => {
  backend({
    'POST teacher/courses': () =>
      json(
        course({
          id: '102',
          title: 'Russian for beginners',
          targetLanguage: 'ru',
        }),
        201,
      ),
  })
  open()
  await openCreate()
  type(en.courses.create.titleLabel, 'Russian for beginners')
  type(en.courses.create.language, 'en')
  type(en.courses.create.targetLanguage, 'ru')
  submitCreate()

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(bodyOf(calls('POST', 'teacher/courses')[0])).toMatchObject({
    instructionLanguage: 'en',
    targetLanguage: 'ru',
  })
  expect(within(rows()[0]).getAllByRole('cell')[1].textContent).toBe(
    'EnglishTarget language: Russian',
  )
})

test('[web-content-structure/R2-S4] Missing fields are reported by the backend under their fields', async () => {
  backend({
    'POST teacher/courses': () =>
      problem(400, 'VALIDATION_FAILED', [
        { field: 'title', code: 'REQUIRED' },
        { field: 'instructionLanguage', code: 'REQUIRED' },
      ]),
  })
  open()
  const dialog = await openCreate()
  submitCreate()

  expect(await within(dialog).findByText(en.fieldErrors.REQUIRED)).toBeTruthy()
  expect(
    within(dialog).getByText(en.courses.errors.languageRequired),
  ).toBeTruthy()
  expect(calls('POST', 'teacher/courses')).toHaveLength(1)
  const language = within(dialog).getByLabelText(en.courses.create.language)
  expect(titleField().getAttribute('aria-invalid')).toBe('true')
  expect(language.getAttribute('aria-invalid')).toBe('true')
  expect(language.getAttribute('aria-describedby')).toContain(
    within(dialog).getByText(en.courses.errors.languageRequired).id,
  )
  expect(within(dialog).queryByRole('alert')).toBeNull()
  await waitFor(() => expect(document.activeElement).toBe(titleField()))
})

test('[web-content-structure/R2-S5] A title the teacher already uses', async () => {
  backend({
    'POST teacher/courses': () =>
      problem(409, 'TITLE_TAKEN', [{ field: 'title', code: 'TITLE_TAKEN' }]),
  })
  open()
  const dialog = await openCreate()
  type(en.courses.create.titleLabel, 'English B1')
  type(en.courses.create.language, 'en')
  submitCreate()

  expect(
    await within(dialog).findByText(en.courses.errors.titleTaken),
  ).toBeTruthy()
  expect(titleField().getAttribute('aria-invalid')).toBe('true')
  await waitFor(() => expect(document.activeElement).toBe(titleField()))
  expect(titleField().value).toBe('English B1')
  expect(
    within(dialog).getByLabelText<HTMLSelectElement>(en.courses.create.language)
      .value,
  ).toBe('en')
  expect(within(dialog).queryByRole('alert')).toBeNull()
})

test.each(['instructionLanguage', 'targetLanguage'])(
  '[web-content-structure/R2-S6] A language the backend rejects is shown on the language field (%s)',
  async (field) => {
    backend({
      'POST teacher/courses': () =>
        problem(400, 'VALIDATION_FAILED', [
          { field, code: 'UNSUPPORTED_COURSE_LANGUAGE' },
        ]),
    })
    open()
    const dialog = await openCreate()
    type(en.courses.create.titleLabel, 'Reading club')
    type(en.courses.create.language, 'en')
    type(en.courses.create.targetLanguage, 'ru')
    submitCreate()

    expect(
      await within(dialog).findByText(en.courses.errors.languageUnsupported),
    ).toBeTruthy()
    const label =
      field === 'instructionLanguage'
        ? en.courses.create.language
        : en.courses.create.targetLanguage
    const select = within(dialog).getByLabelText(label)
    expect(select.getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(select))
    expect(within(dialog).queryByRole('alert')).toBeNull()
    expect(titleField().value).toBe('Reading club')
  },
)

test('[web-content-structure/R2-S7] The course limit is shown as a banner', async () => {
  const twenty = Array.from({ length: 20 }, (_, index) =>
    course({ id: String(index), title: `Course ${index + 1}` }),
  )
  backend({
    'GET teacher/courses': () => jsonPage(twenty),
    'POST teacher/courses': () => problem(409, 'COURSE_LIMIT_REACHED'),
  })
  open()
  await rowTitlesLoaded()
  const dialog = await openCreate()
  type(en.courses.create.titleLabel, 'Course 21')
  type(en.courses.create.language, 'en')
  const submit = screen.getByRole<HTMLButtonElement>('button', {
    name: en.courses.create.submit,
  })
  expect(submit.disabled).toBe(false)
  submitCreate()

  expect((await within(dialog).findByRole('alert')).textContent).toBe(
    en.errors.COURSE_LIMIT_REACHED,
  )
  expect(dialog.querySelector('[aria-invalid="true"]')).toBeNull()
  expect(titleField().value).toBe('Course 21')
  expect(rows()).toHaveLength(20)
})

test('[web-content-structure/R2-S8] Another failure shows the generic banner', async () => {
  backend({ 'POST teacher/courses': () => problem(500, 'INTERNAL_ERROR') })
  open()
  const dialog = await openCreate()
  type(en.courses.create.titleLabel, 'Reading club')
  type(en.courses.create.language, 'en')
  submitCreate()

  expect((await within(dialog).findByRole('alert')).textContent).toBe(
    en.errors.INTERNAL_ERROR,
  )
  expect(dialog.querySelector('[aria-invalid="true"]')).toBeNull()
  expect(titleField().value).toBe('Reading club')
})

test('[web-content-structure/R2-S9] The dialog is locked while the request runs', async () => {
  const create = held()
  backend({ 'POST teacher/courses': () => create.response })
  open()
  const dialog = await openCreate()
  type(en.courses.create.titleLabel, 'Reading club')
  type(en.courses.create.language, 'en')
  submitCreate()

  const submit = await within(dialog).findByRole<HTMLButtonElement>('button', {
    name: en.courses.create.submitting,
  })
  expect(submit.disabled).toBe(true)
  expect(submit.getAttribute('aria-busy')).toBe('true')
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: en.courses.create.cancel,
    }).disabled,
  ).toBe(true)
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: en.ui.closeDialog,
    }).disabled,
  ).toBe(true)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('dialog')).toBeTruthy()
  create.release(json(course({ id: '102', title: 'Reading club' }), 201))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('[web-content-structure/R2-S10] The language list fails to load', async () => {
  let failing = true
  backend({
    'GET languages': () =>
      failing ? problem(500, 'INTERNAL_ERROR') : json(contentLanguages),
  })
  open()
  fireEvent.click(await addButton())
  const dialog = await screen.findByRole('dialog')

  expect(await within(dialog).findByText(en.languages.loadFailed)).toBeTruthy()
  expect(within(dialog).getAllByText(en.languages.loadFailed)).toHaveLength(1)
  expect(
    within(dialog).getAllByRole('button', { name: en.ui.tryAgain }),
  ).toHaveLength(1)
  expect(calls('GET', 'languages')).toHaveLength(1)
  expect(titleField().disabled).toBe(false)
  failing = false
  fireEvent.click(within(dialog).getByRole('button', { name: en.ui.tryAgain }))
  await within(dialog).findAllByRole('option', { name: 'Russian' })
  expect(calls('GET', 'languages')).toHaveLength(2)
  expect(
    within(dialog).getAllByRole('option', { name: 'Russian' }),
  ).toHaveLength(2)
})

test('[web-content-structure/R2-S11] Cancel and Escape close the dialog without a request', async () => {
  backend()
  open()
  await rowTitlesLoaded()
  const add = await addButton()

  for (const close of ['cancel', 'escape']) {
    const dialog = await openCreate()
    type(en.courses.create.titleLabel, 'Reading club')
    if (close === 'cancel') {
      fireEvent.click(
        within(dialog).getByRole('button', { name: en.courses.create.cancel }),
      )
    } else {
      fireEvent(dialog, new Event('cancel', { cancelable: true }))
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitForFocus(add)
    expect(document.activeElement).toBe(add)
  }
  expect(calls('POST', 'teacher/courses')).toHaveLength(0)
  expect(rowTitles()).toEqual(['English B1'])
  await openCreate()
  expect(titleField().value).toBe('')
})

test.each([
  [[{ field: 'title', code: 'SOMETHING_NEW' }]],
  [[{ field: 'color', code: 'REQUIRED' }]],
])(
  '[web-content-structure/R2-S13] A field error the form cannot place shows the form-level banner',
  async (errors) => {
    backend({
      'POST teacher/courses': () => problem(400, 'VALIDATION_FAILED', errors),
    })
    open()
    const dialog = await openCreate()
    type(en.courses.create.titleLabel, 'Reading club')
    type(en.courses.create.language, 'en')
    submitCreate()

    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      en.errors.VALIDATION_FAILED,
    )
    expect(dialog.querySelector('[aria-invalid="true"]')).toBeNull()
    expect(titleField().value).toBe('Reading club')
  },
)

async function openRename(title = 'English B1') {
  const opener = await screen.findByRole<HTMLButtonElement>('button', {
    name: `Rename: ${title}`,
  })
  fireEvent.click(opener)
  return { dialog: await screen.findByRole('dialog'), opener }
}

function submitRename() {
  fireEvent.click(
    screen.getByRole('button', { name: en.courses.rename.submit }),
  )
}

test('[web-content-structure/R3-S1] The rename dialog starts with the current title', async () => {
  backend({
    'GET teacher/courses': () =>
      jsonPage([course({ id: '101', title: 'Reading club' }), course()]),
  })
  open()
  const { dialog } = await openRename()

  expect(within(dialog).getByText(en.courses.rename.title)).toBeTruthy()
  expect(titleField().value).toBe('English B1')
  expect(within(dialog).queryByLabelText(en.courses.create.language)).toBeNull()
  expect(within(dialog).getAllByRole('textbox')).toHaveLength(1)
  expect(
    within(dialog).getByRole('button', { name: en.courses.create.cancel }),
  ).toBeTruthy()
  expect(
    within(dialog).getByRole('button', { name: en.courses.rename.submit }),
  ).toBeTruthy()
  expect(document.activeElement).toBe(titleField())
})

test('[web-content-structure/R3-S2] A renamed course changes in place', async () => {
  backend({
    'GET teacher/courses': () =>
      jsonPage([course({ id: '101', title: 'Reading club' }), course()]),
    'PATCH teacher/courses/100': () => json(course({ title: 'English B2' })),
  })
  open()
  const { opener } = await openRename()
  type(en.courses.create.titleLabel, 'English B2')
  submitRename()

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  // The dialog leaves the DOM before its effect hands focus back to the opener.
  await waitFor(() => expect(document.activeElement).toBe(opener))
  expect(bodyOf(calls('PATCH', 'teacher/courses/100')[0])).toEqual({
    title: 'English B2',
  })
  expect(rowTitles()).toEqual(['Reading club', 'English B2'])
  expect(calls('GET', 'teacher/courses')).toHaveLength(1)
  expect(screen.getByRole('status').textContent).toBe(
    'Course renamed to “English B2”.',
  )
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Rename: English B2' }),
  )
  expect(opener.isConnected).toBe(true)
})

test('[web-content-structure/R3-S3] A title the teacher already uses', async () => {
  backend({
    'PATCH teacher/courses/100': () =>
      problem(409, 'TITLE_TAKEN', [{ field: 'title', code: 'TITLE_TAKEN' }]),
  })
  open()
  const { dialog } = await openRename()
  type(en.courses.create.titleLabel, 'Reading club')
  submitRename()

  expect(
    await within(dialog).findByText(en.courses.errors.titleTaken),
  ).toBeTruthy()
  expect(titleField().getAttribute('aria-invalid')).toBe('true')
  await waitFor(() => expect(document.activeElement).toBe(titleField()))
  expect(titleField().value).toBe('Reading club')
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(rowTitles()).toEqual(['English B1'])
})

test('[web-content-structure/R3-S5] Rename failures and the busy state', async () => {
  const patch = held()
  let first = true
  backend({
    'PATCH teacher/courses/100': () => {
      if (first) {
        first = false
        return patch.response
      }
      return problem(500, 'INTERNAL_ERROR')
    },
  })
  open()
  const { dialog } = await openRename()
  type(en.courses.create.titleLabel, 'English B2')
  submitRename()

  const submit = await within(dialog).findByRole<HTMLButtonElement>('button', {
    name: en.courses.rename.submitting,
  })
  expect(submit.disabled).toBe(true)
  expect(submit.getAttribute('aria-busy')).toBe('true')
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: en.courses.create.cancel,
    }).disabled,
  ).toBe(true)
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: en.ui.closeDialog,
    }).disabled,
  ).toBe(true)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('dialog')).toBeTruthy()
  patch.release(problem(500, 'INTERNAL_ERROR'))

  expect((await within(dialog).findByRole('alert')).textContent).toBe(
    en.errors.INTERNAL_ERROR,
  )
  expect(titleField().value).toBe('English B2')
  expect(dialog.querySelector('[aria-invalid="true"]')).toBeNull()
})

test('[web-content-structure/R3-S6] The status is replaced by the next action', async () => {
  backend({
    'POST teacher/courses': () =>
      json(course({ id: '102', title: 'Reading club' }), 201),
    'PATCH teacher/courses/100': () => json(course({ title: 'English B2' })),
  })
  open()
  await openCreate()
  type(en.courses.create.titleLabel, 'Reading club')
  type(en.courses.create.language, 'en')
  submitCreate()
  expect(await screen.findByText('Course “Reading club” added.')).toBeTruthy()

  await openRename()
  type(en.courses.create.titleLabel, 'English B2')
  submitRename()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByRole('status').textContent).toBe(
    'Course renamed to “English B2”.',
  )
  expect(screen.queryByText('Course “Reading club” added.')).toBeNull()

  fireEvent.click(await addButton())
  await screen.findByRole('dialog')
  expect(screen.queryByRole('status')).toBeNull()
})

test('A two-page course list shows every row', async () => {
  const requested: string[] = []
  fetchMock.mockImplementation((url: string) => {
    const [path, query = ''] = String(url).replace('/api/', '').split('?')
    if (path === 'me') {
      return Promise.resolve(json(teacher))
    }
    if (path === 'languages') {
      return Promise.resolve(json(contentLanguages))
    }
    if (path === 'teacher/courses') {
      const page = new URLSearchParams(query).get('page') ?? '0'
      requested.push(page)
      return Promise.resolve(
        page === '0'
          ? json({ items: [course()], total: 2 })
          : json({
              items: [course({ id: '101', title: 'English B2' })],
              total: 2,
            }),
      )
    }
    return Promise.resolve(problem(500, 'INTERNAL_ERROR'))
  })
  open()

  expect(await rowTitlesLoaded()).toEqual(['English B1', 'English B2'])
  expect(requested).toEqual(['0', '1'])
})

test('A bare-array course list answer shows the load-error state, not the empty state', async () => {
  backend({ 'GET teacher/courses': () => json([course()]) })
  open()

  expect(await screen.findByText(en.courses.loadFailed)).toBeTruthy()
  expect(screen.queryByText(en.courses.empty)).toBeNull()
  expect(screen.getByRole('button', { name: en.ui.tryAgain })).toBeTruthy()
})
