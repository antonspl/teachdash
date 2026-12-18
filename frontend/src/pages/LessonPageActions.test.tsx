import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { useLayoutEffect } from 'react'
import { MemoryRouter, useLocation, type InitialEntry } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { App } from '../App'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'

// The lesson actions of the builder (web-content-structure R20): the tree's "Add lesson" with
// the create dialog, the head's "Rename" with the rename dialog, their statuses and their
// focus. The drawer stacking, Escape, the width changes, the head's geometry and the keyboard
// orders in a real browser are in `e2e/lessonMarks.spec.ts`.

const fetchMock = vi.fn()
const realMatchMedia = window.matchMedia
const mediaListeners = new Set<() => void>()
let viewport = 1280

function matchMediaStub(query: string): MediaQueryList {
  const rem = Number(/min-width: (\d+)rem/.exec(query)?.[1] ?? NaN)
  return {
    media: query,
    onchange: null,
    get matches() {
      return Number.isNaN(rem) ? false : viewport >= rem * 16
    },
    addEventListener: (_type: string, listener: () => void) =>
      mediaListeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) =>
      mediaListeners.delete(listener),
    dispatchEvent: () => false,
    addListener() {},
    removeListener() {},
  } as unknown as MediaQueryList
}

function setViewport(width: number) {
  viewport = width
  act(() => mediaListeners.forEach((listener) => listener()))
}

beforeEach(() => {
  // jsdom's `:focus-visible` cannot tell a key from a mouse: every focus counts as a key.
  const matches = Element.prototype.matches
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':focus-visible' ? true : matches.call(this, selector)
  })
  vi.stubGlobal('fetch', fetchMock)
  window.matchMedia = matchMediaStub
  viewport = 1280
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
})

afterEach(async () => {
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  window.matchMedia = realMatchMedia
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function problem(status: number, code = 'NOT_FOUND', errors?: unknown[]) {
  return new Response(JSON.stringify({ status, code, errors }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

function row(id: string, title: string, position: number) {
  return { id, title, position, createdAt: '', updatedAt: '' }
}

const theory = (id: string, text: string, position = 1) => ({
  id,
  type: 'theory',
  title: null,
  payload: { text },
  position,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})

const teacher = {
  id: '1',
  name: 'Anna Smith',
  email: 'anna@example.com',
  role: 'TEACHER',
  timeZone: 'UTC',
}

const LESSONS = 'teacher/courses/c1/lessons'
const PARTS = `${LESSONS}/l1/parts`

// The course "English B1" with "Greetings" (its parts "Vocabulary" and "Dialogues", two items
// each) and "At the market".
const lessonList = [row('l1', 'Greetings', 1), row('l2', 'At the market', 2)]
const partList = [row('p1', 'Vocabulary', 1), row('p2', 'Dialogues', 2)]
const itemsOf: Record<string, ReturnType<typeof theory>[]> = {
  p1: [theory('v1', 'Hello'), theory('v2', 'Goodbye', 2)],
  p2: [theory('d1', 'At the door'), theory('d2', 'On the phone', 2)],
}
const pastSimple = row('l3', 'Past simple', 3)

type Route = (init: RequestInit) => Response | Promise<Response>

// Answers by "METHOD path"; the default is the happy path of the lesson "Greetings", and a
// create answers 201 with "Past simple" at position 3.
function backend(routes: Record<string, Route> = {}) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    const path = String(url).replace('/api/', '')
    const key = `${init.method ?? 'GET'} ${path}`
    if (routes[key]) return Promise.resolve(routes[key](init))
    return Promise.resolve(answer(key))
  })
}

function answer(key: string): Response {
  if (key === 'GET me') return json(teacher)
  if (key === 'GET teacher/courses/c1') {
    return json({
      id: 'c1',
      title: 'English B1',
      instructionLanguage: 'en',
      targetLanguage: null,
    })
  }
  if (key === `GET ${LESSONS}`) return json(lessonList)
  if (key === `POST ${LESSONS}`) return json(pastSimple, 201)
  if (key === `GET ${PARTS}`) return json(partList)
  if (key === `GET ${LESSONS}/l2/parts`) return json([])
  const match =
    /^GET teacher\/courses\/c1\/lessons\/l1\/parts\/(\w+)\/items$/.exec(key)
  if (match) return json(itemsOf[match[1]] ?? [])
  return problem(404)
}

// A request that answers when `release` is called.
function held(answerWith: () => Response) {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  return {
    route: (async () => {
      await gate
      return answerWith()
    }) as Route,
    release: () => act(() => release()),
  }
}

function calls(method: string, path: string) {
  return (fetchMock.mock.calls as [string, RequestInit | undefined][]).filter(
    ([url, init]) =>
      String(url) === `/api/${path}` && (init?.method ?? 'GET') === method,
  )
}

const seen: { pathname?: string; search?: string; state?: unknown } = {}
function Probe() {
  const location = useLocation()
  useLayoutEffect(() => {
    seen.pathname = location.pathname
    seen.search = location.search
    seen.state = location.state
  })
  return null
}

const lessonPath = '/teacher/courses/c1/lessons/l1'

function open(path = lessonPath) {
  const [pathname, query] = path.split('?')
  const entry: InitialEntry = {
    pathname,
    search: query === undefined ? '' : `?${query}`,
    state: { title: 'Greetings', courseTitle: 'English B1' },
  }
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <Probe />
    </MemoryRouter>,
  )
}

const tree = () => screen.getByRole('navigation', { name: en.tree.label })
const drawer = () => screen.getByRole('dialog', { name: en.tree.label })
const addLessonIn = (container: HTMLElement) =>
  within(container).getByRole<HTMLButtonElement>('button', {
    name: en.lessons.add,
  })
const createDialog = () =>
  screen.getByRole('dialog', { name: en.lessons.create.title })
const titleField = () =>
  within(createDialog()).getByLabelText<HTMLInputElement>(
    en.lessons.create.titleLabel,
  )
const heading = () => screen.getByRole('heading', { level: 1 })
const showLessons = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: en.tree.show })

// The lesson rows of a tree, by their chevrons' names.
const lessonRows = (container: HTMLElement) =>
  within(container)
    .getAllByRole('button', { name: /^Show parts: / })
    .map((chevron) => chevron.getAttribute('aria-label')!.slice(12))

function type(value: string) {
  fireEvent.change(titleField(), { target: { value } })
}

function press(name: string) {
  fireEvent.click(within(createDialog()).getByRole('button', { name }))
}

async function closed() {
  await waitFor(() =>
    expect(
      screen.queryByRole('dialog', { name: en.lessons.create.title }),
    ).toBeNull(),
  )
}

// The head's "Rename" of the open lesson and its dialog.
const renameButton = (title = 'Greetings') =>
  screen.getByRole<HTMLButtonElement>('button', {
    name: `${en.lessons.rename.action}: ${title}`,
  })
const renameDialog = () =>
  screen.getByRole('dialog', { name: en.lessons.rename.title })
const renameField = () =>
  within(renameDialog()).getByLabelText<HTMLInputElement>(
    en.lessons.create.titleLabel,
  )

function typeRename(value: string) {
  fireEvent.change(renameField(), { target: { value } })
}

function pressRename(name: string) {
  fireEvent.click(within(renameDialog()).getByRole('button', { name }))
}

async function renameClosed() {
  await waitFor(() =>
    expect(
      screen.queryByRole('dialog', { name: en.lessons.rename.title }),
    ).toBeNull(),
  )
}

// The rename of "Greetings" answers 200 with `title`.
const renamedTo = (title: string) => () => json(row('l1', title, 1))

async function settled() {
  await screen.findByRole('list', { name: en.parts.listLabel })
  await waitFor(() => expect(screen.queryByText(en.ui.loading)).toBeNull())
}

// The page's own hidden status region (in `main`, not in the drawer).
const pageStatus = () =>
  within(screen.getByRole('main')).queryAllByRole('status')

test('[web-content-structure/R20-S1] "Add lesson" sits below the lessons in the tree', async () => {
  // given the lessons "Greetings", "At the market" and "Past simple", at 80rem and wider
  backend({
    [`GET ${LESSONS}`]: () => json([...lessonList, pastSimple]),
    [`GET ${LESSONS}/l3/parts`]: () => json([]),
  })

  // when the lesson page has loaded
  open()
  await settled()

  // then the tree shows one quiet "Add lesson" with the plus icon after the lesson list
  const add = addLessonIn(tree())
  expect(add.textContent).toBe(en.lessons.add)
  expect(add.querySelector('svg[aria-hidden="true"]')).toBeTruthy()
  const lessons = tree().querySelector('ul')!
  expect(lessons.contains(add)).toBe(false)
  expect(
    lessons.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(lessonRows(tree())).toEqual([
    'Greetings',
    'At the market',
    'Past simple',
  ])
  // and it is the last control of the tree, after the parts listed under "Greetings"
  const controls = tree().querySelectorAll('button, a')
  expect(controls[controls.length - 1]).toBe(add)
  // and the page has no other "Add lesson"
  expect(screen.getAllByRole('button', { name: en.lessons.add })).toEqual([add])
})

test('[web-content-structure/R20-S2] "Add lesson" waits for the lessons', async () => {
  // given the lessons request held
  const lessons = held(() => json(lessonList))
  backend({ [`GET ${LESSONS}`]: lessons.route })

  // when the teacher opens the lesson page at 80rem and wider
  open()
  await screen.findByRole('navigation', { name: en.tree.label })
  await within(tree()).findByText(en.tree.loading)

  // then the tree shows no "Add lesson" until the lessons answer
  expect(
    within(tree()).queryByRole('button', { name: en.lessons.add }),
  ).toBeNull()
  lessons.release()
  await settled()
  expect(addLessonIn(tree())).toBeTruthy()
  expect(lessonRows(tree())).toEqual(['Greetings', 'At the market'])
  cleanup()

  // given, in a second run, the lessons request failing with a server error
  let failing = true
  backend({
    [`GET ${LESSONS}`]: () =>
      failing ? problem(500, 'INTERNAL_ERROR') : json(lessonList),
  })
  open()
  const retry = await screen.findByRole('button', { name: en.ui.tryAgain })

  // then the tree shows the course name only, with no "Add lesson"
  expect(within(tree()).getByText('English B1')).toBeTruthy()
  expect(
    within(tree()).queryByRole('button', { name: en.lessons.add }),
  ).toBeNull()

  // and "Try again" loads the lessons, and "Add lesson" appears below them
  failing = false
  fireEvent.click(retry)
  await settled()
  expect(addLessonIn(tree())).toBeTruthy()
  expect(lessonRows(tree())).toEqual(['Greetings', 'At the market'])
})

test('[web-content-structure/R20-S3] "Add lesson" opens the create dialog', async () => {
  for (const presses of [1, 2]) {
    // given the lesson page with its lessons loaded, at 80rem and wider
    backend()
    open()
    await settled()

    // when the teacher presses "Add lesson" (in the second run twice quickly)
    const add = addLessonIn(tree())
    for (let press = 0; press < presses; press++) fireEvent.click(add)

    // then one dialog "Add a lesson" opens with an empty Title and Cancel, "Create lesson"
    await screen.findByRole('dialog', { name: en.lessons.create.title })
    expect(
      screen.getAllByRole('dialog', { name: en.lessons.create.title }),
    ).toHaveLength(1)
    expect(titleField().value).toBe('')
    expect(
      within(createDialog())
        .getAllByRole('button')
        .map((button) => button.textContent)
        .filter(Boolean),
    ).toEqual([en.lessons.create.cancel, en.lessons.create.submit])
    // and focus is on Title
    await waitFor(() => expect(document.activeElement).toBe(titleField()))
    cleanup()
  }
})

test('[web-content-structure/R20-S4] A lesson created from the tree appears last and the page stays', async () => {
  // given ?item=v2 selected and marked in the tree, and no earlier item action
  backend()
  open(`${lessonPath}?item=v2`)
  await settled()
  const editor = () =>
    screen.getByRole('region', { name: en.items.editor.label })
  await within(editor()).findAllByText('Goodbye')
  const editorText = editor().textContent
  const marked = () =>
    within(tree())
      .queryAllByRole('link', { current: true })
      .map((link) => link.textContent)
  await waitFor(() => expect(marked()).toEqual(['Vocabulary']))
  expect(pageStatus()).toHaveLength(0)

  // when the teacher presses "Add lesson", enters "Past simple" and presses "Create lesson"
  fireEvent.click(addLessonIn(tree()))
  await screen.findByRole('dialog', { name: en.lessons.create.title })

  // then while the dialog is open the page's hidden status region is in the page and empty
  const [region] = pageStatus()
  expect(pageStatus()).toHaveLength(1)
  expect(region.textContent).toBe('')
  type('Past simple')
  press(en.lessons.create.submit)
  await closed()

  // and the request body holds only the title
  const [[, init]] = calls('POST', LESSONS)
  expect(JSON.parse(init!.body as string)).toEqual({ title: 'Past simple' })
  // and "Past simple" is the last lesson row, collapsed, with its link
  expect(lessonRows(tree())).toEqual([
    'Greetings',
    'At the market',
    'Past simple',
  ])
  expect(
    within(tree())
      .getByRole('button', { name: 'Show parts: Past simple' })
      .getAttribute('aria-expanded'),
  ).toBe('false')
  expect(
    within(tree())
      .getByRole('link', { name: 'Past simple' })
      .getAttribute('href'),
  ).toBe('/teacher/courses/c1/lessons/l3')
  // and the page stays on the open lesson with its selection and marker
  expect(seen.pathname).toBe(lessonPath)
  expect(seen.search).toBe('?item=v2')
  expect(heading().textContent).toBe('Greetings')
  expect(screen.getByRole('list', { name: en.parts.listLabel })).toBeTruthy()
  expect(editor().textContent).toBe(editorText)
  expect(marked()).toEqual(['Vocabulary'])
  // and the same region reads the status, and focus is on "Add lesson"
  expect(pageStatus()).toEqual([region])
  expect(region.textContent).toBe('Lesson “Past simple” added.')
  await waitFor(() => expect(document.activeElement).toBe(addLessonIn(tree())))

  // when a second create has the same title
  backend({
    [`POST ${LESSONS}`]: () => json(row('l4', 'Past simple', 4), 201),
  })
  fireEvent.click(addLessonIn(tree()))
  await screen.findByRole('dialog', { name: en.lessons.create.title })

  // then its opening empties the region, and the create shows the status again
  expect(region.textContent).toBe('')
  type('Past simple')
  press(en.lessons.create.submit)
  await closed()
  expect(region.textContent).toBe('Lesson “Past simple” added.')
  expect(lessonRows(tree())).toEqual([
    'Greetings',
    'At the market',
    'Past simple',
    'Past simple',
  ])
  cleanup()

  // given, in a further run, the UI language ru
  await i18next.changeLanguage('ru')
  backend({
    [`POST ${LESSONS}`]: () => json(row('l3', 'Прошедшее время', 3), 201),
  })
  open()
  await screen.findByRole('list', { name: ru.parts.listLabel })

  // when the teacher creates «Прошедшее время» from the tree
  const ruTree = screen.getByRole('navigation', { name: ru.tree.label })
  fireEvent.click(
    await within(ruTree).findByRole('button', { name: ru.lessons.add }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: ru.lessons.create.title,
  })
  fireEvent.change(
    within(dialog).getByLabelText(ru.lessons.create.titleLabel),
    {
      target: { value: 'Прошедшее время' },
    },
  )
  fireEvent.click(
    within(dialog).getByRole('button', { name: ru.lessons.create.submit }),
  )

  // then the status reads in Russian
  await waitFor(() =>
    expect(pageStatus()[0].textContent).toBe(
      'Урок «Прошедшее время» добавлен.',
    ),
  )
})

test('[web-content-structure/R20-S5] Cancel and Escape close the create dialog without a request', async () => {
  // given the create dialog opened from the tree
  backend()
  open()
  await settled()
  const add = addLessonIn(tree())

  for (const close of ['cancel', 'escape']) {
    fireEvent.click(add)
    await screen.findByRole('dialog', { name: en.lessons.create.title })
    type('Past simple')

    // when the teacher presses Cancel, and in a second run Escape
    if (close === 'cancel') {
      press(en.lessons.create.cancel)
    } else {
      fireEvent(createDialog(), new Event('cancel', { cancelable: true }))
    }

    // then the dialog closes, the tree is unchanged and focus is on "Add lesson"
    await closed()
    expect(lessonRows(tree()), close).toEqual(['Greetings', 'At the market'])
    await waitFor(() => expect(document.activeElement).toBe(add))
  }
  // and no request was sent
  expect(calls('POST', LESSONS)).toHaveLength(0)
})

test('[web-content-structure/R20-S6] Create errors stay in the dialog as on the course page', async () => {
  const runs: { name: string; answer: () => Response; message: string }[] = [
    ...['REQUIRED', 'TOO_LONG', 'INVALID_FORMAT'].map((code) => ({
      name: code,
      answer: () =>
        problem(400, 'VALIDATION_FAILED', [{ field: 'title', code }]),
      message: en.fieldErrors[code as keyof typeof en.fieldErrors],
    })),
    {
      name: 'limit',
      answer: () => problem(409, 'LESSON_LIMIT_REACHED'),
      message: en.errors.LESSON_LIMIT_REACHED,
    },
    {
      name: '500',
      answer: () => problem(500, 'INTERNAL_ERROR'),
      message: en.errors.INTERNAL_ERROR,
    },
  ]
  for (const run of runs) {
    // given the create request answered with the run's failure
    backend({ [`POST ${LESSONS}`]: run.answer })
    open()
    await settled()
    fireEvent.click(addLessonIn(tree()))
    await screen.findByRole('dialog', { name: en.lessons.create.title })
    type('Past simple')

    // when the teacher presses "Create lesson"
    press(en.lessons.create.submit)

    // then the message shows: under Title for a field code, else as a banner
    const message = await within(createDialog()).findByText(run.message)
    if (['limit', '500'].includes(run.name)) {
      expect(
        within(createDialog()).getByRole('alert').textContent,
        run.name,
      ).toBe(run.message)
      expect(createDialog().querySelector('[aria-invalid="true"]')).toBeNull()
    } else {
      expect(titleField().getAttribute('aria-invalid'), run.name).toBe('true')
      expect(titleField().getAttribute('aria-describedby')).toContain(
        message.id,
      )
      await waitFor(() => expect(document.activeElement).toBe(titleField()))
    }
    // and the dialog stays open with the title, the tree and the page unchanged
    expect(titleField().value, run.name).toBe('Past simple')
    expect(lessonRows(tree())).toEqual(['Greetings', 'At the market'])
    expect(heading().textContent).toBe('Greetings')
    expect(seen.pathname).toBe(lessonPath)
    expect(calls('POST', LESSONS)).toHaveLength(1)
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-structure/R20-S7] The create dialog is locked while the request runs', async () => {
  // given the create request held
  const create = held(() => json(pastSimple, 201))
  backend({ [`POST ${LESSONS}`]: create.route })
  open()
  await settled()
  fireEvent.click(addLessonIn(tree()))
  await screen.findByRole('dialog', { name: en.lessons.create.title })
  type('Past simple')

  // when the teacher presses "Create lesson", and presses it again
  press(en.lessons.create.submit)
  const submit = await within(createDialog()).findByRole<HTMLButtonElement>(
    'button',
    { name: en.lessons.create.submitting },
  )
  fireEvent.click(submit)

  // then one request, the submit disabled and busy with its width kept
  expect(calls('POST', LESSONS)).toHaveLength(1)
  expect(submit.disabled).toBe(true)
  expect(submit.getAttribute('aria-busy')).toBe('true')
  expect(submit.querySelector('[aria-hidden="true"]')?.textContent).toBe(
    en.lessons.create.submit,
  )
  // and Cancel and the close control disabled, and Escape does not close it
  expect(
    within(createDialog()).getByRole<HTMLButtonElement>('button', {
      name: en.lessons.create.cancel,
    }).disabled,
  ).toBe(true)
  expect(
    within(createDialog()).getByRole<HTMLButtonElement>('button', {
      name: en.ui.closeDialog,
    }).disabled,
  ).toBe(true)
  fireEvent(createDialog(), new Event('cancel', { cancelable: true }))
  expect(createDialog()).toBeTruthy()
  create.release()
  await closed()
  expect(calls('POST', LESSONS)).toHaveLength(1)
})

test('[web-content-structure/R20-S8] A create answered 404 shows the lesson not-found state', async () => {
  // given the backend answers the create with 404 (the course was deleted elsewhere)
  backend({ [`POST ${LESSONS}`]: () => problem(404) })
  open()
  await settled()
  fireEvent.click(addLessonIn(tree()))
  await screen.findByRole('dialog', { name: en.lessons.create.title })
  type('Past simple')

  // when the teacher presses "Create lesson"
  press(en.lessons.create.submit)

  // then the dialog closes and the not-found state shows, with no tree
  await closed()
  expect(await screen.findByText(en.parts.lessonNotFound)).toBeTruthy()
  expect(
    screen.getByRole('link', { name: en.parts.toCourse }).getAttribute('href'),
  ).toBe('/teacher/courses/c1')
  expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
  // and focus is on its h1
  await waitFor(() => expect(document.activeElement).toBe(heading()))
})

test('[web-content-structure/R20-S9] "Add lesson" in the drawer stacks the dialog over the drawer', async () => {
  // given the lesson page at 1024 CSS px and the drawer opened with "Show lessons"
  setViewport(1024)
  backend()
  open()
  await settled()
  fireEvent.click(showLessons())
  await screen.findByRole('dialog', { name: en.tree.label })

  // then the drawer holds its own status region, empty from the moment it opens
  const region = within(drawer()).getByRole('status')
  expect(region.textContent).toBe('')

  // when the teacher presses the drawer's "Add lesson"
  const add = addLessonIn(drawer())
  fireEvent.click(add)
  await screen.findByRole('dialog', { name: en.lessons.create.title })

  // then the create dialog opens over the open drawer with focus on Title
  expect(drawer().hasAttribute('open')).toBe(true)
  await waitFor(() => expect(document.activeElement).toBe(titleField()))

  // when the teacher creates "Past simple"
  type('Past simple')
  press(en.lessons.create.submit)
  await closed()

  // then the drawer stays open and lists "Past simple" last, with focus on its "Add lesson"
  expect(drawer().hasAttribute('open')).toBe(true)
  expect(lessonRows(drawer())).toEqual([
    'Greetings',
    'At the market',
    'Past simple',
  ])
  await waitFor(() => expect(document.activeElement).toBe(add))
  // and the drawer's region reads the status
  expect(within(drawer()).getByRole('status')).toBe(region)
  expect(region.textContent).toBe('Lesson “Past simple” added.')

  // when a second create with the same title runs from the same open drawer
  backend({
    [`POST ${LESSONS}`]: () => json(row('l4', 'Past simple', 4), 201),
  })
  fireEvent.click(add)
  await screen.findByRole('dialog', { name: en.lessons.create.title })

  // then its opening empties the region and the create shows the status again
  expect(region.textContent).toBe('')
  type('Past simple')
  press(en.lessons.create.submit)
  await closed()
  expect(region.textContent).toBe('Lesson “Past simple” added.')

  for (const close of ['cancel', 'escape']) {
    // when the dialog is closed with Cancel, and in a further run with Escape
    fireEvent.click(add)
    await screen.findByRole('dialog', { name: en.lessons.create.title })
    if (close === 'cancel') {
      press(en.lessons.create.cancel)
    } else {
      fireEvent(createDialog(), new Event('cancel', { cancelable: true }))
    }

    // then the dialog closes, the drawer stays open and focus is on its "Add lesson"
    await closed()
    expect(drawer().hasAttribute('open'), close).toBe(true)
    await waitFor(() => expect(document.activeElement).toBe(add))
  }

  // when a further Escape closes the drawer
  fireEvent(drawer(), new Event('cancel', { cancelable: true }))

  // then focus returns to "Show lessons"
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: en.tree.label })).toBeNull(),
  )
  await waitFor(() => expect(document.activeElement).toBe(showLessons()))
})

// Opens the create dialog from the drawer at 1024 CSS px.
async function createFromDrawer() {
  setViewport(1024)
  fireEvent.click(showLessons())
  await screen.findByRole('dialog', { name: en.tree.label })
  fireEvent.click(addLessonIn(drawer()))
  await screen.findByRole('dialog', { name: en.lessons.create.title })
}

// Ends the open create dialog: by a create of "Past simple", or by Cancel.
async function finish(end: string) {
  if (end === 'create') {
    type('Past simple')
    press(en.lessons.create.submit)
  } else {
    press(en.lessons.create.cancel)
  }
  await closed()
}

// After a create the page's region reads the status and no drawer region is in the page.
function pageAnnounced(end: string) {
  expect(screen.queryByRole('dialog', { name: en.tree.label }), end).toBeNull()
  if (end === 'create') {
    expect(
      pageStatus().map((status) => status.textContent),
      end,
    ).toEqual(['Lesson “Past simple” added.'])
  }
}

test('[web-content-structure/R20-S10] Focus never falls to the body when the drawer\'s "Add lesson" is gone', async () => {
  for (const end of ['create', 'cancel']) {
    // given the create dialog opened from the drawer at 1024 CSS px
    viewport = 1280
    backend()
    open()
    await settled()
    await createFromDrawer()

    // when the window widens to 1280 CSS px while the dialog is open
    setViewport(1280)
    expect(createDialog()).toBeTruthy()
    await finish(end)

    // then focus is on the in-place tree's "Add lesson"
    await waitFor(() =>
      expect(document.activeElement, end).toBe(addLessonIn(tree())),
    )
    pageAnnounced(end)
    cleanup()

    // given, in a further run, the tree hidden at 1280 by an earlier "Hide"
    viewport = 1280
    backend()
    open()
    await settled()
    fireEvent.click(within(tree()).getByRole('button', { name: en.tree.hide }))
    await createFromDrawer()
    setViewport(1280)
    await finish(end)

    // then focus is on "Show lessons"
    await waitFor(() =>
      expect(document.activeElement, `${end} hidden`).toBe(showLessons()),
    )
    pageAnnounced(end)
    cleanup()

    // given, in a further run, the window widens to 1280 and narrows back to 1024
    viewport = 1280
    backend()
    open()
    await settled()
    await createFromDrawer()
    setViewport(1280)
    setViewport(1024)
    expect(screen.queryByRole('dialog', { name: en.tree.label })).toBeNull()
    await finish(end)

    // then the drawer stays closed and focus is on "Show lessons"
    await waitFor(() =>
      expect(document.activeElement, `${end} back`).toBe(showLessons()),
    )
    pageAnnounced(end)
    cleanup()
  }
})

test('[web-content-structure/R20-S11] Phones have no "Add lesson"', async () => {
  for (const path of [lessonPath, `${lessonPath}?item=v1`]) {
    // given the lesson page at 360 CSS px, in the outline view and then the editor view
    setViewport(360)
    backend()

    // when the page is shown
    open(path)
    if (path === lessonPath) {
      await settled()
    } else {
      await screen.findByRole('button', { name: 'Back: Greetings' })
    }

    // then there is no tree and no button named "Add lesson"
    expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
    expect(
      screen.queryByRole('button', { name: en.lessons.add }),
      path,
    ).toBeNull()
    cleanup()
  }
})

// The outline's success and danger banners and the page's hidden region, in `main`.
const statusTexts = () =>
  within(screen.getByRole('main'))
    .queryAllByRole('status')
    .map((status) => status.textContent)

test('[web-content-structure/R20-S12] "Rename" sits under the lesson title from 64rem', async () => {
  for (const width of [1280, 1024]) {
    // given the lesson "Greetings" loaded, at 80rem and wider, and then at 1024 CSS px
    viewport = width
    backend()

    // when the page is shown
    open()
    await settled()

    // then the outline head shows one quiet "Rename" with the pencil icon, named for the lesson
    const rename = renameButton()
    expect(rename.textContent, `${width}`).toBe(en.lessons.rename.action)
    expect(rename.querySelector('svg[aria-hidden="true"]')).toBeTruthy()
    expect(
      screen.getAllByRole('button', { name: 'Rename: Greetings' }),
    ).toEqual([rename])
    // on its own row under the h1, before the outline's parts (its geometry is in the e2e test)
    expect(rename.closest('h1')).toBeNull()
    expect(
      heading().compareDocumentPosition(rename) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const list = screen.getByRole('list', { name: en.parts.listLabel })
    expect(
      rename.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByRole('main').contains(rename)).toBe(true)
    if (width === 1024) {
      // and at 1024 CSS px "Show lessons" and the course line stay above the h1
      const above = [showLessons(), screen.getByText('English B1')]
      for (const element of above) {
        expect(
          element.compareDocumentPosition(heading()) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
      }
    }
    cleanup()
  }
})

test('[web-content-structure/R20-S13] On phones "Rename" sits under the title bar in the outline view only', async () => {
  // given the lesson "Greetings" loaded, at 360 CSS px
  setViewport(360)
  backend()

  // when the outline view is shown
  open()
  await settled()

  // then the first row under the title bar holds "Rename" with its label, before the parts
  const rename = renameButton()
  expect(rename.textContent).toBe(en.lessons.rename.action)
  expect(rename.querySelector('svg[aria-hidden="true"]')).toBeTruthy()
  const back = screen.getByRole('button', { name: 'Back: English B1' })
  const controls = Array.from(
    screen.getByRole('main').querySelectorAll('button, a'),
  )
  expect(controls.slice(0, 2)).toEqual([back, rename])
  expect(
    heading().compareDocumentPosition(rename) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(
    rename.compareDocumentPosition(
      screen.getByRole('list', { name: en.parts.listLabel }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  cleanup()

  // when, in a second run, the editor view is shown (`?item` naming an item)
  backend()
  open(`${lessonPath}?item=d2`)
  await screen.findByRole('button', { name: 'Back: Greetings' })
  await screen.findAllByText('On the phone')

  // then there is no "Rename" for the lesson
  expect(screen.queryByRole('button', { name: 'Rename: Greetings' })).toBeNull()
})

test('[web-content-structure/R20-S14] "Rename" waits for the page, keeps its row on a load error and is absent on not-found', async () => {
  // given the course, lessons and parts requests held
  const course = held(() => answer('GET teacher/courses/c1'))
  const lessons = held(() => json(lessonList))
  const parts = held(() => json(partList))
  backend({
    'GET teacher/courses/c1': course.route,
    [`GET ${LESSONS}`]: lessons.route,
    [`GET ${PARTS}`]: parts.route,
  })

  // when the teacher opens the lesson page at 80rem and wider
  open()
  await screen.findByText(en.ui.loading, { selector: 'main p' })

  // then there is no "Rename" while held (the kept row's space is in the e2e test)
  expect(screen.queryByRole('button', { name: /^Rename: / })).toBeNull()
  course.release()
  lessons.release()
  parts.release()
  await settled()
  expect(renameButton()).toBeTruthy()
  cleanup()

  for (const failing of ['parts', 'lessons']) {
    // given, in a second and third run, the parts or the lessons request failing
    let fail = true
    backend({
      [`GET ${failing === 'parts' ? PARTS : LESSONS}`]: () =>
        fail
          ? problem(500, 'INTERNAL_ERROR')
          : json(failing === 'parts' ? partList : lessonList),
    })
    open()
    const retry = await waitFor(() =>
      within(screen.getByRole('main')).getByRole('button', {
        name: en.ui.tryAgain,
      }),
    )

    // then there is no "Rename" while the load error is shown
    expect(
      screen.queryByRole('button', { name: /^Rename: / }),
      failing,
    ).toBeNull()

    // and "Rename" comes once "Try again" has loaded the page
    fail = false
    fireEvent.click(retry)
    await settled()
    expect(renameButton(), failing).toBeTruthy()
    cleanup()
  }

  // given, in a fourth run, the lesson not found
  backend({ [`GET ${LESSONS}`]: () => json([row('l2', 'At the market', 1)]) })
  open()
  await screen.findByText(en.parts.lessonNotFound)

  // then there is no "Rename"
  expect(screen.queryByRole('button', { name: /^Rename/ })).toBeNull()
})

test('[web-content-structure/R20-S15] "Rename" opens the rename dialog with the current title', async () => {
  // given the lesson "Greetings" loaded
  backend()
  open()
  await settled()

  // when the teacher presses the head's "Rename"
  fireEvent.click(renameButton())

  // then "Rename lesson" opens with Title holding "Greetings", Cancel and "Rename"
  await screen.findByRole('dialog', { name: en.lessons.rename.title })
  expect(renameField().value).toBe('Greetings')
  expect(
    within(renameDialog())
      .getAllByRole('button')
      .map((button) => button.textContent)
      .filter(Boolean),
  ).toEqual([en.lessons.create.cancel, en.lessons.rename.submit])
  // and focus is on Title
  await waitFor(() => expect(document.activeElement).toBe(renameField()))
})

// Renames the open lesson from the head to `title`.
async function renameTo(title: string) {
  fireEvent.click(renameButton())
  await screen.findByRole('dialog', { name: en.lessons.rename.title })
  typeRename(title)
  pressRename(en.lessons.rename.submit)
  await renameClosed()
}

test('[web-content-structure/R20-S16] A renamed lesson changes in the head, the tree and the status', async () => {
  // given "Greetings" at 80rem and wider with the part status "Part “Homework” added."
  backend({
    [`POST ${PARTS}`]: () => json(row('p3', 'Homework', 3), 201),
    [`PATCH ${LESSONS}/l1`]: renamedTo('Hello and goodbye'),
  })
  open()
  await settled()
  fireEvent.click(screen.getByRole('button', { name: en.parts.add }))
  const partDialog = await screen.findByRole('dialog', {
    name: en.parts.create.title,
  })
  fireEvent.change(
    within(partDialog).getByLabelText(en.parts.create.titleLabel),
    { target: { value: 'Homework' } },
  )
  fireEvent.click(
    within(partDialog).getByRole('button', { name: en.parts.create.submit }),
  )
  await screen.findByText('Part “Homework” added.')

  // when the teacher renames the lesson to "Hello and goodbye"
  await renameTo('Hello and goodbye')

  // then the body holds only the title, and the h1 and the tree's link read the new title
  const [[, init]] = calls('PATCH', `${LESSONS}/l1`)
  expect(JSON.parse(init!.body as string)).toEqual({
    title: 'Hello and goodbye',
  })
  expect(heading().textContent).toBe('Hello and goodbye')
  expect(
    within(tree())
      .getByRole('link', { current: 'page' })
      .textContent?.includes('Hello and goodbye'),
  ).toBe(true)
  expect(within(tree()).queryByRole('link', { name: 'Greetings' })).toBeNull()
  // and the address is unchanged
  expect(seen.pathname).toBe(lessonPath)
  expect(seen.search).toBe('')
  // and the status is shown above the parts with role="status", in place of the part status
  const status = screen.getByText('Lesson renamed to “Hello and goodbye”.')
  expect(status.closest('[role="status"]')).toBeTruthy()
  expect(
    status.compareDocumentPosition(
      screen.getByRole('list', { name: en.parts.listLabel }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(screen.queryByText('Part “Homework” added.')).toBeNull()
  expect(statusTexts()).toEqual(['Lesson renamed to “Hello and goodbye”.'])
  // and focus is on "Rename", now named for the new title
  await waitFor(() =>
    expect(document.activeElement).toBe(renameButton('Hello and goodbye')),
  )
  // and the entry's router state carries the new title, its other state kept (the reload
  // and Back/Forward with the lessons held are in the e2e test)
  await waitFor(() =>
    expect(seen.state).toMatchObject({
      title: 'Hello and goodbye',
      courseTitle: 'English B1',
    }),
  )
  expect(seen.pathname).toBe(lessonPath)
  expect(seen.search).toBe('')
  cleanup()

  // given, in a further run, 360 CSS px
  setViewport(360)
  backend({ [`PATCH ${LESSONS}/l1`]: renamedTo('Hello and goodbye') })
  open()
  await settled()
  await renameTo('Hello and goodbye')

  // then the title bar's h1 reads the new title
  expect(heading().textContent).toBe('Hello and goodbye')
  await waitFor(() =>
    expect(document.activeElement).toBe(renameButton('Hello and goodbye')),
  )
  cleanup()

  // given, in a further run, the UI language ru and the new title «Привет и пока»
  setViewport(1280)
  await i18next.changeLanguage('ru')
  backend({ [`PATCH ${LESSONS}/l1`]: renamedTo('Привет и пока') })
  open()
  await screen.findByRole('list', { name: ru.parts.listLabel })
  fireEvent.click(
    await screen.findByRole('button', {
      name: `${ru.lessons.rename.action}: Greetings`,
    }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: ru.lessons.rename.title,
  })
  fireEvent.change(
    within(dialog).getByLabelText(ru.lessons.create.titleLabel),
    { target: { value: 'Привет и пока' } },
  )
  fireEvent.click(
    within(dialog).getByRole('button', { name: ru.lessons.rename.submit }),
  )

  // then the status reads in Russian
  expect(
    await screen.findByText('Урок переименован: «Привет и пока».'),
  ).toBeTruthy()
})

test('[web-content-structure/R20-S17] Cancel and Escape close the rename dialog without a change', async () => {
  // given the rename dialog opened from the head with the title edited
  backend()
  open()
  await settled()
  const rename = renameButton()

  for (const close of ['cancel', 'escape']) {
    fireEvent.click(rename)
    await screen.findByRole('dialog', { name: en.lessons.rename.title })
    typeRename('Hello and goodbye')

    // when the teacher presses Cancel, and in a second run Escape
    if (close === 'cancel') {
      pressRename(en.lessons.create.cancel)
    } else {
      fireEvent(renameDialog(), new Event('cancel', { cancelable: true }))
    }

    // then the dialog closes, the h1 and the tree keep the old title, and focus is on "Rename"
    await renameClosed()
    expect(heading().textContent, close).toBe('Greetings')
    expect(within(tree()).getByRole('link', { name: 'Greetings' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(rename))
  }
  // and no request was sent
  expect(calls('PATCH', `${LESSONS}/l1`)).toHaveLength(0)
})

test('[web-content-structure/R20-S18] A rename to the unchanged title is sent as any rename', async () => {
  // given the rename dialog holding "Greetings" unchanged, answered with "Greetings"
  backend({ [`PATCH ${LESSONS}/l1`]: renamedTo('Greetings') })
  open()
  await settled()
  fireEvent.click(renameButton())
  await screen.findByRole('dialog', { name: en.lessons.rename.title })

  // when the teacher presses "Rename"
  pressRename(en.lessons.rename.submit)
  await renameClosed()

  // then the request carries "Greetings", the title stays, the status shows, focus on "Rename"
  const [[, init]] = calls('PATCH', `${LESSONS}/l1`)
  expect(JSON.parse(init!.body as string)).toEqual({ title: 'Greetings' })
  expect(heading().textContent).toBe('Greetings')
  expect(
    screen
      .getByText('Lesson renamed to “Greetings”.')
      .closest('[role="status"]'),
  ).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(renameButton()))
})

test('[web-content-structure/R20-S19] Rename errors stay in the dialog', async () => {
  const runs: { name: string; answer: () => Response; message: string }[] = [
    ...['REQUIRED', 'TOO_LONG', 'INVALID_FORMAT'].map((code) => ({
      name: code,
      answer: () =>
        problem(400, 'VALIDATION_FAILED', [{ field: 'title', code }]),
      message: en.fieldErrors[code as keyof typeof en.fieldErrors],
    })),
    {
      name: '500',
      answer: () => problem(500, 'INTERNAL_ERROR'),
      message: en.errors.INTERNAL_ERROR,
    },
  ]
  for (const run of runs) {
    // given the rename request answered with the run's failure
    backend({ [`PATCH ${LESSONS}/l1`]: run.answer })
    open()
    await settled()
    fireEvent.click(renameButton())
    await screen.findByRole('dialog', { name: en.lessons.rename.title })
    typeRename('Hello and goodbye')

    // when the teacher presses "Rename" in the dialog
    pressRename(en.lessons.rename.submit)

    // then the message shows: under Title for a field code, else as a banner
    const message = await within(renameDialog()).findByText(run.message)
    if (run.name === '500') {
      expect(within(renameDialog()).getByRole('alert').textContent).toBe(
        run.message,
      )
      expect(renameDialog().querySelector('[aria-invalid="true"]')).toBeNull()
    } else {
      expect(renameField().getAttribute('aria-invalid'), run.name).toBe('true')
      expect(renameField().getAttribute('aria-describedby')).toContain(
        message.id,
      )
      await waitFor(() => expect(document.activeElement).toBe(renameField()))
    }
    // and the dialog stays open with the entered title; the h1 and the tree keep the old one
    expect(renameField().value, run.name).toBe('Hello and goodbye')
    expect(heading().textContent).toBe('Greetings')
    expect(within(tree()).getByRole('link', { name: 'Greetings' })).toBeTruthy()
    expect(calls('PATCH', `${LESSONS}/l1`)).toHaveLength(1)
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-structure/R20-S20] The rename dialog is locked while the request runs', async () => {
  // given the rename request held
  const rename = held(renamedTo('Hello and goodbye'))
  backend({ [`PATCH ${LESSONS}/l1`]: rename.route })
  open()
  await settled()
  fireEvent.click(renameButton())
  await screen.findByRole('dialog', { name: en.lessons.rename.title })
  typeRename('Hello and goodbye')

  // when the teacher presses "Rename" in the dialog, and presses it again
  pressRename(en.lessons.rename.submit)
  const submit = await within(renameDialog()).findByRole<HTMLButtonElement>(
    'button',
    { name: en.lessons.rename.submitting },
  )
  fireEvent.click(submit)

  // then one request, the submit disabled, "Renaming…" and busy
  expect(calls('PATCH', `${LESSONS}/l1`)).toHaveLength(1)
  expect(submit.disabled).toBe(true)
  expect(submit.getAttribute('aria-busy')).toBe('true')
  // and Cancel, the close control and Escape do nothing
  const cancel = within(renameDialog()).getByRole<HTMLButtonElement>('button', {
    name: en.lessons.create.cancel,
  })
  const close = within(renameDialog()).getByRole<HTMLButtonElement>('button', {
    name: en.ui.closeDialog,
  })
  expect(cancel.disabled).toBe(true)
  expect(close.disabled).toBe(true)
  fireEvent.click(cancel)
  fireEvent.click(close)
  fireEvent(renameDialog(), new Event('cancel', { cancelable: true }))
  expect(renameDialog()).toBeTruthy()
  rename.release()
  await renameClosed()
  expect(calls('PATCH', `${LESSONS}/l1`)).toHaveLength(1)
})

test('[web-content-structure/R20-S21] A rename answered 404 shows the lesson not-found state', async () => {
  // given the backend answers the rename with 404
  backend({ [`PATCH ${LESSONS}/l1`]: () => problem(404) })
  open()
  await settled()
  fireEvent.click(renameButton())
  await screen.findByRole('dialog', { name: en.lessons.rename.title })
  typeRename('Hello and goodbye')

  // when the teacher presses "Rename" in the dialog
  pressRename(en.lessons.rename.submit)

  // then the dialog closes and the not-found state shows, with no "Rename" and no tree
  await renameClosed()
  expect(await screen.findByText(en.parts.lessonNotFound)).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Rename/ })).toBeNull()
  expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
  // and focus is on its h1
  await waitFor(() => expect(document.activeElement).toBe(heading()))
})

test('[web-content-structure/R20-S22] The session ends during a create or rename', async () => {
  for (const run of ['create', 'rename']) {
    // given a logged-in teacher on the lesson page whose create, then rename, answers 401
    let sessionEnded = false
    const ended = () => {
      sessionEnded = true
      return problem(401, 'UNAUTHENTICATED')
    }
    backend({
      'GET me': () =>
        sessionEnded ? problem(401, 'UNAUTHENTICATED') : json(teacher),
      [`POST ${LESSONS}`]: ended,
      [`PATCH ${LESSONS}/l1`]: ended,
    })
    open()
    await settled()

    // when the create request from the tree, or the rename request from the head, answers 401
    if (run === 'create') {
      fireEvent.click(addLessonIn(tree()))
      await screen.findByRole('dialog', { name: en.lessons.create.title })
      type('Past simple')
      press(en.lessons.create.submit)
    } else {
      fireEvent.click(renameButton())
      await screen.findByRole('dialog', { name: en.lessons.rename.title })
      typeRename('Hello and goodbye')
      pressRename(en.lessons.rename.submit)
    }

    // then the session-ended flow runs and the login page is shown
    expect(await screen.findByText(en.login.sessionEnded), run).toBeTruthy()
    expect(screen.getByRole('heading', { name: en.login.title })).toBeTruthy()
    expect(seen.pathname).toBe('/login')
    cleanup()
  }
})

test('[web-content-structure/R20-S23] A rename keeps the selected item and the marker', async () => {
  // given ?item=d2 selected, the editor pane showing it and the marker on "Dialogues"
  backend({ [`PATCH ${LESSONS}/l1`]: renamedTo('Hello and goodbye') })
  open(`${lessonPath}?item=d2`)
  await settled()
  const editor = () =>
    screen.getByRole('region', { name: en.items.editor.label })
  await within(editor()).findAllByText('On the phone')
  const marked = () =>
    within(tree())
      .queryAllByRole('link', { current: true })
      .map((link) => link.textContent)
  await waitFor(() => expect(marked()).toEqual(['Dialogues']))

  // when the teacher renames the lesson
  await renameTo('Hello and goodbye')
  expect(heading().textContent).toBe('Hello and goodbye')

  // then ?item=d2 stays, the editor still shows the item and the marker stays on "Dialogues"
  expect(seen.search).toBe('?item=d2')
  expect(within(editor()).getAllByText('On the phone').length).toBeGreaterThan(
    0,
  )
  expect(marked()).toEqual(['Dialogues'])
})

test('[web-content-structure/R20-S25] The buttons read in Russian and fit with a long title', async () => {
  // given the UI language ru and a lesson with a 200-letter Cyrillic title (the fit and the
  // 360 run are in the e2e test)
  const long = 'Я'.repeat(200)
  await i18next.changeLanguage('ru')
  backend({
    [`GET ${LESSONS}`]: () => json([row('l1', long, 1)]),
  })
  open()
  await screen.findByRole('list', { name: ru.parts.listLabel })

  // when the page is shown
  const ruTree = screen.getByRole('navigation', { name: ru.tree.label })
  const add = await within(ruTree).findByRole('button', {
    name: ru.lessons.add,
  })
  const rename = screen.getByRole('button', {
    name: `${ru.lessons.rename.action}: ${long}`,
  })

  // then the tree's button reads «Добавить урок» and the head's «Переименовать»
  expect(add.textContent).toBe('Добавить урок')
  expect(rename.textContent).toBe('Переименовать')

  // and the create dialog reads «Новый урок», «Название», «Отмена», «Создать урок»
  fireEvent.click(add)
  const create = await screen.findByRole('dialog', { name: 'Новый урок' })
  expect(within(create).getByLabelText('Название')).toBeTruthy()
  expect(
    within(create)
      .getAllByRole('button')
      .map((button) => button.textContent)
      .filter(Boolean),
  ).toEqual(['Отмена', 'Создать урок'])
  fireEvent.click(within(create).getByRole('button', { name: 'Отмена' }))
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Новый урок' })).toBeNull(),
  )

  // and the rename dialog reads «Переименовать урок» with «Отмена» and «Переименовать»
  fireEvent.click(rename)
  const dialog = await screen.findByRole('dialog', {
    name: 'Переименовать урок',
  })
  expect(
    within(dialog).getByLabelText<HTMLInputElement>('Название').value,
  ).toBe(long)
  expect(
    within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent)
      .filter(Boolean),
  ).toEqual(['Отмена', 'Переименовать'])
})

test('[web-content-structure/R20-S27] Focus goes to the h1 when "Rename" leaves the page under its dialog', async () => {
  for (const end of ['cancel', 'save']) {
    // given "Greetings" at 1024 CSS px with ?item=d2 and the rename dialog opened from the head
    viewport = 1024
    backend({ [`PATCH ${LESSONS}/l1`]: renamedTo('Hello and goodbye') })
    open(`${lessonPath}?item=d2`)
    await settled()
    fireEvent.click(renameButton())
    await screen.findByRole('dialog', { name: en.lessons.rename.title })

    // when the window narrows to 900 CSS px while the dialog is open (the phone editor view)
    setViewport(900)
    await screen.findByRole('button', { name: 'Back: Greetings' })
    expect(screen.queryByRole('button', { name: /^Rename: / })).toBeNull()
    expect(renameDialog()).toBeTruthy()
    if (end === 'cancel') {
      pressRename(en.lessons.create.cancel)
    } else {
      typeRename('Hello and goodbye')
      pressRename(en.lessons.rename.submit)
    }
    await renameClosed()

    // then focus is on the lesson's h1 in the title bar
    await waitFor(() => expect(document.activeElement, end).toBe(heading()))
    // and after the save the h1 reads the new title and ?item=d2 stays
    expect(heading().textContent).toBe(
      end === 'save' ? 'Hello and goodbye' : 'Greetings',
    )
    expect(seen.search).toBe('?item=d2')
    cleanup()
  }
})

test('[web-content-structure/R20-S26] Focus goes to the h1 when the width drops below 64rem under the create dialog', async () => {
  for (const end of ['create', 'cancel']) {
    // given "Greetings" with no item selected and the create dialog opened from the drawer
    viewport = 1280
    backend()
    open()
    await settled()
    await createFromDrawer()

    // when the window narrows to 900 CSS px while the dialog is open
    setViewport(900)
    expect(screen.queryByRole('button', { name: en.tree.show })).toBeNull()
    expect(screen.queryByRole('button', { name: en.lessons.add })).toBeNull()
    expect(createDialog()).toBeTruthy()
    await finish(end)

    // then focus is on the lesson's h1 "Greetings"
    await waitFor(() => expect(document.activeElement, end).toBe(heading()))
    expect(heading().textContent).toBe('Greetings')
    expect(seen.pathname).toBe(lessonPath)
    pageAnnounced(end)
    cleanup()
  }
})

test('[web-content-structure/R20-S28] Focus never falls to the body when the in-place "Add lesson" is gone', async () => {
  for (const width of [1024, 900]) {
    for (const end of ['create', 'cancel']) {
      // given the create dialog opened from the in-place tree's "Add lesson" at 1280
      viewport = 1280
      backend()
      open()
      await settled()
      fireEvent.click(addLessonIn(tree()))
      await screen.findByRole('dialog', { name: en.lessons.create.title })

      // when the window narrows while the dialog is open
      setViewport(width)
      expect(createDialog()).toBeTruthy()
      await finish(end)

      // then focus is on "Show lessons" at 1024 and on the h1 at 900
      await waitFor(() =>
        expect(document.activeElement, `${width} ${end}`).toBe(
          width === 1024 ? showLessons() : heading(),
        ),
      )
      expect(heading().textContent).toBe('Greetings')
      pageAnnounced(end)
      cleanup()
    }
  }
})

test('[web-content-structure/R20-S29] A lesson created during a held retry stays in the tree', async () => {
  // given the parts failed and the lessons loaded, then "Try again" with its lessons held
  let partsFail = true
  let lessonsCalls = 0
  const older = held(() => json(lessonList))
  backend({
    [`GET ${PARTS}`]: () =>
      partsFail ? problem(500, 'INTERNAL_ERROR') : json(partList),
    [`GET ${LESSONS}`]: () =>
      ++lessonsCalls === 1 ? json(lessonList) : older.route({}),
  })
  open()
  const retry = await waitFor(() =>
    within(screen.getByRole('main')).getByRole('button', {
      name: en.ui.tryAgain,
    }),
  )
  expect(addLessonIn(tree())).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: /^Rename: Greetings$/ }),
  ).toBeNull()
  partsFail = false
  fireEvent.click(retry)
  await waitFor(() => expect(lessonsCalls).toBe(2))

  // when the teacher creates "Past simple" from the tree, answered at position 3
  fireEvent.click(addLessonIn(tree()))
  await screen.findByRole('dialog', { name: en.lessons.create.title })
  type('Past simple')
  press(en.lessons.create.submit)
  await closed()
  expect(lessonRows(tree())).toEqual([
    'Greetings',
    'At the market',
    'Past simple',
  ])

  // and then the held lessons request answers without it
  older.release()

  // then the tree still lists "Past simple" last
  await settled()
  expect(lessonRows(tree())).toEqual([
    'Greetings',
    'At the market',
    'Past simple',
  ])
  // and once the retry has loaded the parts, the outline shows them
  expect(
    within(screen.getByRole('list', { name: en.parts.listLabel }))
      .getAllByRole('heading', { level: 2 })
      .map((head) => head.textContent),
  ).toEqual(['Vocabulary', 'Dialogues'])
  // and "Rename" fills its kept row (its geometry is in `e2e/lessonMarks.spec.ts`, R20-S14)
  expect(renameButton().textContent).toBe(en.lessons.rename.action)
})

// Lets a released answer run through the page before a check that nothing changed.
async function drained() {
  for (let tick = 0; tick < 5; tick++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
  }
}

test('A create or rename answered after a parts reload found the lesson gone changes nothing', async () => {
  for (const action of ['create', 'rename']) {
    // given the items of "Vocabulary" answering 404, so the parts list is requested again and
    // that request is held
    let partsCalls = 0
    const reload = held(() => problem(404))
    const sent = held(() =>
      action === 'create'
        ? json(pastSimple, 201)
        : json(row('l1', 'Hello and goodbye', 1)),
    )
    backend({
      [`GET ${PARTS}`]: () =>
        ++partsCalls === 1 ? json(partList) : reload.route({}),
      [`GET ${PARTS}/p1/items`]: () => problem(404),
      [`POST ${LESSONS}`]: sent.route,
      [`PATCH ${LESSONS}/l1`]: sent.route,
    })
    open()
    await screen.findByRole('list', { name: en.parts.listLabel })
    await waitFor(() => expect(partsCalls, action).toBe(2))
    // and the create, or in a second run the rename, sent with its answer held
    if (action === 'create') {
      fireEvent.click(addLessonIn(tree()))
      await screen.findByRole('dialog', { name: en.lessons.create.title })
      type('Past simple')
      press(en.lessons.create.submit)
    } else {
      fireEvent.click(renameButton())
      await screen.findByRole('dialog', { name: en.lessons.rename.title })
      typeRename('Hello and goodbye')
      pressRename(en.lessons.rename.submit)
    }
    const statusesBefore = statusTexts()

    // when the reload answers 404, so the not-found state closes the dialog
    reload.release()
    await screen.findByText(en.parts.lessonNotFound)
    await waitFor(() => expect(document.activeElement).toBe(heading()))
    // and the teacher moves on to "Go to the course" before the held request answers
    const toCourse = screen.getByRole('link', { name: en.parts.toCourse })
    act(() => toCourse.focus())
    sent.release()
    await drained()

    // then focus stays on the link, and no status is written or shown
    expect(document.activeElement, action).toBe(toCourse)
    expect(statusTexts(), action).toEqual(statusesBefore)
    expect(
      screen.queryByText(/Lesson “Past simple” added\.|Lesson renamed to/),
      action,
    ).toBeNull()
    // and the history entry keeps the old title
    expect(seen.state, action).toMatchObject({ title: 'Greetings' })
    cleanup()
    fetchMock.mockReset()
  }
})

test('The lesson rename status shows while the parts list alert is shown', async () => {
  // given the items of "Vocabulary" answering 404 and the parts list then failing, so the list
  // alert with "Try again" is shown
  let partsCalls = 0
  backend({
    [`GET ${PARTS}`]: () =>
      ++partsCalls === 1 ? json(partList) : problem(500, 'INTERNAL_ERROR'),
    [`GET ${PARTS}/p1/items`]: () => problem(404),
    [`PATCH ${LESSONS}/l1`]: renamedTo('Hello and goodbye'),
  })
  open()
  const alert = await waitFor(() => {
    const found = within(screen.getByRole('main'))
      .getAllByRole('alert')
      .find((element) => element.textContent?.includes(en.parts.loadFailed))
    expect(found).toBeTruthy()
    return found!
  })

  // when the teacher renames the lesson to "Hello and goodbye"
  await renameTo('Hello and goodbye')

  // then the status is shown with role="status" above the alert, which stays
  const status = screen.getByText('Lesson renamed to “Hello and goodbye”.')
  expect(status.closest('[role="status"]')).toBeTruthy()
  expect(
    status.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(alert.isConnected).toBe(true)
})

test('A second rename with the same resulting title shows its status anew', async () => {
  // given the lesson renamed to "Greetings" once, with its status shown
  backend({ [`PATCH ${LESSONS}/l1`]: renamedTo('Greetings') })
  open()
  await settled()
  await renameTo('Greetings')
  const first = screen.getByText('Lesson renamed to “Greetings”.')

  // when the teacher presses "Rename" again
  fireEvent.click(renameButton())
  await screen.findByRole('dialog', { name: en.lessons.rename.title })

  // then the earlier status is gone while the dialog is open
  expect(first.isConnected).toBe(false)
  expect(screen.queryByText('Lesson renamed to “Greetings”.')).toBeNull()

  // and after the second rename a new status node reads the same text
  pressRename(en.lessons.rename.submit)
  await renameClosed()
  const second = screen.getByText('Lesson renamed to “Greetings”.')
  expect(second).not.toBe(first)
  expect(second.closest('[role="status"]')).toBeTruthy()
  expect(calls('PATCH', `${LESSONS}/l1`)).toHaveLength(2)
})
