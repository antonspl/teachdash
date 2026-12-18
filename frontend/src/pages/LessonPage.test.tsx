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
import { useLayoutEffect, type ReactNode } from 'react'
import {
  MemoryRouter,
  useLocation,
  useNavigate,
  useNavigationType,
  type InitialEntry,
} from 'react-router'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { App } from '../App'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import {
  ItemTypesContext,
  type AnyItemTypeEntry,
  type EditorProps,
  type PayloadErrors,
} from '../items/registry'
import { theoryEntry } from '../items/theory/entry'
import { waitForFocus } from '../test-focus'

// jsdom has no layout: the profile menu's placement would find its opener off screen and close
// it at once (as in frame.test.tsx); R17-S5 opens that menu.
vi.mock('../ui/overlayPosition', async (importActual) => ({
  ...(await importActual<typeof import('../ui/overlayPosition')>()),
  watchOverlayPosition: () => () => {},
}))

// The item limit as the page reads it: a test lowers it to reach "a part meanwhile at the limit".
const itemLimit = vi.hoisted(() => ({ value: 50 }))
vi.mock('../api/items', async (importActual) => ({
  ...(await importActual<typeof import('../api/items')>()),
  get ITEM_LIMIT() {
    return itemLimit.value
  },
}))
afterEach(() => {
  itemLimit.value = 50
})

const fetchMock = vi.fn()
const scrollIntoView = vi.fn()

// The builder reads two widths: 64rem (the rail) and 80rem (the tree in place). The shared stub
// answers only the first, so this file answers both from one width.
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

// jsdom's `:focus-visible` cannot tell a key from a mouse (and a repeated match of the
// selector can answer false), so a test says which one moved the focus.
let keyboardFocus = true
function stubFocusVisible() {
  keyboardFocus = true
  const matches = Element.prototype.matches
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':focus-visible'
      ? keyboardFocus
      : matches.call(this, selector)
  })
}

beforeAll(() => {
  i18next.addResources('en', 'translation', {
    'test.stubReady.short': 'Ready',
    'test.stubReady.full': 'Stub ready',
    'test.stubReady.description': 'Starts with a payload.',
    'test.stubDraft.short': 'Stub',
    'test.stubDraft.full': 'Stub draft',
    'test.stubDraft.description': 'Starts with no payload.',
  })
})

beforeEach(() => {
  stubFocusVisible()
  vi.stubGlobal('fetch', fetchMock)
  window.matchMedia = matchMediaStub
  viewport = 1280
  Element.prototype.scrollIntoView = scrollIntoView
  window.scrollTo = vi.fn()
})

afterEach(async () => {
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
  cleanup()
  fetchMock.mockReset()
  scrollIntoView.mockReset()
  vi.unstubAllGlobals()
  window.matchMedia = realMatchMedia
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function problem(status: number, code = 'NOT_FOUND') {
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

function row(id: string, title: string, position: number) {
  return { id, title, position, createdAt: '', updatedAt: '' }
}

const lessonList = [
  row('l1', 'Greetings', 1),
  row('l2', 'At the market', 2),
  row('l3', 'Past simple', 3),
]
const partsOfL1 = [
  row('p1', 'Vocabulary', 1),
  row('p2', 'Dialogues', 2),
  row('p3', 'Quiz', 3),
]

type Route = () => Response | Promise<Response>

// Answers by "GET path"; the default is the happy path of the lesson "Greetings".
function backend(routes: Record<string, Route> = {}) {
  const all: Record<string, Route> = {
    me: () => json(teacher),
    'teacher/courses/c1': () => json(course),
    'teacher/courses/c1/lessons': () => json(lessonList),
    'teacher/courses/c1/lessons/l1/parts': () => json(partsOfL1),
    'teacher/courses/c1/lessons/l2/parts': () =>
      json([row('p9', 'Prices', 1), row('p10', 'Bargaining', 2)]),
    'teacher/courses/c1/lessons/l3/parts': () => json([]),
    // Every part of the lessons answers an empty item list unless a test says otherwise.
    ...Object.fromEntries(
      [
        'l1/parts/p1',
        'l1/parts/p2',
        'l1/parts/p3',
        'l2/parts/p9',
        'l2/parts/p10',
      ].map((part) => [
        `teacher/courses/c1/lessons/${part}/items`,
        () => json([]),
      ]),
    ),
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '')]
    return Promise.resolve(handler ? handler() : problem(404))
  })
}

// A request that answers when `release` is called.
function held(answer: Route) {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  return {
    route: (async () => {
      await gate
      return answer()
    }) as Route,
    release: () => act(() => release()),
  }
}

const seen: {
  location?: ReturnType<typeof useLocation>
  navigation?: string
  navigate?: ReturnType<typeof useNavigate>
  // Every address the page reached, as "TYPE search" (reset by a test that reads it).
  log: string[]
} = { log: [] }
function LocationProbe() {
  const location = useLocation()
  const navigation = useNavigationType()
  const navigate = useNavigate()
  useLayoutEffect(() => {
    seen.navigate = navigate
    seen.location = location
    seen.navigation = navigation
  })
  useLayoutEffect(() => {
    seen.log.push(`${navigation} ${location.search}`)
  }, [location, navigation])
  return null
}

function open(
  path: string,
  state?: unknown,
  registry?: readonly AnyItemTypeEntry[],
) {
  const [pathname, query] = path.split('?')
  const entry: InitialEntry = {
    pathname,
    search: query === undefined ? '' : `?${query}`,
    state,
  }
  const page: ReactNode = (
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <LocationProbe />
    </MemoryRouter>
  )
  return render(
    registry ? (
      <ItemTypesContext value={registry}>{page}</ItemTypesContext>
    ) : (
      page
    ),
  )
}

const lessonPath = '/teacher/courses/c1/lessons/l1'
const linkState = { title: 'Greetings', courseTitle: 'English B1' }

const main = () => screen.getByRole('main')
const tree = () => screen.getByRole('navigation', { name: en.tree.label })
const h1 = () => screen.getByRole('heading', { level: 1 })
const treeButton = (name: string) =>
  within(tree()).getByRole('button', { name })

test('[web-content-structure/R9-S1] A lesson title on the course page opens the lesson page', async () => {
  // given the course page at 64rem and wider
  backend({ 'teacher/courses/c1/students': () => json([]) })
  open('/teacher/courses/c1')
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('link', { name: 'Greetings' })

  // when the teacher activates the title link while the lesson page's requests are held
  const gate = held(() => json(course))
  backend({
    'teacher/courses/c1': gate.route,
    'teacher/courses/c1/lessons': held(() => json(lessonList)).route,
    'teacher/courses/c1/lessons/l1/parts': held(() => json(partsOfL1)).route,
  })
  fireEvent.click(await screen.findByRole('link', { name: 'Greetings' }))

  // then the lesson and course titles arrive in the router state: the h1 and the tree's
  // course name read them before any request has answered
  await waitFor(() => expect(h1().textContent).toBe('Greetings'))
  expect(within(tree()).getByText('English B1')).toBeTruthy()
  expect(seen.location?.state).toMatchObject({
    title: 'Greetings',
    courseTitle: 'English B1',
  })
  gate.release()

  // and the address is the lesson page, the h1 has focus
  expect(seen.location?.pathname).toBe(lessonPath)
  await waitFor(() => expect(document.activeElement).toBe(h1()))
  // and the rail item Courses is current and there is no back button
  expect(
    screen
      .getByRole('link', { name: en.rail.courses })
      .getAttribute('aria-current'),
  ).toBe('page')
  expect(screen.queryByRole('button', { name: /^Back/ })).toBeNull()
})

test('[web-content-structure/R9-S3] The title is shown at once and on a deep link', async () => {
  for (const state of [linkState, undefined]) {
    // given the three requests are held
    const course_ = held(() => json(course))
    const lessons = held(() => json(lessonList))
    const parts = held(() => json(partsOfL1))
    backend({
      'teacher/courses/c1': course_.route,
      'teacher/courses/c1/lessons': lessons.route,
      'teacher/courses/c1/lessons/l1/parts': parts.route,
    })

    // when the page is opened from the link, or by its address
    const view = open(lessonPath, state)
    await screen.findByRole('heading', { level: 1 })

    // then the h1 reads the link title or "Lesson", and "Loading…" is the only text
    await screen.findByRole('main')
    expect(h1().textContent).toBe(
      state ? 'Greetings' : en.parts.pageTitleFallback,
    )
    expect(within(main()).getByText(en.ui.loading)).toBeTruthy()
    expect(within(main()).queryByRole('button')).toBeNull()

    // and once the lesson list answers the h1 reads the lesson title
    course_.release()
    lessons.release()
    parts.release()
    await waitFor(() => expect(h1().textContent).toBe('Greetings'))
    view.unmount()
  }
})

test('[web-content-structure/R9-S4] A lesson without parts', async () => {
  // given the backend returns an empty part list
  backend({ 'teacher/courses/c1/lessons/l1/parts': () => json([]) })

  // when the teacher opens the lesson page
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })

  // then the outline shows the empty text and no list
  expect(await within(main()).findByText(en.parts.empty)).toBeTruthy()
  expect(screen.queryByRole('list', { name: en.parts.listLabel })).toBeNull()
  // and the tree shows one muted row under the current lesson
  expect(within(tree()).getAllByText(en.tree.noParts)).toHaveLength(1)
  // and the quiet "Add part" follows the text, the one such button on the page
  const add = within(main()).getAllByRole('button', { name: en.parts.add })
  expect(add).toHaveLength(1)
  expect(
    within(main()).getByText(en.parts.empty).compareDocumentPosition(add[0]) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
})

test('[web-content-structure/R9-S5] A failed load can be retried', async () => {
  // run 1: the parts request fails, by the link and by the address
  for (const state of [linkState, undefined]) {
    let broken = true
    backend({
      'teacher/courses/c1/lessons/l1/parts': () =>
        broken ? problem(500, 'INTERNAL_ERROR') : json(partsOfL1),
    })
    const view = open(lessonPath, state)
    await screen.findByRole('heading', { level: 1 })
    expect(await within(main()).findByRole('alert')).toHaveProperty(
      'textContent',
      en.parts.loadFailed,
    )
    expect(h1().textContent).toBe('Greetings')
    const retry = within(main()).getByRole('button', { name: en.ui.tryAgain })
    expect(screen.queryByRole('list', { name: en.parts.listLabel })).toBeNull()
    expect(screen.queryByRole('button', { name: en.parts.add })).toBeNull()
    // the tree keeps the course name and its controls
    expect(within(tree()).getByText('English B1')).toBeTruthy()
    expect(treeButton(en.tree.hide)).toBeTruthy()

    // after the backend recovers, "Try again" shows the list
    broken = false
    retry.focus()
    fireEvent.click(retry)
    expect(
      await screen.findByRole('list', { name: en.parts.listLabel }),
    ).toBeTruthy()
    expect(within(main()).queryByRole('alert')).toBeNull()
    // focus was on "Try again", which is gone: "Add part" takes it
    await waitForFocus(() =>
      within(main()).getByRole('button', { name: en.parts.add }),
    )
    view.unmount()
  }

  // run 2: the lessons request fails
  for (const state of [linkState, undefined]) {
    backend({
      'teacher/courses/c1/lessons': () => problem(500, 'INTERNAL_ERROR'),
    })
    const view = open(lessonPath, state)
    await screen.findByRole('heading', { level: 1 })
    expect(await within(main()).findByRole('alert')).toHaveProperty(
      'textContent',
      en.parts.loadFailed,
    )
    expect(h1().textContent).toBe(
      state ? 'Greetings' : en.parts.pageTitleFallback,
    )
    expect(screen.queryByRole('list', { name: en.parts.listLabel })).toBeNull()
    expect(screen.queryByRole('button', { name: en.parts.add })).toBeNull()
    // the tree shows only the course name and "Hide"
    expect(within(tree()).queryByRole('list')).toBeNull()
    expect(treeButton(en.tree.hide)).toBeTruthy()
    view.unmount()
  }

  // run 3: only the course request fails, which is not an error page
  backend({ 'teacher/courses/c1': () => problem(500, 'INTERNAL_ERROR') })
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  expect(
    await screen.findByRole('list', { name: en.parts.listLabel }),
  ).toBeTruthy()
  expect(h1().textContent).toBe('Greetings')
  expect(
    within(main()).getByRole('button', { name: en.parts.add }),
  ).toBeTruthy()
  expect(within(tree()).getAllByText(en.tree.course)).toHaveLength(2)
  expect(within(tree()).getAllByRole('listitem').length).toBeGreaterThan(0)
  expect(within(main()).queryByRole('alert')).toBeNull()
  cleanup()

  // run 4: "Try again" pressed while focus is elsewhere (a Safari or touch press): focus
  // stays on the h1
  let broken = true
  backend({
    'teacher/courses/c1/lessons/l1/parts': () =>
      broken ? problem(500, 'INTERNAL_ERROR') : json(partsOfL1),
  })
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  const again = await within(main()).findByRole('button', {
    name: en.ui.tryAgain,
  })
  h1().focus()
  broken = false
  fireEvent.click(again)
  await screen.findByRole('list', { name: en.parts.listLabel })
  await waitForFocus(() => h1())
  cleanup()

  // run 5: the tree's own "Try again" for the current lesson keeps focus in the tree, on
  // that lesson's chevron
  broken = true
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  const inTree = await within(tree()).findByRole('button', {
    name: en.ui.tryAgain,
  })
  inTree.focus()
  broken = false
  fireEvent.click(inTree)
  await screen.findByRole('list', { name: en.parts.listLabel })
  await waitForFocus(() => treeButton('Show parts: Greetings'))
})

test('[web-content-structure/R9-S5] On a phone the parent line reads "Course" when only the course request fails', async () => {
  // given a phone and a failing course request
  setViewport(400)
  backend({ 'teacher/courses/c1': () => problem(500, 'INTERNAL_ERROR') })

  // when the page loads
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })

  // then the back button and the parent line read "Course"
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(
    screen.getByRole('button', {
      name: `${en.titleBar.back}: ${en.tree.course}`,
    }),
  ).toBeTruthy()
  expect(screen.getAllByText(en.tree.course)).toHaveLength(1)
})

test('[web-content-structure/R9-S6] An unknown or foreign lesson is not found', async () => {
  const runs: Array<[string, Record<string, Route>]> = [
    ['l1', { 'teacher/courses/c1/lessons/l1/parts': () => problem(404) }],
    ['not-a-uuid', {}],
    ['l9', { 'teacher/courses/c1/lessons/l9/parts': () => json([]) }],
    [
      'l1',
      {
        'teacher/courses/c1': () => problem(404),
        'teacher/courses/c1/lessons': () => problem(404),
      },
    ],
  ]
  for (const [id, routes] of runs) {
    // given the run's answers
    backend(routes)

    // when the teacher opens the lesson address
    const view = open(`/teacher/courses/c1/lessons/${id}`)
    await screen.findByRole('heading', { level: 1 })

    // then the page is the not-found state with no tree, no list and no "Add part"
    expect(
      await within(main()).findByText(en.parts.lessonNotFound),
    ).toBeTruthy()
    expect(h1().textContent).toBe(en.parts.pageTitleFallback)
    const link = within(main()).getByRole('link', { name: en.parts.toCourse })
    expect(link.getAttribute('href')).toBe('/teacher/courses/c1')
    expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
    expect(screen.queryByRole('button', { name: en.tree.hide })).toBeNull()
    expect(screen.queryByRole('button', { name: en.parts.add })).toBeNull()
    expect(screen.queryByRole('list', { name: en.parts.listLabel })).toBeNull()
    view.unmount()
  }

  // and the link opens the course page and focuses its h1
  backend({
    'teacher/courses/c1/lessons/l1/parts': () => problem(404),
    'teacher/courses/c1/students': () => json([]),
  })
  open(lessonPath)
  await screen.findByRole('heading', { level: 1 })
  fireEvent.click(await screen.findByRole('link', { name: en.parts.toCourse }))
  await waitFor(() => expect(h1().textContent).toBe('English B1'))
  await waitFor(() => expect(document.activeElement).toBe(h1()))
})

test('[web-content-structure/R9-S8] The tree at 80rem and wider lists the lessons and expands them', async () => {
  // given the market's parts are held
  const market = held(() => json([row('p9', 'Prices', 1)]))
  backend({ 'teacher/courses/c1/lessons/l2/parts': market.route })

  // when the teacher opens the lesson page at 80rem
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })

  // then the tree shows the label, the course name, "Hide" and the lessons
  const pane = within(tree())
  expect(pane.getByText(en.tree.course)).toBeTruthy()
  expect(pane.getByText('English B1')).toBeTruthy()
  expect(pane.getByRole('button', { name: en.tree.hide })).toBeTruthy()
  const items = pane
    .getAllByRole('listitem')
    .filter((item) => item.querySelector(':scope > div > button'))
  expect(items).toHaveLength(3)
  // and the current lesson is expanded with aria-current and its parts
  const chevron = (title: string) =>
    pane.getByRole('button', { name: `Show parts: ${title}` })
  expect(chevron('Greetings').getAttribute('aria-expanded')).toBe('true')
  expect(chevron('Greetings').getAttribute('aria-controls')).toBeTruthy()
  expect(
    pane.getByRole('link', { name: 'Greetings' }).getAttribute('aria-current'),
  ).toBe('page')
  expect(pane.getByRole('link', { name: 'Quiz' })).toBeTruthy()
  expect(chevron('At the market').getAttribute('aria-expanded')).toBe('false')

  // and pressing the chevron of another lesson requests its parts
  fireEvent.click(chevron('At the market'))
  expect(chevron('At the market').getAttribute('aria-expanded')).toBe('true')
  const panel = document.getElementById(
    chevron('At the market').getAttribute('aria-controls')!,
  )!
  expect(panel.getAttribute('aria-busy')).toBe('true')
  expect(within(panel).getByText(en.tree.loading)).toBeTruthy()
  market.release()
  expect(await pane.findByRole('link', { name: 'Prices' })).toBeTruthy()
  expect(panel.getAttribute('aria-busy')).toBeNull()

  // and pressing it again collapses it
  fireEvent.click(chevron('At the market'))
  expect(chevron('At the market').getAttribute('aria-expanded')).toBe('false')
  expect(panel.hidden).toBe(true)
  // and there is no count: each lesson row holds only its chevron and its link, and its text
  // is the lesson title only
  const lessonRows = items.map((item) => item.querySelector(':scope > div')!)
  expect(
    lessonRows.map((lessonRow) =>
      Array.from(lessonRow.children).map((child) => child.tagName),
    ),
  ).toEqual([
    ['BUTTON', 'A'],
    ['BUTTON', 'A'],
    ['BUTTON', 'A'],
  ])
  expect(lessonRows.map((lessonRow) => lessonRow.textContent)).toEqual([
    'Greetings',
    'At the market',
    'Past simple',
  ])
})

test('[web-content-structure/R9-S9] The tree shows loading and error states per lesson', async () => {
  // run 1: held
  const market = held(() => json([]))
  backend({ 'teacher/courses/c1/lessons/l2/parts': market.route })
  const first = open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })
  fireEvent.click(treeButton('Show parts: At the market'))
  const panel = document.getElementById(
    treeButton('Show parts: At the market').getAttribute('aria-controls')!,
  )!
  expect(panel.getAttribute('aria-busy')).toBe('true')
  expect(within(panel).getByText(en.tree.loading)).toBeTruthy()
  // the rest of the tree stays usable
  expect(treeButton(en.tree.hide).hasAttribute('disabled')).toBe(false)
  expect(treeButton('Show parts: Past simple').hasAttribute('disabled')).toBe(
    false,
  )
  first.unmount()

  // run 2: fails, then recovers
  let broken = true
  backend({
    'teacher/courses/c1/lessons/l2/parts': () =>
      broken ? problem(500, 'INTERNAL_ERROR') : json([row('p9', 'Prices', 1)]),
  })
  const second = open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })
  fireEvent.click(treeButton('Show parts: At the market'))
  const failed = await within(tree()).findByRole('alert')
  expect(failed.textContent).toBe(en.tree.loadFailed)
  broken = false
  const again = within(tree()).getByRole('button', { name: en.ui.tryAgain })
  again.focus()
  fireEvent.click(again)
  // the button is gone with the row: focus is on that lesson's chevron, not <body>
  expect(document.activeElement).toBe(treeButton('Show parts: At the market'))
  expect(
    await within(tree()).findByRole('link', { name: 'Prices' }),
  ).toBeTruthy()
  expect(document.activeElement).toBe(treeButton('Show parts: At the market'))
  second.unmount()

  // run 3: no parts
  backend()
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })
  fireEvent.click(treeButton('Show parts: Past simple'))
  expect(await within(tree()).findByText(en.tree.noParts)).toBeTruthy()
})

test('[web-content-structure/R9-S10] "Hide" collapses the tree and "Show lessons" brings it back', async () => {
  // given the lesson page at 80rem and wider
  backend()
  const view = open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })
  // every part's items have answered and their effects have run: a render that is still
  // waiting for its effects would run the focus the press asks for before its own render
  await waitFor(() => expect(screen.queryByText(en.ui.loading)).toBeNull())
  await act(async () => undefined)

  // when the teacher presses "Hide"
  fireEvent.click(treeButton(en.tree.hide))

  // then the tree is gone, "Show lessons" is shown and has focus
  expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
  const show = screen.getByRole('button', { name: en.tree.show })
  await waitFor(() => expect(document.activeElement).toBe(show))
  // and the course name is a muted line above the title
  expect(within(main()).getByText('English B1')).toBeTruthy()

  // when the teacher presses "Show lessons"
  fireEvent.click(show)

  // then the tree is back with the current lesson expanded and focus on its link
  expect(
    treeButton('Show parts: Greetings').getAttribute('aria-expanded'),
  ).toBe('true')
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(tree()).getByRole('link', { name: 'Greetings' }),
    ),
  )

  // and the Hide state belongs to the page: a new page starts with the tree shown
  fireEvent.click(treeButton(en.tree.hide))
  view.unmount()
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(tree()).toBeTruthy()
})

test('[web-content-structure/R9-S10] "Show lessons" with the lessons failed or loading focuses "Hide"', async () => {
  // given the lessons request fails, so the tree has no current link
  backend({
    'teacher/courses/c1/lessons': () => problem(500, 'INTERNAL_ERROR'),
  })
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await within(main()).findByRole('alert')

  // when the teacher hides the tree and shows it again
  fireEvent.click(treeButton(en.tree.hide))
  fireEvent.click(await screen.findByRole('button', { name: en.tree.show }))

  // then focus is on "Hide", not <body>
  await waitFor(() =>
    expect(document.activeElement).toBe(treeButton(en.tree.hide)),
  )
})

test('[web-content-structure/R9-S11] Between 64rem and 80rem the tree is a drawer', async () => {
  const closers: Array<[string, () => void]> = [
    [
      'Escape',
      () =>
        fireEvent(
          screen.getByRole('dialog', { name: en.tree.label }),
          new Event('cancel', { cancelable: true }),
        ),
    ],
    [
      'backdrop',
      () =>
        fireEvent.click(screen.getByRole('dialog', { name: en.tree.label })),
    ],
    [
      'close button',
      () =>
        fireEvent.click(screen.getByRole('button', { name: en.tree.close })),
    ],
    [
      'part pick',
      () => fireEvent.click(screen.getByRole('link', { name: 'Dialogues' })),
    ],
  ]
  for (const [run, close] of closers) {
    // given the lesson page at 1024 CSS px
    setViewport(1024)
    backend()
    const view = open(lessonPath, linkState)
    await screen.findByRole('heading', { level: 1 })
    await screen.findByRole('list', { name: en.parts.listLabel })
    expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
    expect(screen.queryByRole('button', { name: en.tree.hide })).toBeNull()

    // when the teacher presses "Show lessons"
    const show = screen.getByRole('button', { name: en.tree.show })
    scrollIntoView.mockClear()
    fireEvent.click(show)

    // then a modal dialog named "Lessons" opens with focus on the current lesson's link
    const drawer = screen.getByRole('dialog', { name: en.tree.label })
    expect(show.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(
      within(drawer).getByRole('link', { name: 'Greetings' }),
    )

    // and closing it by the run's way returns focus to "Show lessons"
    close()
    expect(
      screen.queryByRole('dialog', { name: en.tree.label }),
      run,
    ).toBeNull()
    await waitFor(() => expect(document.activeElement, run).toBe(show))
    if (run === 'part pick') {
      // and the pick scrolled the part's head into view
      expect(scrollIntoView.mock.contexts[0]).toBe(
        screen.getByRole('heading', { name: 'Dialogues' }),
      )
    }
    view.unmount()
  }

  // and picking another lesson opens its page with the drawer closed and the h1 focused
  setViewport(1024)
  backend()
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })
  fireEvent.click(screen.getByRole('button', { name: en.tree.show }))
  fireEvent.click(screen.getByRole('link', { name: 'At the market' }))
  await waitFor(() => expect(h1().textContent).toBe('At the market'))
  expect(screen.queryByRole('dialog', { name: en.tree.label })).toBeNull()
  await waitFor(() => expect(document.activeElement).toBe(h1()))
  cleanup()

  // and the drawer band left with the drawer open, by widening or by narrowing: the drawer
  // is gone, the h1 takes the focus, and turning back does not reopen it
  for (const width of [1300, 768]) {
    setViewport(1024)
    backend()
    open(lessonPath, linkState)
    await screen.findByRole('heading', { level: 1 })
    await screen.findByRole('list', { name: en.parts.listLabel })
    fireEvent.click(screen.getByRole('button', { name: en.tree.show }))
    expect(screen.getByRole('dialog', { name: en.tree.label })).toBeTruthy()
    setViewport(width)
    expect(screen.queryByRole('dialog', { name: en.tree.label })).toBeNull()
    await waitFor(() =>
      expect(document.activeElement, String(width)).toBe(h1()),
    )
    setViewport(1024)
    expect(screen.queryByRole('dialog', { name: en.tree.label })).toBeNull()
    cleanup()
  }
})

test('[web-content-structure/R9-S12] Picking a part scrolls the outline to it and focuses its head', async () => {
  // given a lesson with twelve parts and the tree at 80rem
  const twelve = Array.from({ length: 12 }, (_, index) =>
    row(
      `q${index + 1}`,
      index === 10 ? 'Quiz' : `Part ${index + 1}`,
      index + 1,
    ),
  )
  backend({ 'teacher/courses/c1/lessons/l1/parts': () => json(twelve) })
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })

  // when the teacher activates the tree row "Quiz"
  fireEvent.click(within(tree()).getByRole('link', { name: 'Quiz' }))

  // then its head is scrolled to and focused, and nothing is marked current
  const head = screen.getByRole('heading', { level: 2, name: 'Quiz' })
  expect(scrollIntoView.mock.contexts).toContain(head)
  expect(document.activeElement).toBe(head)
  expect(within(tree()).getAllByRole('link', { current: 'page' })).toHaveLength(
    1,
  )
  expect(within(tree()).queryAllByRole('link', { current: true })).toHaveLength(
    0,
  )
  expect(seen.location?.pathname).toBe(lessonPath)
})

test('[web-content-structure/R9-S12] A part of another lesson opens that page and is picked once its parts have loaded', async () => {
  // given the tree with the market expanded
  backend()
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })
  fireEvent.click(treeButton('Show parts: At the market'))

  // when the teacher activates its part "Bargaining"
  fireEvent.click(
    await within(tree()).findByRole('link', { name: 'Bargaining' }),
  )

  // then the page of the market opens, its head is scrolled to and focused
  await waitFor(() => expect(h1().textContent).toBe('At the market'))
  const head = await screen.findByRole('heading', {
    level: 2,
    name: 'Bargaining',
  })
  await waitFor(() => expect(document.activeElement).toBe(head))
  expect(scrollIntoView.mock.contexts).toContain(head)
  // and the router state no longer holds the part
  await waitFor(() =>
    expect(
      (seen.location?.state as { partId?: string }).partId,
    ).toBeUndefined(),
  )
})

test('[web-content-structure/R9-S12] A part that is gone leaves focus on the h1 and shows no message', async () => {
  // given a pick of a part that the loaded list does not hold
  backend()
  open('/teacher/courses/c1/lessons/l2', {
    title: 'At the market',
    courseTitle: 'English B1',
    partId: 'p404',
  })

  // when the parts have loaded
  await screen.findByRole('list', { name: en.parts.listLabel })

  // then focus is on the h1, no message is shown and the state is cleared
  await waitFor(() => expect(document.activeElement).toBe(h1()))
  expect(within(main()).queryByRole('alert')).toBeNull()
  expect(within(main()).queryByRole('status')).toBeNull()
  await waitFor(() =>
    expect(
      (seen.location?.state as { partId?: string }).partId,
    ).toBeUndefined(),
  )
})

test('[web-content-structure/R9-S13] On phones there is no tree and the back button leads to the course', async () => {
  // given the lesson page at 360 CSS px
  setViewport(360)
  backend({ 'teacher/courses/c1/students': () => json([]) })
  open(lessonPath, linkState)
  await screen.findByRole('heading', { level: 1 })
  await screen.findByRole('list', { name: en.parts.listLabel })

  // then the title bar has the back button, the parent line and the h1, and no tree
  const back = screen.getByRole('button', {
    name: `${en.titleBar.back}: English B1`,
  })
  expect(screen.getAllByText('English B1')).toHaveLength(1)
  expect(h1().textContent).toBe('Greetings')
  expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
  expect(screen.queryByRole('button', { name: en.tree.hide })).toBeNull()
  expect(screen.queryByRole('button', { name: en.tree.show })).toBeNull()
  // and the tab bar's "Courses" item is current
  expect(
    screen
      .getByRole('link', { name: en.rail.courses })
      .getAttribute('aria-current'),
  ).toBe('page')

  // when the teacher activates the back button
  fireEvent.click(back)

  // then the course page opens and its h1 has focus
  await waitFor(() =>
    expect(seen.location?.pathname).toBe('/teacher/courses/c1'),
  )
  await waitFor(() => expect(h1().textContent).toBe('English B1'))
  await waitFor(() => expect(document.activeElement).toBe(h1()))
})

const itemsOf = (part: string, lesson = 'l1') =>
  `teacher/courses/c1/lessons/${lesson}/parts/${part}/items`

test('[web-content-items/R1-S5] A part whose items are loading shows "Loading…" while another shows its answer', async () => {
  // given the items request of "Vocabulary" held and the one of "Dialogues" answering
  const vocabulary = held(() => json([]))
  backend({ [itemsOf('p1')]: vocabulary.route })

  // when the teacher opens the lesson page
  open(lessonPath, linkState)
  const list = await screen.findByRole('list', { name: en.parts.listLabel })

  // then the body of "Vocabulary" is busy with "Loading…" and its head shows its actions
  const first = within(list).getAllByRole('listitem')[0]
  const body = within(first).getByText(en.ui.loading).parentElement
  expect(body?.getAttribute('aria-busy')).toBe('true')
  expect(
    within(first).getByRole('button', { name: 'Rename: Vocabulary' }),
  ).toBeTruthy()
  // and "Dialogues" has no loading text, so the page is not blocked as a whole
  const second = within(list).getAllByRole('listitem')[1]
  await waitFor(() =>
    expect(within(second).queryByText(en.ui.loading)).toBeNull(),
  )
  expect(
    within(second).getByRole('button', { name: 'Rename: Dialogues' }),
  ).toBeTruthy()

  vocabulary.release()
  await waitFor(() =>
    expect(within(first).queryByText(en.ui.loading)).toBeNull(),
  )
})

test('[web-content-items/R1-S6] A part whose items failed shows an alert and recovers with "Try again"', async () => {
  // given the items request of "Vocabulary" failing and the one of "Dialogues" answering
  let broken = true
  backend({
    [itemsOf('p1')]: () => (broken ? problem(500, 'INTERNAL_ERROR') : json([])),
  })

  // when the teacher opens the lesson page
  open(lessonPath, linkState)
  const list = await screen.findByRole('list', { name: en.parts.listLabel })
  const first = within(list).getAllByRole('listitem')[0]
  const alert = await within(first).findByRole('alert')

  // then "Vocabulary" shows the alert with a secondary "Try again" and its actions
  expect(alert.textContent).toBe(en.items.loadFailed)
  const retry = within(first).getByRole('button', { name: en.ui.tryAgain })
  expect(
    within(first).getByRole('button', { name: 'Rename: Vocabulary' }),
  ).toBeTruthy()
  // and "Dialogues" is unaffected
  expect(
    within(within(list).getAllByRole('listitem')[1]).queryByRole('alert'),
  ).toBeNull()

  // after the backend recovers "Try again" brings the items back and the alert goes
  broken = false
  retry.focus()
  fireEvent.click(retry)
  await waitFor(() => expect(within(first).queryByRole('alert')).toBeNull())
  expect(
    within(first).queryByRole('button', { name: en.ui.tryAgain }),
  ).toBeNull()
  // focus was on the removed button: it goes to that part's "Add item"
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(first).getByRole('button', { name: en.items.add }),
    ),
  )
})

test('[web-content-items/R3-S26] A part move holds the item retry, and an item retry holds the part actions', async () => {
  // given "Vocabulary" failed to load its items and a part move is held
  let broken = true
  const move = held(() => json({ ...partsOfL1[0], position: 2 }))
  backend({
    [itemsOf('p1')]: () => (broken ? problem(500, 'INTERNAL_ERROR') : json([])),
    'teacher/courses/c1/lessons/l1/parts/p2/position': move.route,
  })
  open(lessonPath, linkState)
  const list = await screen.findByRole('list', { name: en.parts.listLabel })
  const first = within(list).getAllByRole('listitem')[0]
  const retry = await within(first).findByRole('button', {
    name: en.ui.tryAgain,
  })
  fireEvent.click(screen.getByRole('button', { name: 'Up: Dialogues' }))
  const before = fetchMock.mock.calls.length

  // when the teacher presses "Try again" while the move is held
  broken = false
  fireEvent.click(retry)

  // then no items request is sent
  expect(fetchMock.mock.calls.length).toBe(before)
  expect(within(first).getByRole('alert')).toBeTruthy()
})

test('[web-content-items/R3-S26] While an item retry runs the part actions are ignored', async () => {
  // given "Vocabulary" failed and its retry is held
  let first = true
  const retried = held(() => json([]))
  backend({
    [itemsOf('p1')]: () => {
      if (first) {
        first = false
        return problem(500, 'INTERNAL_ERROR')
      }
      return retried.route()
    },
  })
  open(lessonPath, linkState)
  const list = await screen.findByRole('list', { name: en.parts.listLabel })
  const head = within(list).getAllByRole('listitem')[0]
  fireEvent.click(
    await within(head).findByRole('button', { name: en.ui.tryAgain }),
  )
  const before = fetchMock.mock.calls.length

  // when the teacher presses part buttons meanwhile
  fireEvent.click(screen.getByRole('button', { name: 'Down: Vocabulary' }))
  fireEvent.click(screen.getByRole('button', { name: 'Rename: Dialogues' }))

  // then no request is sent and no dialog opens
  expect(fetchMock.mock.calls.length).toBe(before)
  expect(screen.queryByRole('dialog')).toBeNull()
  retried.release()
  await waitFor(() => expect(within(head).queryByRole('alert')).toBeNull())

  // and the part actions act again once the answer has returned
  fireEvent.click(screen.getByRole('button', { name: 'Rename: Dialogues' }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
})

test('[web-content-structure/R9-S12] The pick of a part keeps the search string of the address', async () => {
  // given a link that carries a part and an address with ?item, an item of the lesson
  backend({ [itemsOf('p1')]: () => json([theory('i2', 'B')]) })
  open(`${lessonPath}?item=i2`, { ...linkState, partId: 'p2' })

  // when the parts have loaded and the pick has run
  await screen.findByRole('list', { name: en.parts.listLabel })

  // then the state is cleared and the search string stays
  await waitFor(() =>
    expect(
      (seen.location?.state as { partId?: string }).partId,
    ).toBeUndefined(),
  )
  expect(seen.location?.search).toBe('?item=i2')
})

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

const partItem = (name: string) =>
  within(screen.getByRole('list', { name: en.parts.listLabel }))
    .getAllByRole('listitem')
    .find((li) => li.querySelector('h2')?.textContent === name)!

test('[web-content-items/R1-S1] Each part lists its items as rows', async () => {
  // given "Vocabulary" with two theory items and "Dialogues" with none, at 80rem and wider
  backend({
    [itemsOf('p1')]: () =>
      json([
        theory('i1', 'Hello, my name is Anna.'),
        theory('i2', 'Goodbye!', 2),
      ]),
  })

  // when the teacher opens the lesson page
  open(lessonPath, linkState)
  await screen.findByRole('list', { name: 'Items in “Vocabulary”' })

  // then the list holds two rows in order, each one button named type, comma, text
  const rows = within(
    screen.getByRole('list', { name: 'Items in “Vocabulary”' }),
  ).getAllByRole('button')
  expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
    'Theory, Hello, my name is Anna.',
    'Theory, Goodbye!',
  ])
  // and a row shows its icon, the short type name and the text, with no button inside
  expect(rows[0].querySelector('svg')).toBeTruthy()
  expect(rows[0].textContent).toBe('TheoryHello, my name is Anna.')
  expect(rows[0].querySelector('button')).toBeNull()
  expect(rows[0].tabIndex).toBe(0)
  // and "Dialogues" has no list, and one items request per part was sent
  expect(within(partItem('Dialogues')).queryByRole('list')).toBeNull()
  const requests = fetchMock.mock.calls
    .map(([url]) => String(url))
    .filter((url) => url.endsWith('/items'))
  expect(requests).toHaveLength(3)
})

test('[web-content-items/R1-S2] The part head shows the item count beside the name', async () => {
  // given 12 items, 1 item and none, and in a second run the language ru
  const many = Array.from({ length: 12 }, (_, i) =>
    theory(`m${i}`, `T${i}`, i + 1),
  )
  const backendCounts = () =>
    backend({
      [itemsOf('p1')]: () => json(many),
      [itemsOf('p2')]: () => json([theory('d1', 'Hi')]),
    })
  for (const [language, counts] of [
    ['en', ['12\u00a0items', '1\u00a0item', '0\u00a0items']],
    ['ru', ['12\u00a0элементов', '1\u00a0элемент', '0\u00a0элементов']],
  ] as const) {
    await i18next.changeLanguage(language)
    backendCounts()

    // when the teacher opens the lesson page
    const view = open(lessonPath, linkState)
    await screen.findByRole('list', { name: i18next.t('parts.listLabel') })

    // then each head shows its count as plain text in a sibling of the h2
    await waitFor(() =>
      expect(
        screen
          .getAllByRole('heading', { level: 2 })
          .map((heading) => [
            heading.textContent,
            heading.nextElementSibling?.textContent,
          ]),
      ).toEqual([
        ['Vocabulary', counts[0]],
        ['Dialogues', counts[1]],
        ['Quiz', counts[2]],
      ]),
    )
    for (const heading of screen.getAllByRole('heading', { level: 2 })) {
      const count = heading.nextElementSibling!
      expect(count.getAttribute('aria-live')).toBeNull()
      expect(count.getAttribute('role')).toBeNull()
    }
    view.unmount()
  }
  await i18next.changeLanguage('en')
  // and Russian 2 reads "элемента"
  expect(ru.items.count_few.replace('{{count, number}}', '2')).toBe(
    '2\u00a0элемента',
  )
})

test('[web-content-items/R1-S3] A row shows the first non-blank line and wraps it', async () => {
  // given an item with blank leading lines and one 200-letter word
  const line = 'Йогурт и ёмкость: Съешьте ещё этих мягких французских булок'
  const word = 'ы'.repeat(200)
  backend({
    [itemsOf('p1')]: () =>
      json([theory('i1', `\n\n${line}\nSecond line`), theory('i2', word, 2)]),
  })

  // when the teacher opens the lesson page
  open(lessonPath, linkState)
  const rows = within(
    await screen.findByRole('list', { name: 'Items in “Vocabulary”' }),
  ).getAllByRole('button')

  // then the first row shows only the first non-blank line, the second the whole word
  expect(rows[0].textContent).toBe(`Theory${line}`)
  expect(rows[1].textContent).toBe(`Theory${word}`)
  // and the text carries no clamp: it wraps (the row's CSS), nothing is cut in the DOM
  expect(rows[1].querySelector('svg')).toBeTruthy()
})

test('[web-content-items/R1-S4] An item of another type is shown as "Other"', async () => {
  // given an item of the type unregistered-type with no text, in en and in ru
  for (const [language, other] of [
    ['en', en.items.types.other.short],
    ['ru', ru.items.types.other.short],
  ] as const) {
    await i18next.changeLanguage(language)
    backend({
      [itemsOf('p1')]: () =>
        json([
          {
            ...theory('g1', ''),
            type: 'unregistered-type',
            payload: { sentence: 'x' },
          },
        ]),
    })

    // when the teacher opens the lesson page
    const view = open(lessonPath, linkState)
    const row = within(
      await screen.findByRole('list', {
        name: i18next.t('items.listLabel', { title: 'Vocabulary' }),
      }),
    ).getByRole('button')

    // then the icon slot is empty and the name is "Other", with no text line
    expect(row.querySelector('svg')).toBeNull()
    expect(row.textContent).toBe(other)
    expect(row.getAttribute('aria-label')).toBe(other)
    view.unmount()
  }
  await i18next.changeLanguage('en')
})

test('[web-content-items/R1-S7] An empty part shows its text and "Add item"', async () => {
  // given "Dialogues" answers an empty list
  backend()

  // when the teacher opens the lesson page
  open(lessonPath, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  await waitFor(() => expect(screen.queryByText(en.ui.loading)).toBeNull())

  // then the part shows the text, then "Add item", with no list, and its count and actions
  const part = partItem('Dialogues')
  const text = within(part).getByText(en.items.empty)
  const add = within(part).getByRole('button', { name: en.items.add })
  expect(
    text.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(within(part).queryByRole('list')).toBeNull()
  expect(part.textContent).toContain('0\u00a0items')
  expect(
    within(part).getByRole('button', { name: 'Rename: Dialogues' }),
  ).toBeTruthy()
  // and "Add item" opens the type picker, not a dialog (R2-S1, R2-S2)
  expect(add.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(add)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(add.getAttribute('aria-expanded')).toBe('true')
})

test('[web-content-items/R1-S8] A row in its default state has no aria-current', async () => {
  // given three items and none selected, at 80rem and wider
  backend({
    [itemsOf('p1')]: () =>
      json([theory('i1', 'A'), theory('i2', 'B', 2), theory('i3', 'C', 3)]),
  })

  // when the teacher opens the lesson page
  open(lessonPath, linkState)
  const rows = within(
    await screen.findByRole('list', { name: 'Items in “Vocabulary”' }),
  ).getAllByRole('button')

  // then no row has aria-current and each row carries the same type name
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    null,
    null,
  ])
})

test('[web-content-items/R1-S11] The selected row alone has aria-current from 64rem', async () => {
  // given an address that names the second item, at 80rem
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
  })

  // when the teacher opens the lesson page
  open(`${lessonPath}?item=i2`, linkState)
  const rows = within(
    await screen.findByRole('list', { name: 'Items in “Vocabulary”' }),
  ).getAllByRole('button')

  // then that row alone is current
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    'true',
  ])
})

test('[web-content-items/R1-S14] Phones show no selected row', async () => {
  // given an item chosen by a tap at 360 CSS px and then the back button pressed
  setViewport(360)
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
  })
  open(lessonPath, linkState)
  fireEvent.click((await rowsOfPart('Vocabulary'))[1])
  fireEvent.click(
    await screen.findByRole('button', { name: 'Back: Greetings' }),
  )

  // when the outline is shown again
  const rows = await rowsOfPart('Vocabulary')

  // then no row has aria-current
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    null,
  ])
})

const rowsOfPart = async (name: string) =>
  within(
    await screen.findByRole('list', { name: `Items in “${name}”` }),
  ).getAllByRole('button')

test('[web-content-items/R1-S15] Choosing a row at 64rem and wider replaces the entry and keeps focus on it', async () => {
  // given the lesson page at 80rem with no item selected
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
  })
  open(lessonPath, linkState)
  const rows = await rowsOfPart('Vocabulary')
  expect(seen.location?.search).toBe('')

  // when the teacher chooses the second row
  fireEvent.click(rows[1])

  // then the address gets ?item=i2 by replacing the entry, the row is selected and has focus
  await waitFor(() => expect(seen.location?.search).toBe('?item=i2'))
  expect(seen.navigation).toBe('REPLACE')
  expect(rows[1].getAttribute('aria-current')).toBe('true')
  expect(document.activeElement).toBe(rows[1])
})

test('[web-content-items/R1-S15] Below 64rem choosing a row pushes an entry', async () => {
  // given the lesson page at 360 CSS px
  setViewport(360)
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
  })
  open(lessonPath, linkState)
  const rows = await rowsOfPart('Vocabulary')

  // when the teacher taps the second row
  fireEvent.click(rows[1])

  // then the address gets ?item=i2 by pushing an entry, and no row is marked
  await waitFor(() => expect(seen.location?.search).toBe('?item=i2'))
  expect(seen.navigation).toBe('PUSH')
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    null,
  ])
})

test('[web-content-items/R1-S16] A deep link selects the item after the items load', async () => {
  // given ?item=i2 and the items request of "Vocabulary" held
  const vocabulary = held(() => json([theory('i1', 'A'), theory('i2', 'B', 2)]))
  backend({ [itemsOf('p1')]: vocabulary.route })

  // when the page is opened and then the request answers
  open(`${lessonPath}?item=i2`, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

  // then the id is kept while held, and the row is selected once answered
  expect(seen.location?.search).toBe('?item=i2')
  vocabulary.release()
  const rows = await rowsOfPart('Vocabulary')
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    'true',
  ])
  expect(seen.location?.search).toBe('?item=i2')
})

test.each(['nope', 'i7'])(
  '[web-content-items/R1-S17] An unknown item id (%s) is dropped once every part answered',
  async (id) => {
    // given an id found in no part (i7 belongs to another lesson) and the items of
    // "Vocabulary" held while the others answered
    const vocabulary = held(() => json([theory('i1', 'A')]))
    backend({ [itemsOf('p1')]: vocabulary.route })

    // when the page is shown
    open(`${lessonPath}?item=${id}`, linkState)
    await screen.findByRole('list', { name: en.parts.listLabel })
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

    // then the id is kept while a part is loading
    expect(seen.location?.search).toBe(`?item=${id}`)

    // and removed by replacing the entry once every part answered, with no row selected
    vocabulary.release()
    await waitFor(() => expect(seen.location?.search).toBe(''))
    expect(seen.navigation).toBe('REPLACE')
    expect(
      (await rowsOfPart('Vocabulary')).map((row) =>
        row.getAttribute('aria-current'),
      ),
    ).toEqual([null])
  },
)

test('[web-content-items/R1-S29] A found item is selected while another part is still loading', async () => {
  // given ?item=i2 in "Vocabulary", which answered, and "Dialogues" held
  const dialogues = held(() => json([]))
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
    [itemsOf('p2')]: dialogues.route,
  })

  // when the page is shown
  open(`${lessonPath}?item=i2`, linkState)
  const rows = await rowsOfPart('Vocabulary')

  // then the row is selected and the id stays while "Dialogues" loads
  expect(rows[1].getAttribute('aria-current')).toBe('true')
  expect(within(partItem('Dialogues')).getByText(en.ui.loading)).toBeTruthy()
  expect(seen.location?.search).toBe('?item=i2')
  dialogues.release()
})

test('[web-content-items/R1-S30] An id that cannot be resolved while a part failed is kept until "Try again" answers', async () => {
  // given ?item=i9, every part answered and "Dialogues" failed
  let answer: 'broken' | 'found' | 'missing' = 'broken'
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A')]),
    [itemsOf('p2')]: () =>
      answer === 'broken'
        ? problem(500, 'INTERNAL_ERROR')
        : json(answer === 'found' ? [theory('i9', 'Z')] : []),
  })
  open(`${lessonPath}?item=i9`, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  const dialogues = partItem('Dialogues')
  const retry = await within(dialogues).findByRole('button', {
    name: en.ui.tryAgain,
  })
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

  // then the id stays and no row is selected
  expect(seen.location?.search).toBe('?item=i9')
  expect(
    (await rowsOfPart('Vocabulary')).map((row) =>
      row.getAttribute('aria-current'),
    ),
  ).toEqual([null])

  // and after "Try again" brings the item it is selected
  answer = 'found'
  fireEvent.click(retry)
  const rows = await rowsOfPart('Dialogues')
  expect(rows[0].getAttribute('aria-current')).toBe('true')
  expect(seen.location?.search).toBe('?item=i9')
})

test('[web-content-items/R1-S30] An id still missing after "Try again" answered is dropped', async () => {
  // given ?item=i9 and "Dialogues" failed, then "Try again" brings items without it
  let broken = true
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A')]),
    [itemsOf('p2')]: () =>
      broken ? problem(500, 'INTERNAL_ERROR') : json([theory('i3', 'C')]),
  })
  open(`${lessonPath}?item=i9`, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  const retry = await within(partItem('Dialogues')).findByRole('button', {
    name: en.ui.tryAgain,
  })
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
  expect(seen.location?.search).toBe('?item=i9')

  // when "Try again" answers
  broken = false
  fireEvent.click(retry)

  // then the id is dropped by replacing the entry
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
})

test('[web-content-items/R1-S30] At 360 CSS px the id stays too while a part failed', async () => {
  // given ?item=i9 at 360 CSS px, every part answered and "Dialogues" failed
  setViewport(360)
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A')]),
    [itemsOf('p2')]: () => problem(500, 'INTERNAL_ERROR'),
  })

  // when the page is shown
  open(`${lessonPath}?item=i9`, linkState)
  const back = await screen.findByRole('button', { name: 'Back: Greetings' })
  await screen.findByText(en.items.editor.empty)
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

  // then the editor view shows the prompt text, the id stays in the address, and no list
  expect(seen.location?.search).toBe('?item=i9')
  expect(screen.queryByRole('list', { name: en.parts.listLabel })).toBeNull()

  // and the back button leads to the outline, replacing the entry
  fireEvent.click(back)
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(seen.location?.search).toBe('')
  expect(seen.navigation).toBe('REPLACE')
})

// The heads' buttons of a part by their accessible name.
const headButton = (part: string, word: string) =>
  within(partItem(part)).queryByRole('button', { name: `${word}: ${part}` })
const shownHeads = () =>
  ['Vocabulary', 'Dialogues', 'Quiz'].filter(
    (part) => headButton(part, 'Delete') !== null,
  )

function threeParts() {
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
    [itemsOf('p2')]: () => json([theory('i3', 'C')]),
    [itemsOf('p3')]: () => json([theory('i4', 'D')]),
  })
}

test('[web-content-structure/R9-S17] Heads with items that no source names show the name and the count only', async () => {
  // given three parts with items and nothing selected, focused or acted on, at 80rem
  threeParts()
  open(lessonPath, linkState)
  await rowsOfPart('Quiz')

  // then no head has a button: not in the accessibility tree, not in the tab order
  expect(shownHeads()).toEqual([])
  const list = screen.getByRole('list', { name: en.parts.listLabel })
  for (const word of ['Delete', 'Rename', 'Up', 'Down']) {
    expect(
      within(list).queryAllByRole('button', { name: new RegExp(`^${word}: `) }),
    ).toEqual([])
  }
  // and each head still shows its name and its count
  expect(partItem('Dialogues').textContent).toContain('1\u00a0item')
})

test('[web-content-structure/R9-S19] A part whose items are loading shows its actions until the items answer', async () => {
  // given the items request of "Vocabulary" held, nothing selected or focused
  const vocabulary = held(() => json([theory('i1', 'A')]))
  backend({ [itemsOf('p1')]: vocabulary.route })
  open(lessonPath, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })

  // then its head shows both lines without the count and the body says "Loading…"
  expect(headButton('Vocabulary', 'Delete')).toBeTruthy()
  expect(headButton('Vocabulary', 'Down')).toBeTruthy()
  expect(partItem('Vocabulary').textContent).toContain(en.ui.loading)
  expect(partItem('Vocabulary').textContent).not.toContain('item')

  // when the items answer with an item, the head follows the reveal rule
  vocabulary.release()
  await rowsOfPart('Vocabulary')
  expect(headButton('Vocabulary', 'Delete')).toBeNull()
})

test('[web-content-structure/R9-S20] A part whose items failed shows its actions, and hides them after a retry that brings items', async () => {
  // given the items request of "Vocabulary" failing
  let answer: () => Response = () => problem(500, 'INTERNAL_ERROR')
  backend({ [itemsOf('p1')]: () => answer() })
  open(lessonPath, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  const retry = await within(partItem('Vocabulary')).findByRole('button', {
    name: en.ui.tryAgain,
  })

  // then its head shows both lines without the count
  expect(headButton('Vocabulary', 'Delete')).toBeTruthy()
  expect(headButton('Vocabulary', 'Up')).toBeTruthy()

  // when "Try again" succeeds with items
  answer = () => json([theory('i1', 'A')])
  fireEvent.click(retry)
  await rowsOfPart('Vocabulary')

  // then the head follows the reveal rule
  expect(headButton('Vocabulary', 'Delete')).toBeNull()
})

test('[web-content-structure/R9-S21] On phones every head shows its actions, in English and in Russian', async () => {
  // given three parts with items at 360 CSS px, none selected
  setViewport(360)
  for (const language of ['en', 'ru'] as const) {
    await i18next.changeLanguage(language)
    threeParts()
    const view = open(lessonPath, linkState)
    await screen.findByRole('list', { name: i18next.t('parts.listLabel') })
    await waitFor(() =>
      expect(screen.queryByText(i18next.t('ui.loading'))).toBeNull(),
    )

    // then every head has its four buttons
    const list = screen.getByRole('list', {
      name: i18next.t('parts.listLabel'),
    })
    for (const part of Array.from(list.children) as HTMLElement[]) {
      expect(
        within(part)
          .getAllByRole('button')
          .filter((control) =>
            control.getAttribute('aria-label')?.includes(': '),
          ),
        language,
      ).toHaveLength(4)
    }
    view.unmount()
  }
})

test('[web-content-structure/R9-S22] The part of the selected row shows its actions, and the next selection moves them', async () => {
  // given three parts with items, hidden; the browser's mouse focus is not keyboard focus
  threeParts()
  open(lessonPath, linkState)
  const second = (await rowsOfPart('Dialogues'))[0]
  const third = (await rowsOfPart('Quiz'))[0]
  keyboardFocus = false

  // when the teacher presses the mouse button on a row of the second part and holds it
  fireEvent.mouseDown(second)
  // then no line moves (R9-S28)
  expect(shownHeads()).toEqual([])

  // and on release the click selects the item and the head is shown by the selection
  fireEvent.click(second)
  await waitFor(() => expect(shownHeads()).toEqual(['Dialogues']))
  expect(second.getAttribute('aria-current')).toBe('true')

  // when an item of the third part is chosen
  fireEvent.click(third)

  // then the third head shows and the second is hidden again
  await waitFor(() => expect(shownHeads()).toEqual(['Quiz']))
})

test('[web-content-structure/R9-S23] Keyboard focus in a part shows its actions and leaving it hides them', async () => {
  // given three parts with items, hidden, and focus on the first part's "Add item"
  threeParts()
  open(lessonPath, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  await rowsOfPart('Vocabulary')
  await rowsOfPart('Dialogues')
  await rowsOfPart('Quiz')
  const addFirst = within(partItem('Vocabulary')).getByRole('button', {
    name: en.items.add,
  })
  await rowsOfPart('Dialogues')
  keyboardFocus = false
  act(() => addFirst.focus())
  expect(shownHeads()).toEqual([])
  keyboardFocus = true

  // when focus enters the second part's first row by keyboard
  const row = (await rowsOfPart('Dialogues'))[0]
  act(() => row.focus())

  // then the second head shows both lines and its "Delete" is reachable
  expect(shownHeads()).toEqual(['Dialogues'])
  act(() => headButton('Dialogues', 'Delete')!.focus())
  expect(document.activeElement).toBe(headButton('Dialogues', 'Delete'))
  expect(shownHeads()).toEqual(['Dialogues'])

  // and when focus leaves the part its head is hidden again, here for the first part's
  // "Add item", whose own part is revealed by that focus
  act(() => addFirst.focus())
  expect(shownHeads()).toEqual(['Vocabulary'])
  act(() => screen.getByRole('button', { name: en.parts.add }).focus())
  expect(shownHeads()).toEqual([])
})

test('[web-content-structure/R9-S39] The tree and the rail item follow the width', async () => {
  const rail = () =>
    screen
      .getByRole('link', { name: en.rail.courses })
      .getAttribute('aria-current')
  // given the lesson page at 80rem and wider: the tree is in place
  backend({ 'teacher/courses/c1/students': () => json([]) })
  open(lessonPath, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(screen.getByRole('navigation', { name: en.tree.label })).toBeTruthy()
  expect(rail()).toBe('page')

  // when the width is between 64rem and 80rem: a drawer, closed, with its button
  setViewport(1024)
  await waitFor(() =>
    expect(
      screen.queryByRole('navigation', { name: en.tree.label }),
    ).toBeNull(),
  )
  expect(screen.getByRole('button', { name: en.tree.show })).toBeTruthy()
  expect(rail()).toBe('page')

  // and below 64rem: no tree and no button, the title bar's back button leads to the course
  setViewport(360)
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: en.tree.show })).toBeNull(),
  )
  expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
  expect(
    screen.getByRole('button', { name: `${en.titleBar.back}: English B1` }),
  ).toBeTruthy()
  expect(rail()).toBe('page')
})

// The phone editor view (task 5.1).
const phoneTap = async (index = 1) => {
  setViewport(360)
  backend({
    [itemsOf('p1')]: () =>
      json([
        theory('i1', 'A'),
        theory('i2', 'Goodbye!', 2),
        theory('i3', 'C', 3),
      ]),
  })
  open(lessonPath, linkState)
  fireEvent.click((await rowsOfPart('Vocabulary'))[index])
  return screen.findByRole('heading', { level: 2, name: 'Theory' })
}

test('[web-content-items/R1-S24] On phones a row opens the editor view', async () => {
  // given the outline at 360 CSS px
  // when the teacher taps the second row
  const editorHeading = await phoneTap()

  // then an entry is pushed with the marker, the outline is replaced by the editor view
  expect(seen.navigation).toBe('PUSH')
  expect(seen.location?.search).toBe('?item=i2')
  expect(seen.location?.state).toMatchObject({ itemEntry: true })
  expect(screen.queryByRole('list', { name: en.parts.listLabel })).toBeNull()
  // and the title bar keeps the h1 and the parent line, the back button is named by lesson
  expect(h1().textContent).toBe('Greetings')
  expect(screen.getByText('English B1')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Back: Greetings' })).toBeTruthy()
  // and focus is on the item's heading, the text is shown
  await waitFor(() => expect(document.activeElement).toBe(editorHeading))
  // (#119: the text is in the textarea and in the "How students see it" box)
  expect(screen.getAllByText('Goodbye!')).toHaveLength(2)
})

test('[web-content-items/R1-S25] On phones the back button returns to the outline and the open row', async () => {
  // given the editor view of a tapped item
  await phoneTap()

  // when the teacher presses the back button
  fireEvent.click(screen.getByRole('button', { name: 'Back: Greetings' }))

  // then the entry is popped (the marker), the address has no item, focus is on the row
  const rows = await rowsOfPart('Vocabulary')
  expect(seen.navigation).toBe('POP')
  expect(seen.location?.search).toBe('')
  await waitFor(() => expect(document.activeElement).toBe(rows[1]))
})

test('[web-content-items/R1-S26] A deep link opens the editor view and back replaces the entry', async () => {
  // given a deep link at 360 CSS px
  setViewport(360)
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
  })
  open(`${lessonPath}?item=i2`, linkState)
  const back = await screen.findByRole('button', { name: 'Back: Greetings' })
  await screen.findByRole('heading', { level: 2, name: 'Theory' })

  // when the teacher presses the back button
  fireEvent.click(back)

  // then the entry is replaced (no marker), the outline shows with focus on the row
  const rows = await rowsOfPart('Vocabulary')
  expect(seen.navigation).toBe('REPLACE')
  expect(seen.location?.search).toBe('')
  expect(seen.location?.state).not.toMatchObject({ itemEntry: true })
  await waitFor(() => expect(document.activeElement).toBe(rows[1]))
})

test('[web-content-items/R1-S26] A deleted item in a deep link shows "Loading…" and then the outline', async () => {
  // given a deep link of an item that no part holds, the parts' items held
  setViewport(360)
  const gate = held(() => json([theory('i1', 'A')]))
  backend({ [itemsOf('p1')]: gate.route })
  open(`${lessonPath}?item=i2`, linkState)

  // then the editor view shows "Loading…" while the id is unresolved
  await screen.findByRole('button', { name: 'Back: Greetings' })
  await waitFor(() =>
    expect(screen.getAllByText(en.ui.loading)).toHaveLength(1),
  )

  // when every part has answered
  await gate.release()

  // then the outline is shown, the id is dropped, and no message is shown
  await screen.findByRole('list', { name: en.parts.listLabel })
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(within(main()).queryByRole('alert')).toBeNull()
})

test('[web-content-items/R1-S31] The phone editor view shows "Loading…" and the back button works', async () => {
  // given a deep link with the items request of the holding part held
  setViewport(360)
  const gate = held(() => json([theory('i1', 'A'), theory('i2', 'B', 2)]))
  backend({ [itemsOf('p1')]: gate.route })
  open(`${lessonPath}?item=i2`, linkState)

  // then the view shows the back button and "Loading…", no head
  const back = await screen.findByRole('button', { name: 'Back: Greetings' })
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 2, name: 'Theory' })).toBeNull()

  // when the request answers
  await gate.release()

  // then the head and the body are shown and the back button works
  await screen.findByRole('heading', { level: 2, name: 'Theory' })
  fireEvent.click(back)
  await screen.findByRole('list', { name: en.parts.listLabel })
})

test('[web-content-items/R1-S36] Back after a choice at 64rem and wider then narrowing replaces the entry', async () => {
  // given an item chosen by a row at 1024 (the entry replaced, no marker)
  setViewport(1024)
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
  })
  open(lessonPath, linkState)
  fireEvent.click((await rowsOfPart('Vocabulary'))[1])
  await waitFor(() => expect(seen.location?.search).toBe('?item=i2'))
  expect(seen.location?.state).not.toMatchObject({ itemEntry: true })

  // when the window is narrowed and the back button pressed
  setViewport(768)
  fireEvent.click(
    await screen.findByRole('button', { name: 'Back: Greetings' }),
  )

  // then the entry is replaced by the outline address and focus is on the open row
  const rows = await rowsOfPart('Vocabulary')
  expect(seen.navigation).toBe('REPLACE')
  expect(seen.location?.pathname).toBe(lessonPath)
  expect(seen.location?.search).toBe('')
  await waitFor(() => expect(document.activeElement).toBe(rows[1]))
})

test('[web-content-items/R1-S36] An entry pushed at 360 keeps its marker after widening and narrowing', async () => {
  // given a tapped item, the window widened to 1100 and narrowed again
  await phoneTap()
  setViewport(1100)
  setViewport(360)

  // when the back button is pressed
  fireEvent.click(
    await screen.findByRole('button', { name: 'Back: Greetings' }),
  )

  // then the entry is popped, as in R1-S25
  await rowsOfPart('Vocabulary')
  expect(seen.navigation).toBe('POP')
  expect(seen.location?.search).toBe('')
})

test('[web-content-items/R3-S3] The phone head has "Delete" before "Up" and "Down" in the tab order', async () => {
  // given the editor view of a middle item
  await phoneTap()

  // then the buttons of the head (not the form's) are Delete, Up, Down in the DOM order
  const names = within(
    screen.getByRole('region', { name: en.items.editor.label }),
  )
    .getAllByRole('button')
    .filter((button) => !button.closest('form'))
    .map((button) => button.textContent)
  expect(names).toEqual(['Delete', 'Up', 'Down'])
})

// "Vocabulary", "Words" and "Dialogues"; "Words" may be deleted in another tab, after which
// the parts list answers without it (or with a 404 when the whole lesson is gone).
const wordsParts = [
  row('p1', 'Vocabulary', 1),
  row('p2', 'Words', 2),
  row('p3', 'Dialogues', 3),
]
function wordsBackend(
  routes: Record<string, Route>,
  after: () => 'kept' | 'partGone' | 'lessonGone',
) {
  const sent = { parts: 0 }
  backend({
    'teacher/courses/c1/lessons/l1/parts': () => {
      sent.parts++
      if (sent.parts === 1) return json(wordsParts)
      const state = after()
      if (state === 'lessonGone') return problem(404)
      return json(
        state === 'partGone'
          ? [row('p1', 'Vocabulary', 1), row('p3', 'Dialogues', 2)]
          : wordsParts,
      )
    },
    ...routes,
  })
  return sent
}

const h2 = (name: string) => screen.queryByRole('heading', { level: 2, name })

async function expectWordsLeft(sent: { parts: number }) {
  expect(await within(main()).findByText(en.parts.errors.gone)).toBeTruthy()
  expect(
    within(main())
      .getAllByRole('alert')
      .some((alert) => alert.textContent === en.parts.errors.gone),
  ).toBe(true)
  expect(h2('Words')).toBeNull()
  expect(sent.parts).toBe(2)
  expect(screen.queryByText(en.items.loadFailed)).toBeNull()
  expect(screen.queryByRole('button', { name: en.ui.tryAgain })).toBeNull()
}

test('[web-content-items/R1-S38] A first items request answered 404 reloads the parts list and the part leaves, with focus kept', async () => {
  // given "Words" deleted in another tab after the parts list answered, its items request held
  const words = held(() => problem(404))
  const sent = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'A')]),
      [itemsOf('p2')]: words.route,
      [itemsOf('p3')]: () => json([theory('i3', 'C')]),
    },
    () => 'partGone',
  )
  open(lessonPath, linkState)
  await rowsOfPart('Dialogues')
  const focused = document.activeElement

  // when the first items request of "Words" answers 404
  words.release()

  // then the parts list is requested again and "Words" leaves with the message
  await expectWordsLeft(sent)
  // and the focus stays where it was
  expect(document.activeElement).toBe(focused)
})

test('[web-content-items/R1-S38] "Try again" of a part answered 404 reloads the parts list: the part leaves, or the lesson is not found', async () => {
  for (const lessonGone of [false, true]) {
    // given the items of "Words" failed with 500, then "Words" (or the lesson) deleted
    let deleted = false
    const sent = wordsBackend(
      {
        [itemsOf('p1')]: () => json([theory('i1', 'A')]),
        [itemsOf('p2')]: () =>
          deleted ? problem(404) : problem(500, 'INTERNAL_ERROR'),
        [itemsOf('p3')]: () => json([theory('i3', 'C')]),
      },
      () => (lessonGone ? 'lessonGone' : 'partGone'),
    )
    open(lessonPath, linkState)
    await rowsOfPart('Dialogues')
    const retry = await within(partItem('Words')).findByRole('button', {
      name: en.ui.tryAgain,
    })
    deleted = true

    // when the teacher presses "Try again" of "Words", which answers 404
    retry.focus()
    fireEvent.click(retry)

    if (lessonGone) {
      // then the page shows the lesson not-found state with focus on its h1
      expect(
        await within(main()).findByText(en.parts.lessonNotFound),
      ).toBeTruthy()
      await waitFor(() => expect(document.activeElement).toBe(h1()))
      expect(sent.parts).toBe(2)
      expect(screen.queryByRole('button', { name: en.ui.tryAgain })).toBeNull()
    } else {
      // then "Words" leaves the outline with the message, focus on the next part's head
      await expectWordsLeft(sent)
      await waitFor(() => expect(document.activeElement).toBe(h2('Dialogues')))
    }
    cleanup()
  }
})

test('[web-content-items/R1-S38] "Try again" of the alert left by a failed list request after a move, answered 404, lets the part leave', async () => {
  // given the second item of "Words" selected and moved up, the list request after the move
  // failing, so its alert with "Try again" stays above the rows
  let words = 0
  const sent = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'A')]),
      [itemsOf('p2')]: () => {
        words++
        if (words === 1) {
          return json([theory('w1', 'One'), theory('w2', 'Two', 2)])
        }
        // the reload after the move fails; then "Words" is deleted in another tab
        return words === 2 ? problem(500, 'INTERNAL_ERROR') : problem(404)
      },
      [`${itemsOf('p2')}/w2/position`]: () => json(theory('w2', 'Two', 1)),
      [itemsOf('p3')]: () => json([theory('i3', 'C')]),
    },
    () => 'partGone',
  )
  open(`${lessonPath}?item=w2`, linkState)
  await rowsOfPart('Words')
  const editor = screen.getByRole('region', { name: en.items.editor.label })
  fireEvent.click(await within(editor).findByRole('button', { name: /^Up:/ }))
  const retry = await within(partItem('Words')).findByRole('button', {
    name: en.ui.tryAgain,
  })
  expect(await rowsOfPart('Words')).toHaveLength(2)

  // when the teacher presses its "Try again", which answers 404
  retry.focus()
  fireEvent.click(retry)

  // then "Words" leaves the outline with the message, focus on the next part's head
  await expectWordsLeft(sent)
  await waitFor(() => expect(document.activeElement).toBe(h2('Dialogues')))
})

// The open item's text field, and the run with unsaved changes in X (M27): "Words" has left
// the outline with its message, but the editor shows the gone state of R8-S19 with the typed
// text kept, `?item` still naming X and focus on "Close item"; "Close item" then drops the
// selection and the id by replacing the entry and focuses the head of "Dialogues", the part
// after "Words", with no second alert and no request (R8-S20).
const editorText = () =>
  within(screen.getByRole('region', { name: en.items.editor.label })).getByRole(
    'textbox',
    { name: en.items.theory.textLabel },
  )

async function expectGoneThenClosed(sent: { parts: number }, typed: string) {
  expect(await within(main()).findByText(en.parts.errors.gone)).toBeTruthy()
  expect(sent.parts).toBe(2)
  expect(h2('Words')).toBeNull()
  const editor = screen.getByRole('region', { name: en.items.editor.label })
  const close = await within(editor).findByRole('button', {
    name: en.items.editor.gone.close,
  })
  await waitFor(() => expect(document.activeElement).toBe(close))
  expect(within(editor).getByRole('alert').textContent).toBe(
    en.items.editor.gone.message,
  )
  expect((editorText() as HTMLTextAreaElement).value).toBe(typed)
  expect(
    within(editor).queryByRole('button', { name: en.items.editor.save }),
  ).toBeNull()
  expect(
    within(editor).queryByRole('button', { name: en.items.editor.discard }),
  ).toBeNull()
  expect(seen.location?.search).toBe('?item=x')
  expect(screen.queryByText(en.items.editor.empty)).toBeNull()

  const requests = fetchMock.mock.calls.length
  fireEvent.click(close)

  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
  expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(h2('Dialogues')))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(within(main()).getAllByText(en.parts.errors.gone)).toHaveLength(1)
  expect(fetchMock.mock.calls.length).toBe(requests)
}

test('[web-content-items/R1-S39] A create that finds the part gone drops the selection of its item although another part failed', async () => {
  // given "Dialogues" failed, the item X of "Words" selected, and "Words" deleted
  let words = 0
  const sent = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'A')]),
      [itemsOf('p2')]: () => {
        words++
        return words === 1 ? json([theory('x', 'X')]) : problem(404)
      },
      [itemsOf('p3')]: () => problem(500, 'INTERNAL_ERROR'),
    },
    () => 'partGone',
  )
  open(`${lessonPath}?item=x`, linkState)
  await rowsOfPart('Words')
  await within(partItem('Dialogues')).findByRole('alert')

  // when the teacher picks "Theory" in the picker of "Words" and the create answers 404
  fireEvent.click(
    within(partItem('Words')).getByRole('button', { name: en.items.add }),
  )
  fireEvent.click(
    within(
      screen.getByRole('list', { name: en.items.picker.label }),
    ).getAllByRole('button')[0],
  )

  // then "Words" leaves and ?item is removed by replacing the entry
  expect(await within(main()).findByText(en.parts.errors.gone)).toBeTruthy()
  expect(sent.parts).toBe(2)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
  // and no row is selected, the editor pane shows the prompt
  expect(
    (await rowsOfPart('Vocabulary')).map((row) =>
      row.getAttribute('aria-current'),
    ),
  ).toEqual([null])
  expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
  cleanup()

  // given the same with the create held, and X given unsaved changes while it runs
  let calls = 0
  const create = held(() => problem(404))
  const again = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'A')]),
      [itemsOf('p2')]: () => {
        calls++
        return calls === 1 ? json([theory('x', 'X')]) : create.route()
      },
      [itemsOf('p3')]: () => problem(500, 'INTERNAL_ERROR'),
    },
    () => 'partGone',
  )
  open(`${lessonPath}?item=x`, linkState)
  await rowsOfPart('Words')
  await within(partItem('Dialogues')).findByRole('alert')
  fireEvent.click(
    within(partItem('Words')).getByRole('button', { name: en.items.add }),
  )
  fireEvent.click(
    within(
      screen.getByRole('list', { name: en.items.picker.label }),
    ).getAllByRole('button')[0],
  )
  fireEvent.change(editorText(), { target: { value: 'X typed' } })

  // when the create answers 404 and the parts list no longer holds "Words"
  create.release()

  // then the editor shows the gone state, and "Close item" drops the selection
  await expectGoneThenClosed(again, 'X typed')
})

test('[web-content-items/R1-S39] A move whose list request finds the part gone drops the selection of an item chosen meanwhile', async () => {
  // given "Dialogues" failed, the items A and X of "Words", A selected and its move held
  let words = 0
  const move = held(() => problem(404))
  const sent = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'One')]),
      [itemsOf('p2')]: () => {
        words++
        return words === 1
          ? json([theory('a', 'A'), theory('x', 'X', 2)])
          : problem(404)
      },
      [`${itemsOf('p2')}/a/position`]: move.route,
      [itemsOf('p3')]: () => problem(500, 'INTERNAL_ERROR'),
    },
    () => 'partGone',
  )
  open(`${lessonPath}?item=a`, linkState)
  await rowsOfPart('Words')
  await within(partItem('Dialogues')).findByRole('alert')
  const editor = screen.getByRole('region', { name: en.items.editor.label })
  fireEvent.click(await within(editor).findByRole('button', { name: /^Down:/ }))
  // and X chosen by a row press while the move runs (R3-S29)
  fireEvent.click((await rowsOfPart('Words'))[1])
  await waitFor(() => expect(seen.location?.search).toBe('?item=x'))

  // when the move answers 404 and the items request of "Words" after it answers 404 too
  move.release()

  // then "Words" leaves and ?item is removed by replacing the entry
  expect(await within(main()).findByText(en.parts.errors.gone)).toBeTruthy()
  expect(sent.parts).toBe(2)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
  // and no row is selected, the editor pane shows the prompt
  expect(
    (await rowsOfPart('Vocabulary')).map((row) =>
      row.getAttribute('aria-current'),
    ),
  ).toEqual([null])
  expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
  cleanup()

  // given the same, and X given unsaved changes after the row press, while the move runs
  let calls = 0
  const moving = held(() => problem(404))
  const again = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'One')]),
      [itemsOf('p2')]: () => {
        calls++
        return calls === 1
          ? json([theory('a', 'A'), theory('x', 'X', 2)])
          : problem(404)
      },
      [`${itemsOf('p2')}/a/position`]: moving.route,
      [itemsOf('p3')]: () => problem(500, 'INTERNAL_ERROR'),
    },
    () => 'partGone',
  )
  open(`${lessonPath}?item=a`, linkState)
  await rowsOfPart('Words')
  await within(partItem('Dialogues')).findByRole('alert')
  fireEvent.click(
    await within(
      screen.getByRole('region', { name: en.items.editor.label }),
    ).findByRole('button', { name: /^Down:/ }),
  )
  fireEvent.click((await rowsOfPart('Words'))[1])
  await waitFor(() => expect(seen.location?.search).toBe('?item=x'))
  await waitFor(() =>
    expect((editorText() as HTMLTextAreaElement).value).toBe('X'),
  )
  fireEvent.change(editorText(), { target: { value: 'X typed' } })

  // when the move answers 404 and the items request of "Words" after it answers 404 too
  moving.release()

  // then the editor shows the gone state, and "Close item" drops the selection
  await expectGoneThenClosed(again, 'X typed')
})

const skipName = en.items.editor.skip
const skipLinks = () => screen.queryAllByRole('link', { name: skipName })

// Vocabulary: three items; Dialogues: one item.
function skipBackend() {
  backend({
    [itemsOf('p1')]: () =>
      json([theory('i1', 'A'), theory('i2', 'B', 2), theory('i3', 'C', 3)]),
    [itemsOf('p2')]: () => json([theory('d1', 'Hi')]),
  })
}

test('[web-content-items/R14-S1] The first link is the first stop of the part list, before the first part head', async () => {
  // given "Vocabulary" with the second item selected and "Dialogues", at 80rem
  skipBackend()

  // when the page is opened with ?item=i2
  open(`${lessonPath}?item=i2`, linkState)
  await rowsOfPart('Vocabulary')
  await screen.findByRole('heading', { level: 2, name: 'Theory' })

  // then the first of the two links is before the part list's first head and the only one
  // before the list
  const links = skipLinks()
  expect(links).toHaveLength(2)
  const firstHead = screen.getAllByRole('heading', { level: 2 })[0]
  const list = screen.getByRole('list', { name: en.parts.listLabel })
  expect(
    links[0].compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(list.contains(links[0])).toBe(false)
  expect(list.previousElementSibling).toBe(links[0])
  expect(firstHead.textContent).toBe('Vocabulary')
  // and it is a native link with a hash target, the editor head's title
  expect(links[0].tagName).toBe('A')
  expect(links[0].getAttribute('href')).toMatch(/^#/)
})

test('[web-content-items/R14-S2] Activating a link focuses the editor head title and changes nothing else', async () => {
  // given an item selected and the text of its editor changed
  skipBackend()
  open(`${lessonPath}?item=i2`, linkState)
  await rowsOfPart('Vocabulary')
  const heading = await screen.findByRole('heading', {
    level: 2,
    name: 'Theory',
  })
  fireEvent.change(editorText(), { target: { value: 'B typed' } })
  const length = window.history.length

  // when the teacher activates each link
  for (const link of skipLinks()) {
    link.focus()
    fireEvent.click(link)

    // then focus is on the heading, the address is unchanged, the text is kept and no dialog
    expect(document.activeElement).toBe(heading)
    expect(seen.location?.search).toBe('?item=i2')
    expect(seen.location?.hash).toBe('')
    expect((editorText() as HTMLTextAreaElement).value).toBe('B typed')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(window.history.length).toBe(length)
  }
})

test('[web-content-items/R14-S3] The second link follows only the selected row, inside its list item', async () => {
  // given the page with no item selected
  skipBackend()
  open(lessonPath, linkState)
  const rows = await rowsOfPart('Vocabulary')
  expect(skipLinks()).toHaveLength(0)

  // when the second row is chosen
  fireEvent.click(rows[1])
  await screen.findByRole('heading', { level: 2, name: 'Theory' })

  // then focus is on the row, the link follows the row's button in its list item, and the other
  // list items hold only their button
  expect(document.activeElement).toBe(rows[1])
  const [, second] = skipLinks()
  expect(second.parentElement).toBe(rows[1].parentElement)
  expect(rows[1].nextElementSibling).toBe(second)
  expect(rows[0].parentElement!.children).toHaveLength(1)
  expect(rows[2].parentElement!.children).toHaveLength(1)
  // and the row stays one button with no link inside
  expect(rows[1].querySelector('a')).toBeNull()
})

test('[web-content-items/R14-S5] Choosing another row moves the second link', async () => {
  // given the second row of "Vocabulary" selected
  skipBackend()
  open(`${lessonPath}?item=i2`, linkState)
  const vocabulary = await rowsOfPart('Vocabulary')
  await screen.findByRole('heading', { level: 2, name: 'Theory' })

  // when the first row of "Dialogues" is chosen
  const dialogues = await rowsOfPart('Dialogues')
  fireEvent.click(dialogues[0])

  // then the second link follows it, and exactly one of each link is on the page
  await waitFor(() => expect(seen.location?.search).toBe('?item=d1'))
  expect(vocabulary[1].parentElement!.children).toHaveLength(1)
  expect(dialogues[0].nextElementSibling).toBe(skipLinks()[1])
  expect(skipLinks()).toHaveLength(2)
})

test('[web-content-items/R14-S6] No link without an editor head to go to', async () => {
  // given no selection, a held item request, an unknown id and a narrow window
  const held1 = held(() => json([theory('i1', 'A'), theory('i2', 'B', 2)]))
  backend({
    [itemsOf('p1')]: held1.route,
    [itemsOf('p2')]: () => json([theory('d1', 'Hi')]),
  })

  // when the page shows the loading editor view of ?item=i2
  open(`${lessonPath}?item=i2`, linkState)
  await screen.findByRole('list', { name: en.parts.listLabel })
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

  // then there is no link while it loads
  expect(skipLinks()).toHaveLength(0)

  // and after the answer both appear, and narrowing below 64rem removes both, widening restores
  held1.release()
  await screen.findByRole('heading', { level: 2, name: 'Theory' })
  expect(skipLinks()).toHaveLength(2)
  setViewport(1023)
  await waitFor(() => expect(skipLinks()).toHaveLength(0))
  setViewport(1100)
  await waitFor(() => expect(skipLinks()).toHaveLength(2))
})

test.each(['', '?item=nope'])(
  '[web-content-items/R14-S6] No link with the prompt shown (%j)',
  async (query) => {
    // given no selection, or an id no part holds
    skipBackend()

    // when the page is shown and every part has answered
    open(`${lessonPath}${query}`, linkState)
    await rowsOfPart('Vocabulary')
    await rowsOfPart('Dialogues')

    // then the page holds no link
    await waitFor(() => expect(seen.location?.search).toBe(''))
    expect(skipLinks()).toHaveLength(0)
  },
)

test('[web-content-items/R14-S8] Both links read in Russian', async () => {
  // given the UI language ru and an item selected
  await i18next.changeLanguage('ru')
  skipBackend()

  // when the page is shown
  open(`${lessonPath}?item=i2`, linkState)
  await screen.findByRole('list', { name: ru.parts.listLabel })
  await screen.findByRole('region', { name: ru.items.editor.label })

  // then both links read the Russian text
  await waitFor(() =>
    expect(
      screen.getAllByRole('link', { name: ru.items.editor.skip }),
    ).toHaveLength(2),
  )
  expect(ru.items.editor.skip).toBe('Перейти к редактору элемента')
})

// The test registry of web-content-items R15 (design.md decision 8): "Stub ready" starts with
// a payload, "Stub draft" (short name "Stub") with none and gives a draft payload for its
// Editor of one text input "Value". No entry of the application's registry is a draft type.
type DraftPayload = { value: string }
const draftLangs: string[] = []
// The `errors` the Editor was given, one entry per render.
const draftErrors: PayloadErrors[] = []
// The draft rows and the saved rows in the DOM after each commit that re-rendered the Editor.
const commitRows: { draft: number; saved: number }[] = []
function DraftEditor({ payload, onChange, errors }: EditorProps<DraftPayload>) {
  useLayoutEffect(() => {
    commitRows.push({
      draft: document.querySelectorAll('[data-draft-row]').length,
      saved: document.querySelectorAll('[data-item-id]').length,
    })
  })
  useLayoutEffect(() => {
    draftErrors.push(errors)
  })
  const own = errors['payload.value']
  return (
    <div>
      <label>
        Value
        <input
          value={payload.value}
          aria-invalid={own ? true : undefined}
          onChange={(event) => onChange({ value: event.target.value })}
        />
      </label>
      {own ? <p>{`Value error ${own.join(',')}`}</p> : null}
    </div>
  )
}
function stubEntry(
  code: string,
  key: string,
  starting: DraftPayload | null,
): AnyItemTypeEntry {
  return {
    code,
    names: {
      short: `test.${key}.short`,
      full: `test.${key}.full`,
      description: `test.${key}.description`,
    },
    icon: 'tTheory',
    initialPayload: () => starting,
    ...(starting === null
      ? {
          draftPayload: (lang: string) => {
            draftLangs.push(lang)
            return { value: '' }
          },
        }
      : {}),
    outlineText: (payload: DraftPayload) => payload.value,
    Editor: DraftEditor,
    project: (payload: DraftPayload) => payload,
    View: ({ content }: { content: DraftPayload }) => (
      <p>{`Shown ${content.value}`}</p>
    ),
  } as AnyItemTypeEntry
}
const draftRegistry: readonly AnyItemTypeEntry[] = [
  stubEntry('stub-ready', 'stubReady', { value: 'x' }),
  stubEntry('stub-draft', 'stubDraft', null),
  theoryEntry,
]

// The requests sent with a method other than GET, and every request sent.
const writes = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][])
    .filter(([, init]) => init?.method !== undefined && init.method !== 'GET')
    .map(([url, init]) => `${init!.method} ${String(url).replace('/api/', '')}`)
const requests = () => fetchMock.mock.calls.length

// Answers every POST with `answer`, the rest as `backend` does.
function answerPosts(answer: () => Response) {
  const base = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation((url: string, init?: RequestInit) =>
    init?.method === 'POST' ? Promise.resolve(answer()) : base(url, init),
  )
}

function openDraftPage(path = lessonPath) {
  draftLangs.length = 0
  return open(path, linkState, draftRegistry)
}

const addItem = (part: string) =>
  within(partItem(part)).getByRole('button', { name: en.items.add })
const pickerEntry = (name: RegExp) =>
  within(screen.getByRole('list', { name: en.items.picker.label })).getByRole(
    'button',
    { name },
  )
const draftRows = () => document.querySelectorAll('[data-draft-row]')
const editorPane = () =>
  screen.getByRole('region', {
    name: new RegExp(`^(${en.items.editor.label}|${ru.items.editor.label})$`),
  })
const titleField = () =>
  within(editorPane()).getByRole('textbox', {
    name: new RegExp(
      `^(${en.items.editor.titleLabel.replace(/[()]/g, '\\$&')}|${ru.items.editor.titleLabel.replace(/[()]/g, '\\$&')})$`,
    ),
  }) as HTMLInputElement
const valueField = () =>
  within(editorPane()).getByRole('textbox', {
    name: 'Value',
  }) as HTMLInputElement

// Opens the picker of `part` and picks "Stub draft", once the rows of the part are shown.
async function pickDraft(part: string) {
  await rowsOfPart(part)
  fireEvent.click(addItem(part))
  fireEvent.click(pickerEntry(/Stub draft/))
  await waitFor(() => expect(draftRows()).toHaveLength(1))
}

function draftBackend(extra: Record<string, Route> = {}) {
  backend({
    [itemsOf('p1')]: () => json([theory('i1', 'A'), theory('i2', 'B', 2)]),
    [itemsOf('p2')]: () => json([theory('d1', 'Hi')]),
    ...extra,
  })
}

test('[web-content-items/R15-S1] A pick opens the draft, sends no request and focuses the Title field', async () => {
  // given the part "Vocabulary" with two theory items, the picker open at 80rem and wider
  draftBackend()
  openDraftPage()
  await rowsOfPart('Vocabulary')
  fireEvent.click(addItem('Vocabulary'))
  const sent = requests()

  // when the teacher activates the entry "Stub draft"
  const entry = pickerEntry(/Stub draft/)
  fireEvent.click(entry)
  expect(entry.getAttribute('aria-busy')).toBeNull()

  // then no request is sent, the panel closes and a third row is last in "Vocabulary",
  // selected, with ?item=new set by replacing the entry
  await waitFor(() => expect(draftRows()).toHaveLength(1))
  expect(requests()).toBe(sent)
  expect(screen.queryByRole('list', { name: en.items.picker.label })).toBeNull()
  const rows = await rowsOfPart('Vocabulary')
  expect(rows).toHaveLength(3)
  expect(rows[2].getAttribute('aria-current')).toBe('true')
  expect(seen.location?.search).toBe('?item=new')
  expect(seen.navigation).toBe('REPLACE')

  // and the Editor got draftPayload("en"), the Title field has the focus
  expect(valueField().value).toBe('')
  expect(draftLangs.length).toBeGreaterThan(0)
  expect(new Set(draftLangs)).toEqual(new Set(['en']))
  await waitFor(() => expect(document.activeElement).toBe(titleField()))

  // and the count still reads "2 items" and no status is announced
  expect(partItem('Vocabulary').textContent).toContain('2 items')
  for (const status of screen.queryAllByRole('status')) {
    expect(status.textContent).toBe('')
  }
})

test('[web-content-items/R15-S2] The pane of a draft shows its head, its fields and its footer', async () => {
  // given the draft open and untouched at 80rem and wider
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  const pane = editorPane()

  // then the head shows the type's full name as the h2, the position line, no word buttons
  const heading = within(pane).getByRole('heading', { level: 2 })
  expect(heading.textContent).toBe('Stub draft')
  expect(heading.getAttribute('tabindex')).toBe('-1')
  expect(within(pane).getByText('New item in “Vocabulary”')).toBeTruthy()
  for (const word of ['Up', 'Down', 'Delete']) {
    expect(
      within(pane).queryByRole('button', { name: new RegExp(`^${word}`) }),
    ).toBeNull()
  }

  // and the Title field, the Editor, "Save", "Discard" (enabled) and the note, in this order
  const save = within(pane).getByRole('button', { name: en.items.editor.save })
  const discard = within(pane).getByRole('button', {
    name: en.items.editor.discard,
  })
  expect((save as HTMLButtonElement).disabled).toBe(false)
  expect((discard as HTMLButtonElement).disabled).toBe(false)
  const stops = Array.from(
    pane.querySelectorAll<HTMLElement>('input, button, a[href]'),
  )
  expect(stops).toEqual([titleField(), valueField(), save, discard])
  const note = save.closest('footer')!.lastElementChild as HTMLElement
  expect(note.textContent).toBe('Not saved yet')
  expect(note.querySelector('svg')).toBeNull()

  // and whatever is typed, the note and the heading stay as they are
  fireEvent.change(titleField(), { target: { value: 'My title' } })
  fireEvent.change(valueField(), { target: { value: 'typed' } })
  expect(note.textContent).toBe('Not saved yet')
  expect(heading.textContent).toBe('Stub draft')
  expect(within(pane).queryByText(en.items.editor.note.unsaved)).toBeNull()
  expect((discard as HTMLButtonElement).disabled).toBe(false)

  // and the preview area is the heading and the muted line, with no box
  const previewHeading = within(pane).getByRole('heading', {
    level: 3,
    name: en.items.editor.preview.heading,
  })
  expect(
    within(pane).getByText('Appears here after you save the item.'),
  ).toBeTruthy()
  expect(previewHeading.parentElement!.parentElement!.children).toHaveLength(2)
  expect(within(pane).queryByText(/^Shown /)).toBeNull()
})

test('[web-content-items/R15-S3] On phones a draft opens the editor view with an entry that carries the marker', async () => {
  // given the picker open at 360 CSS px
  setViewport(360)
  draftBackend()
  openDraftPage()
  await rowsOfPart('Vocabulary')
  fireEvent.click(addItem('Vocabulary'))
  const sent = requests()

  // when the teacher activates "Stub draft"
  fireEvent.click(pickerEntry(/Stub draft/))

  // then no request is sent and ?item=new is added by pushing an entry with the marker
  await screen.findByRole('button', { name: 'Back: Greetings' })
  expect(requests()).toBe(sent)
  expect(seen.location?.search).toBe('?item=new')
  expect(seen.navigation).toBe('PUSH')
  expect(seen.location?.state).toMatchObject({ itemEntry: true })

  // and the editor view replaces the outline, with the Title field focused, no draft row, and
  // the type's name on the muted line above the "How students see it" heading
  expect(screen.queryByRole('list', { name: en.parts.listLabel })).toBeNull()
  expect(draftRows()).toHaveLength(0)
  await waitFor(() => expect(document.activeElement).toBe(titleField()))
  const previewHeading = within(editorPane()).getByRole('heading', {
    level: 3,
    name: en.items.editor.preview.heading,
  })
  expect(previewHeading.previousElementSibling!.textContent).toBe('Stub draft')
  expect(
    within(editorPane()).getByRole('heading', { level: 2 }).textContent,
  ).toBe('Stub draft')
})

test('[web-content-items/R15-S4] A pick in a part of 50 items shows the limit banner and opens no draft', async () => {
  // given "Vocabulary" with 50 loaded items and an item of "Dialogues" open and untouched
  draftBackend({
    [itemsOf('p1')]: () =>
      json(
        Array.from({ length: 50 }, (_, i) => theory(`x${i}`, `T${i}`, i + 1)),
      ),
  })
  openDraftPage(`${lessonPath}?item=d1`)
  await rowsOfPart('Vocabulary')
  await waitFor(() => expect(editorText()).toBeTruthy())
  fireEvent.click(addItem('Vocabulary'))
  const sent = requests()

  // when the teacher activates "Stub draft"
  const entry = pickerEntry(/Stub draft/)
  fireEvent.click(entry)

  // then no request is sent, the panel stays open with the danger alert and the entries are
  // enabled, and focus is on the pressed entry
  const panel = await screen.findByRole('list', {
    name: en.items.picker.label,
  })
  await waitFor(() =>
    expect(within(panel.parentElement!).getByRole('alert').textContent).toBe(
      en.errors.ITEM_LIMIT_REACHED,
    ),
  )
  expect(requests()).toBe(sent)
  for (const button of within(panel).getAllByRole('button')) {
    expect((button as HTMLButtonElement).disabled).toBe(false)
  }
  await waitFor(() => expect(document.activeElement).toBe(entry))

  // and no draft row is added, ?item and the open item are unchanged
  expect(draftRows()).toHaveLength(0)
  expect(seen.location?.search).toBe('?item=d1')
  expect((editorText() as HTMLTextAreaElement).value).toBe('Hi')

  // and in a second run a pick of "Stub ready" in the same part still sends its POST
  answerPosts(() => problem(409, 'ITEM_LIMIT_REACHED'))
  fireEvent.click(pickerEntry(/Stub ready/))
  await waitFor(() => expect(writes()).toEqual([`POST ${itemsOf('p1')}`]))
})

test('[web-content-items/R15-S5] A second draft replaces the first and at most one draft exists', async () => {
  // given a draft open and untouched in "Vocabulary", and the part "Dialogues"
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')

  // when the teacher presses "Add item" of "Dialogues" and picks "Stub draft"
  fireEvent.click(addItem('Dialogues'))
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(pickerEntry(/Stub draft/))

  // then the untouched draft is dropped silently and a new one is last in "Dialogues"
  await waitFor(() =>
    expect(
      within(partItem('Dialogues')).getAllByRole('button', {
        name: /Stub, Not saved yet/,
      }),
    ).toHaveLength(1),
  )
  expect(draftRows()).toHaveLength(1)
  expect(await rowsOfPart('Vocabulary')).toHaveLength(2)
  expect(seen.location?.search).toBe('?item=new')
  expect(titleField().value).toBe('')
  await waitFor(() => expect(document.activeElement).toBe(titleField()))

  // and in a further run the pick of "Stub ready" drops the untouched draft silently and
  // creates that item
  cleanup()
  fetchMock.mockReset()
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  answerPosts(() => json(theory('n1', 'x', 3), 201))
  fireEvent.click(addItem('Dialogues'))
  fireEvent.click(pickerEntry(/Stub ready/))
  await waitFor(() => expect(writes()).toEqual([`POST ${itemsOf('p2')}`]))
  await waitFor(() => expect(draftRows()).toHaveLength(0))
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))

  // and in a second run, with the Title field typed in, "Add item" asks first and the picker
  // does not open before the answer
  cleanup()
  fetchMock.mockReset()
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fireEvent.change(titleField(), { target: { value: 'Intro' } })
  fireEvent.click(addItem('Dialogues'))
  const dialog = await screen.findByRole('dialog')
  expect(
    within(dialog).getByRole('heading', { name: en.items.discard.title }),
  ).toBeTruthy()
  expect(screen.queryByRole('list', { name: en.items.picker.label })).toBeNull()
})

test("[web-content-items/R15-S6] An open draft keeps its part's head actions shown", async () => {
  // given three parts with items, the heads hidden, no item selected, at 80rem and wider
  threeParts()
  openDraftPage()
  await rowsOfPart('Quiz')
  expect(shownHeads()).toEqual([])

  // when the teacher opens a draft in the second part
  await pickDraft('Dialogues')

  // then the head of the second part shows both lines and the other heads stay hidden
  expect(shownHeads()).toEqual(['Dialogues'])
  for (const word of ['Delete', 'Rename', 'Up', 'Down']) {
    expect(headButton('Dialogues', word), word).not.toBeNull()
  }
  // and the draft's part is the part that holds the draft row
  expect(partItem('Dialogues').querySelector('[data-draft-row]')).not.toBeNull()
  // and the lesson tree marks no part
  expect(tree().querySelectorAll('[aria-current="true"]')).toHaveLength(0)
})

test('[web-content-items/R1-S40] An open draft is one more row, last in its part, and is not counted', async () => {
  // given "Vocabulary" with two theory items and a draft open in it, at 80rem and wider
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')

  // then the list holds three rows, the draft's last, and no other draft row exists
  const rows = await rowsOfPart('Vocabulary')
  expect(rows).toHaveLength(3)
  expect(rows[0].textContent).toContain('A')
  expect(rows[1].textContent).toContain('B')
  expect(draftRows()).toHaveLength(1)
  expect(rows[2].hasAttribute('data-draft-row')).toBe(true)

  // and it is a button with none inside, showing the icon, the short name "Stub" and the
  // muted text, with the name "Stub, Not saved yet"
  const draft = screen.getByRole('button', { name: 'Stub, Not saved yet' })
  expect(draft).toBe(rows[2])
  expect(draft.querySelector('button')).toBeNull()
  expect(draft.querySelector('svg')).not.toBeNull()
  expect(draft.textContent).toBe('StubNot saved yet')

  // and it alone has aria-current="true", and the part's count reads "2 items"
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    null,
    'true',
  ])
  expect(partItem('Vocabulary').textContent).toContain('2 items')
})

test('[web-content-items/R1-S41] ?item=new with no draft is an unknown id', async () => {
  // given the address opened directly at 80rem and wider
  draftBackend()
  openDraftPage(`${lessonPath}?item=new`)

  // then the id is dropped by replacing the entry, no row is selected and the pane shows the
  // prompt, with no question
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
  const rows = await rowsOfPart('Vocabulary')
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    null,
  ])
  expect(within(editorPane()).getByText(en.items.editor.empty)).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()

  // and in a second run, after a reload with a draft open, the draft is gone and so is the id
  cleanup()
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fireEvent.change(valueField(), { target: { value: 'typed' } })
  cleanup()
  draftBackend()
  openDraftPage(`${lessonPath}?item=new`)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(draftRows()).toHaveLength(0)
  expect(screen.queryByRole('dialog')).toBeNull()

  // and in a third run, reached by Forward while no draft exists, the id is dropped again
  cleanup()
  draftBackend()
  openDraftPage(`${lessonPath}?item=i1`)
  await waitFor(() => expect(editorText()).toBeTruthy())
  act(() => void seen.navigate!(`${lessonPath}?item=new`))
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
  expect(screen.queryByRole('dialog')).toBeNull()

  // and in a fourth run at 360 CSS px the outline is shown
  cleanup()
  setViewport(360)
  draftBackend()
  openDraftPage(`${lessonPath}?item=new`)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(
    await screen.findByRole('list', { name: en.parts.listLabel }),
  ).toBeTruthy()
  expect(
    screen.queryByRole('region', { name: en.items.editor.label }),
  ).toBeNull()
})

test('[web-content-items/R14-S9] The links serve a draft', async () => {
  // given "Vocabulary" (three items) and "Dialogues" (one item) and a draft open in
  // "Vocabulary", at 80rem and wider
  skipBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fireEvent.change(valueField(), { target: { value: 'typed' } })

  // then the first link is the first stop of the part list and a second follows the draft's
  // row, in that row's list item after its button
  const links = skipLinks()
  expect(links).toHaveLength(2)
  const list = screen.getByRole('list', { name: en.parts.listLabel })
  expect(list.previousElementSibling).toBe(links[0])
  const draft = screen.getByRole('button', { name: 'Stub, Not saved yet' })
  expect(draft.nextElementSibling).toBe(links[1])
  expect(draft.parentElement).toBe(links[1].parentElement)
  const sent = requests()

  // and Enter on either link focuses the head's heading with the draft, the typed values and
  // the address unchanged, and no dialog and no request
  const heading = within(editorPane()).getByRole('heading', {
    level: 2,
    name: 'Stub draft',
  })
  for (const link of links) {
    link.focus()
    fireEvent.click(link)
    expect(document.activeElement).toBe(heading)
    expect(seen.location?.search).toBe('?item=new')
    expect(valueField().value).toBe('typed')
    expect(draftRows()).toHaveLength(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(requests()).toBe(sent)
  }
})

// The first Save of a draft (web-content-items R16).
const createdDraft = (title: string | null = 'Intro', value = 'x') => ({
  id: 'n1',
  type: 'stub-draft',
  title,
  payload: { value },
  position: 3,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})
const bodies = (method: string) =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][])
    .filter(([, init]) => init?.method === method)
    .map(([, init]) => JSON.parse(String(init!.body)))
// Answers every request of `method` with `answer`, the rest as `backend` does.
function routeMethod(
  method: string,
  answer: () => Response | Promise<Response>,
) {
  const base = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation((url: string, init?: RequestInit) =>
    init?.method === method ? Promise.resolve(answer()) : base(url, init),
  )
}
const saveBtn = () =>
  within(editorPane()).getByRole('button', {
    name: new RegExp(
      `^(${en.items.editor.save}|${en.items.editor.saving}|${ru.items.editor.save}|${ru.items.editor.saving})$`,
    ),
  }) as HTMLButtonElement
const discardBtn = () =>
  within(editorPane()).getByRole('button', {
    name: new RegExp(
      `^(${en.items.editor.discard}|${ru.items.editor.discard})$`,
    ),
  }) as HTMLButtonElement
const footerNote = () =>
  saveBtn().closest('footer')!.lastElementChild as HTMLElement
const fillDraft = (title = 'Intro', value = 'x') => {
  if (title !== '') fireEvent.change(titleField(), { target: { value: title } })
  fireEvent.change(valueField(), { target: { value } })
}
const editorHeading = () =>
  within(editorPane()).getByRole('heading', { level: 2 }) as HTMLElement
const isAnnounced = (text: string) =>
  screen.getAllByRole('status').some((status) => status.textContent === text)

test('[web-content-items/R16-S1] Save sends one POST with its busy state; a Theory create keeps its body', async () => {
  // given the draft open in "Vocabulary" with the title "Intro" and the value "x", the POST held
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const gate = held(() => json(createdDraft(), 201))
  routeMethod('POST', gate.route)

  // when the teacher presses "Save", and presses it again while the request is held
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  fireEvent.submit(saveBtn().closest('form')!)
  fireEvent.click(saveBtn())

  // then exactly one POST is sent, with the title
  expect(writes()).toEqual([`POST ${itemsOf('p1')}`])
  expect(bodies('POST')[0]).toEqual({
    type: 'stub-draft',
    payload: { value: 'x' },
    title: 'Intro',
  })
  // and while it is held "Save" reads "Saving…", busy and natively disabled, "Discard" is
  // disabled, the note keeps "Not saved yet", the fields stay editable and the draft stays
  expect(saveBtn().textContent).toContain(en.items.editor.saving)
  expect(saveBtn().getAttribute('aria-busy')).toBe('true')
  expect(saveBtn().disabled).toBe(true)
  expect(discardBtn().disabled).toBe(true)
  expect(footerNote().textContent).toBe(en.items.draft.notSaved)
  expect(titleField().disabled).toBe(false)
  expect(valueField().disabled).toBe(false)
  expect(draftRows()).toHaveLength(1)
  expect(seen.location?.search).toBe('?item=new')
  await gate.release()
  await waitFor(() => expect(draftRows()).toHaveLength(0))

  // and in a second run, with the Title field empty, the body has no title key
  cleanup()
  fetchMock.mockReset()
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft('', 'x')
  routeMethod('POST', () => json(createdDraft(null), 201))
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  expect(bodies('POST')[0]).toEqual({
    type: 'stub-draft',
    payload: { value: 'x' },
  })
  expect('title' in bodies('POST')[0]).toBe(false)
  await waitFor(() => expect(draftRows()).toHaveLength(0))

  // and an untouched draft is saved the same way, with its draftPayload as it is
  cleanup()
  fetchMock.mockReset()
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  routeMethod('POST', () => json(createdDraft(null, ''), 201))
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  expect(bodies('POST')[0]).toEqual({
    type: 'stub-draft',
    payload: { value: '' },
  })
})

test('[web-content-items/R16-S2] A 201 appends the item, selects it and focuses the heading', async () => {
  // given the draft of R16-S1 in "Vocabulary" with two items, the Save answered 201
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  saveBtn().focus()
  routeMethod('POST', () => json(createdDraft(), 201))
  seen.log.length = 0

  // when the answer arrives
  fireEvent.click(saveBtn())

  // then the draft row has become the saved row, the third and selected, the count reads 3
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
  await waitFor(() => expect(draftRows()).toHaveLength(0))
  const rows = await rowsOfPart('Vocabulary')
  expect(rows).toHaveLength(3)
  expect(rows[2].getAttribute('aria-current')).toBe('true')
  expect(rows[2].textContent).toContain('Stub')
  expect(rows[2].textContent).toContain('x')
  expect(rows[2].textContent).not.toContain(en.items.draft.notSaved)
  expect(partItem('Vocabulary').textContent).toMatch(/3\s+items/)
  // and ?item is replaced by the new id, the pane shows the saved item's head and footer
  expect(seen.location?.search).toBe('?item=n1')
  expect(seen.log).toEqual(['REPLACE ?item=n1'])
  const pane = editorPane()
  expect(within(pane).getByText('Item 3 of 3 in “Vocabulary”')).toBeTruthy()
  for (const word of ['Up', 'Down', 'Delete']) {
    expect(
      within(pane).getByRole('button', { name: new RegExp(`^${word}`) }),
    ).toBeTruthy()
  }
  expect(editorHeading().textContent).toBe('Intro')
  expect(footerNote().textContent).toBe(en.items.editor.note.saved)
  expect(footerNote().querySelector('svg')).not.toBeNull()
  expect(discardBtn().disabled).toBe(true)
  expect(
    within(pane).getByRole('heading', {
      name: en.items.editor.preview.heading,
    }),
  ).toBeTruthy()
  expect(within(pane).queryByText(en.items.draft.preview)).toBeNull()
  // and focus is on the editor heading, and "Item added." is announced
  await waitFor(() => expect(document.activeElement).toBe(editorHeading()))
  expect(isAnnounced(en.items.created)).toBe(true)

  // and the next Save is a PATCH with version 1
  routeMethod('PATCH', () =>
    json({ ...createdDraft('Intro', 'y'), version: 2 }),
  )
  fireEvent.change(valueField(), { target: { value: 'y' } })
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('PATCH')).toHaveLength(1))
  expect(bodies('PATCH')[0]).toMatchObject({ version: 1 })
})

test('[web-content-items/R16-S3] On phones the 201 keeps the history entry of the draft (the replace and the marker)', async () => {
  // given the draft opened at 360 CSS px by a pick that pushed an entry with the marker
  setViewport(360)
  draftBackend()
  openDraftPage()
  await rowsOfPart('Vocabulary')
  fireEvent.click(addItem('Vocabulary'))
  fireEvent.click(pickerEntry(/Stub draft/))
  await screen.findByRole('button', { name: 'Back: Greetings' })
  expect(seen.navigation).toBe('PUSH')
  fillDraft()
  routeMethod('POST', () => json(createdDraft(), 201))
  seen.log.length = 0

  // when the answer arrives (focus on "Save")
  saveBtn().focus()
  fireEvent.click(saveBtn())

  // then ?item=new was replaced by the new id with the marker kept, the editor view shows
  // the saved item and focus is on its heading
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
  expect(seen.log).toEqual(['REPLACE ?item=n1'])
  expect(seen.location?.state).toMatchObject({ itemEntry: true })
  await waitFor(() => expect(editorHeading().textContent).toBe('Intro'))
  await waitFor(() => expect(document.activeElement).toBe(editorHeading()))

  // and the back button goes back one entry to the outline, with the new row focused
  fireEvent.click(screen.getByRole('button', { name: 'Back: Greetings' }))
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('POP')
  const rows = await rowsOfPart('Vocabulary')
  expect(rows).toHaveLength(3)
  await waitFor(() => expect(document.activeElement).toBe(rows[2]))
})

test('[web-content-items/R16-S4] The 201 selects the new item once and drops no id', async () => {
  // given the Save held at 80rem and wider
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const gate = held(() => json(createdDraft(), 201))
  routeMethod('POST', gate.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  seen.log.length = 0

  // when the 201 arrives
  await gate.release()

  // then the page makes exactly one replace, from ?item=new to the new id, and the new item
  // is selected and shown, not the prompt
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
  await act(() => Promise.resolve())
  expect(seen.log).toEqual(['REPLACE ?item=n1'])
  expect(editorHeading().textContent).toBe('Intro')
  expect(screen.queryByText(en.items.editor.empty)).toBeNull()

  // and in a second run the press of another row before the answer asked first, and with
  // "Keep editing" the 201 acts as above
  cleanup()
  fetchMock.mockReset()
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const again = held(() => json(createdDraft(), 201))
  routeMethod('POST', again.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  const other = (await rowsOfPart('Dialogues'))[0]
  fireEvent.click(other)
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(
    within(dialog).getByRole('button', { name: en.items.discard.cancel }),
  )
  seen.log.length = 0
  await again.release()
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
  await act(() => Promise.resolve())
  expect(seen.log).toEqual(['REPLACE ?item=n1'])
  expect(editorHeading().textContent).toBe('Intro')
})

// A 400 VALIDATION_FAILED answer with the field errors given.
const invalidAnswer = (errors: { field: string; code: string }[]) => () =>
  new Response(
    JSON.stringify({ status: 400, code: 'VALIDATION_FAILED', errors }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )

test('[web-content-items/R16-S5] A 400 is placed at the fields as for a PATCH', async () => {
  for (const lang of ['en', 'ru'] as const) {
    // given the draft with the Title field typed, the POST answered 400 at the payload and
    // the title
    draftBackend()
    openDraftPage()
    await pickDraft('Vocabulary')
    fireEvent.change(titleField(), { target: { value: 'Intro' } })
    await act(() => i18next.changeLanguage(lang))
    draftErrors.length = 0
    routeMethod(
      'POST',
      invalidAnswer([
        { field: 'payload.value', code: 'REQUIRED' },
        { field: 'title', code: 'TOO_LONG' },
      ]),
    )

    // when the teacher presses "Save"
    fireEvent.click(saveBtn())

    // then the Title field shows its message, the Editor receives its key and marks its
    // control, and focus is on the first marked control, the Title field
    await waitFor(() =>
      expect(titleField().getAttribute('aria-invalid')).toBe('true'),
    )
    const messages = i18next.getResourceBundle(lang, 'translation') as typeof en
    expect(editorPane().textContent).toContain(
      messages.items.editor.titleErrors.TOO_LONG,
    )
    expect(draftErrors.at(-1)).toEqual({ 'payload.value': ['REQUIRED'] })
    expect(valueField().getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(titleField()))
    // and no footer banner, the typed values and the draft stay, "Save" is enabled
    expect(within(editorPane()).queryByRole('alert')).toBeNull()
    expect(titleField().value).toBe('Intro')
    expect(draftRows()).toHaveLength(1)
    expect(footerNote().textContent).toBe(messages.items.draft.notSaved)
    expect(saveBtn().disabled).toBe(false)
    expect(saveBtn().textContent).toBe(messages.items.editor.save)
    expect(seen.location?.search).toBe('?item=new')

    // and the next Save starts with errors {} again
    const before = draftErrors.length
    saveBtn().focus()
    fireEvent.click(saveBtn())
    await waitFor(() => expect(bodies('POST')).toHaveLength(2))
    await waitFor(() =>
      expect(
        draftErrors.slice(before).some((e) => Object.keys(e).length === 0),
      ).toBe(true),
    )
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-items/R16-S6] A 409 limit answer shows the limit message in the footer', async () => {
  for (const lang of ['en', 'ru'] as const) {
    // given the part shown with 2 items while the POST answers 409 ITEM_LIMIT_REACHED
    draftBackend()
    openDraftPage()
    await pickDraft('Vocabulary')
    fillDraft()
    await act(() => i18next.changeLanguage(lang))
    routeMethod('POST', () => problem(409, 'ITEM_LIMIT_REACHED'))

    // when the teacher presses "Save"
    saveBtn().focus()
    fireEvent.click(saveBtn())

    // then a danger alert with the limit text is in the footer, the typed values stay, the
    // note and the row read "Not saved yet", "Save" is enabled with focus, and no row is added
    const messages = i18next.getResourceBundle(lang, 'translation') as typeof en
    const banner = await within(editorPane()).findByRole('alert')
    expect(banner.textContent).toBe(messages.errors.ITEM_LIMIT_REACHED)
    expect(banner.textContent).not.toBe(messages.errors.generic)
    expect(saveBtn().closest('footer')!.contains(banner)).toBe(true)
    expect(titleField().value).toBe('Intro')
    expect(valueField().value).toBe('x')
    expect(footerNote().textContent).toBe(messages.items.draft.notSaved)
    expect(draftRows()).toHaveLength(1)
    expect(document.querySelectorAll('[data-item-id]')).toHaveLength(3)
    await waitFor(() => expect(saveBtn().disabled).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(saveBtn()))
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-items/R16-S7] A server error or a network failure keeps the draft', async () => {
  for (const failure of ['500', 'network'] as const) {
    // given the draft with a filled payload and the POST answered 500, then a network error
    draftBackend()
    openDraftPage()
    await pickDraft('Vocabulary')
    fillDraft()
    if (failure === '500') routeMethod('POST', () => problem(500, 'INTERNAL'))
    else {
      const base = fetchMock.getMockImplementation()!
      fetchMock.mockImplementation((url: string, init?: RequestInit) =>
        init?.method === 'POST'
          ? Promise.reject(new TypeError('Failed to fetch'))
          : base(url, init),
      )
    }

    // when the teacher presses "Save"
    saveBtn().focus()
    fireEvent.click(saveBtn())

    // then a danger alert reads the generic message above the note and the buttons, the
    // values stay, no row is added and "Save" is enabled with its idle label and focus
    const banner = await within(editorPane()).findByRole('alert')
    expect(banner.textContent).toBe(en.errors.generic)
    expect(saveBtn().closest('footer')!.contains(banner)).toBe(true)
    expect(titleField().value).toBe('Intro')
    expect(valueField().value).toBe('x')
    expect(draftRows()).toHaveLength(1)
    expect(await rowsOfPart('Vocabulary')).toHaveLength(3)
    await waitFor(() => expect(saveBtn().disabled).toBe(false))
    expect(saveBtn().textContent).toBe(en.items.editor.save)
    await waitFor(() => expect(document.activeElement).toBe(saveBtn()))

    // and the next Save removes the banner as the request starts and sends it again
    const gate = held(() => problem(500, 'INTERNAL'))
    routeMethod('POST', gate.route)
    fireEvent.click(saveBtn())
    await waitFor(() =>
      expect(within(editorPane()).queryByRole('alert')).toBeNull(),
    )
    await waitFor(() => expect(bodies('POST').length).toBeGreaterThan(1))
    await gate.release()
    cleanup()
    fetchMock.mockReset()
  }
})

// "Words" with a draft open, its title and payload typed.
async function wordsDraft(
  sent: () => 'kept' | 'partGone' | 'lessonGone',
  routes: Record<string, Route> = {},
) {
  const counted = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'A')]),
      [itemsOf('p2')]: () => json([theory('w1', 'One')]),
      [itemsOf('p3')]: () => json([theory('i3', 'C')]),
      ...routes,
    },
    sent,
  )
  openDraftPage()
  await pickDraft('Words')
  fillDraft()
  return counted
}

test('[web-content-items/R16-S8] A 404 takes the draft to the gone state', async () => {
  // given a draft open in "Words" with its title and payload typed, "Words" deleted elsewhere
  const sent = await wordsDraft(() => 'partGone')
  routeMethod('POST', () => problem(404))

  // when the teacher presses "Save"
  fireEvent.click(saveBtn())

  // then the parts list is requested again, "Words" leaves with its draft row and the alert,
  // and the pane shows the gone state with the typed values, ?item=new and "Close item" focused
  expect(await within(main()).findByText(en.parts.errors.gone)).toBeTruthy()
  expect(sent.parts).toBe(2)
  expect(h2('Words')).toBeNull()
  expect(draftRows()).toHaveLength(0)
  const close = await within(editorPane()).findByRole('button', {
    name: en.items.editor.gone.close,
  })
  await waitFor(() => expect(document.activeElement).toBe(close))
  expect(within(editorPane()).getByRole('alert').textContent).toBe(
    en.items.editor.gone.message,
  )
  expect(titleField().value).toBe('Intro')
  expect(valueField().value).toBe('x')
  expect(seen.location?.search).toBe('?item=new')
  expect(
    within(editorPane()).queryByRole('button', { name: en.items.editor.save }),
  ).toBeNull()

  // and "Close item" drops the draft and ?item, shows no second alert, sends no request, and
  // moves focus to the head of the part after "Words"
  const requestsBefore = requests()
  fireEvent.click(close)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(h2('Dialogues')))
  expect(within(main()).getAllByText(en.parts.errors.gone)).toHaveLength(1)
  expect(requests()).toBe(requestsBefore)

  // and in a second run the whole lesson is gone: the lesson not-found state, focus on h1
  cleanup()
  fetchMock.mockReset()
  const lesson = await wordsDraft(() => 'lessonGone')
  routeMethod('POST', () => problem(404))
  fireEvent.click(saveBtn())
  expect(await within(main()).findByText(en.parts.lessonNotFound)).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(h1()))
  expect(lesson.parts).toBe(2)
})

test('[web-content-items/R16-S9] The session ends during the first Save', async () => {
  // given an edited draft and the POST answered 401
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  routeMethod('POST', () => problem(401, 'UNAUTHENTICATED'))

  // when the teacher presses "Save"
  fireEvent.click(saveBtn())

  // then the session-ended flow runs and the login page is shown
  expect(
    await screen.findByRole('heading', { name: en.login.title }),
  ).toBeTruthy()
})

test('[web-content-items/R16-S10] The first Save and the other requests exclude each other', async () => {
  // given the draft open and the POST held
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const gate = held(() => json(createdDraft(), 201))
  routeMethod('POST', gate.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  const sent = requests()

  // when the teacher presses "Add item" of any part and "Up" or "Delete" of a part head
  fireEvent.click(addItem('Dialogues'))
  fireEvent.click(addItem('Vocabulary'))
  for (const part of ['Vocabulary', 'Dialogues']) {
    for (const word of ['Up', 'Down', 'Delete']) {
      const button = headButton(part, word)
      if (button) fireEvent.click(button)
    }
  }

  // then no request besides the held POST is sent and no dialog or picker opens
  expect(requests()).toBe(sent)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByRole('list', { name: en.items.picker.label })).toBeNull()
  await gate.release()
  await waitFor(() => expect(draftRows()).toHaveLength(0))
})

test('[web-content-items/R16-S11] Leaving while the first Save runs asks, and a late answer only appends the row', async () => {
  for (const phone of [false, true]) {
    // given the draft open with "Save" pressed and the POST held (untouched: it still counts
    // as unsaved until the answer)
    if (phone) setViewport(360)
    draftBackend()
    openDraftPage()
    if (phone) {
      await rowsOfPart('Vocabulary')
      fireEvent.click(addItem('Vocabulary'))
      fireEvent.click(pickerEntry(/Stub draft/))
      await screen.findByRole('button', { name: 'Back: Greetings' })
    } else {
      await pickDraft('Vocabulary')
    }
    const gate = held(() => json(createdDraft(null, ''), 201))
    routeMethod('POST', gate.route)
    fireEvent.click(saveBtn())
    await waitFor(() => expect(bodies('POST')).toHaveLength(1))

    // when the teacher leaves (a row of another item; on phones the back button) and
    // activates "Discard changes", and the POST then answers 201
    if (phone) {
      fireEvent.click(screen.getByRole('button', { name: 'Back: Greetings' }))
    } else {
      fireEvent.click((await rowsOfPart('Dialogues'))[0])
    }
    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByRole('heading', { name: en.items.discard.title }),
    ).toBeTruthy()
    fireEvent.click(
      within(dialog).getByRole('button', { name: en.items.discard.confirm }),
    )
    await waitFor(() =>
      expect(seen.location?.search).toBe(phone ? '' : '?item=d1'),
    )
    const where = seen.location?.search
    seen.log.length = 0
    await gate.release()

    // then the draft does not return and the pane is not reopened: the 201 only appends the
    // row, announces, and moves nothing
    await waitFor(() => expect(isAnnounced(en.items.created)).toBe(true))
    await act(() => Promise.resolve())
    expect(seen.location?.search).toBe(where)
    expect(seen.log).toEqual([])
    expect(draftRows()).toHaveLength(0)
    if (phone) {
      expect(await rowsOfPart('Vocabulary')).toHaveLength(3)
      expect(
        (await rowsOfPart('Vocabulary')).some(
          (r) => r.getAttribute('aria-current') === 'true',
        ),
      ).toBe(false)
    } else {
      expect(await rowsOfPart('Vocabulary')).toHaveLength(3)
      expect(
        (await rowsOfPart('Dialogues'))[0].getAttribute('aria-current'),
      ).toBe('true')
    }
    cleanup()
    fetchMock.mockReset()
    setViewport(1280)
  }
  // and a failure after the leave is dropped: no banner, no list request, no focus change
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const late = held(() => problem(404))
  routeMethod('POST', late.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  fireEvent.click((await rowsOfPart('Dialogues'))[0])
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.items.discard.confirm,
    }),
  )
  await waitFor(() => expect(seen.location?.search).toBe('?item=d1'))
  const focused = document.activeElement
  const sentBefore = requests()
  await late.release()
  await act(() => Promise.resolve())
  expect(requests()).toBe(sentBefore)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(document.activeElement).toBe(focused)
  cleanup()
  fetchMock.mockReset()

  // and a 400, 409 or 500 after the leave is dropped the same way
  for (const [status, code] of [
    [400, 'VALIDATION_FAILED'],
    [409, 'CONFLICT'],
    [500, 'INTERNAL_ERROR'],
  ] as const) {
    draftBackend()
    openDraftPage()
    await pickDraft('Vocabulary')
    fillDraft()
    const lateFail = held(() => problem(status, code))
    routeMethod('POST', lateFail.route)
    fireEvent.click(saveBtn())
    await waitFor(() => expect(bodies('POST')).toHaveLength(1))
    fireEvent.click((await rowsOfPart('Dialogues'))[0])
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: en.items.discard.confirm,
      }),
    )
    await waitFor(() => expect(seen.location?.search).toBe('?item=d1'))
    const keptFocus = document.activeElement
    const sentThen = requests()
    await lateFail.release()
    await act(() => Promise.resolve())
    expect(requests(), String(status)).toBe(sentThen)
    expect(screen.queryByRole('alert'), String(status)).toBeNull()
    expect(document.activeElement, String(status)).toBe(keptFocus)
    expect(draftRows(), String(status)).toHaveLength(0)
    cleanup()
    fetchMock.mockReset()
  }

  // and a 401 after the leave still runs the session-ended flow
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const late401 = held(() => problem(401, 'UNAUTHENTICATED'))
  routeMethod('POST', late401.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  fireEvent.click((await rowsOfPart('Dialogues'))[0])
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.items.discard.confirm,
    }),
  )
  await waitFor(() => expect(seen.location?.search).toBe('?item=d1'))
  await late401.release()
  expect(
    await screen.findByRole('heading', { name: en.login.title }),
  ).toBeTruthy()
  cleanup()
  fetchMock.mockReset()

  // and with the dialog still open at the answer, the 201 moves no focus and the dialog stays;
  // "Keep editing" then leaves the saved item open
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const open201 = held(() => json(createdDraft(), 201))
  routeMethod('POST', open201.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  fireEvent.click((await rowsOfPart('Dialogues'))[0])
  const asking = await screen.findByRole('dialog')
  await open201.release()
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
  await act(() => Promise.resolve())
  expect(screen.getByRole('dialog')).toBe(asking)
  expect(document.activeElement).not.toBe(editorHeading())
  expect(asking.contains(document.activeElement)).toBe(true)
  fireEvent.click(
    within(asking).getByRole('button', { name: en.items.discard.cancel }),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(seen.location?.search).toBe('?item=n1')
  expect(editorHeading().textContent).toBe('Intro')
})

test('[web-content-items/R16-S12] Text typed while the first Save runs is kept as unsaved changes', async () => {
  for (const run of ['value', 'title', 'save'] as const) {
    // given the POST held, and in each run text typed in a field, or nothing typed
    draftBackend()
    openDraftPage()
    await pickDraft('Vocabulary')
    fillDraft()
    const gate = held(() => json(createdDraft('Intro', 'x'), 201))
    routeMethod('POST', gate.route)
    if (run === 'value') valueField().focus()
    else if (run === 'title') titleField().focus()
    else saveBtn().focus()
    fireEvent.click(saveBtn())
    await waitFor(() => expect(bodies('POST')).toHaveLength(1))
    if (run === 'value') {
      valueField().focus()
      fireEvent.change(valueField(), { target: { value: 'x!' } })
    } else if (run === 'title') {
      titleField().focus()
      fireEvent.change(titleField(), { target: { value: 'Intro 2' } })
    } else saveBtn().focus()

    // when the POST answers 201
    await gate.release()
    await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))

    // then the row and the head show the saved item, the typed text is kept and the note
    // says so
    await waitFor(() => expect(draftRows()).toHaveLength(0))
    if (run === 'save') {
      expect(footerNote().textContent).toBe(en.items.editor.note.saved)
      await waitFor(() => expect(document.activeElement).toBe(editorHeading()))
    } else {
      expect(footerNote().textContent).toBe(en.items.editor.note.unsaved)
      expect(valueField().value).toBe(run === 'value' ? 'x!' : 'x')
      expect(titleField().value).toBe(run === 'title' ? 'Intro 2' : 'Intro')
      expect(editorHeading().textContent).toBe('Intro')
      // and focus stays in the field being typed in
      await act(() => Promise.resolve())
      expect(document.activeElement).toBe(
        run === 'value' ? valueField() : titleField(),
      )
      // and the next Save is a PATCH with version 1 and the typed values
      routeMethod('PATCH', () => json({ ...createdDraft(), version: 2 }))
      fireEvent.click(saveBtn())
      await waitFor(() => expect(bodies('PATCH')).toHaveLength(1))
      expect(bodies('PATCH')[0]).toMatchObject({
        version: 1,
        title: run === 'title' ? 'Intro 2' : 'Intro',
        payload: { value: run === 'value' ? 'x!' : 'x' },
      })
    }
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-items/R16-S13] A 404 where the part still exists shows the generic banner', async () => {
  // given a draft open in "Words" with a filled payload, the POST answered 404 and the parts
  // list requested again still holding "Words"
  const sent = await wordsDraft(() => 'kept')
  routeMethod('POST', () => problem(404))

  // when the teacher presses "Save"
  saveBtn().focus()
  fireEvent.click(saveBtn())

  // then a danger alert reads the generic message, the typed values, the draft and
  // ?item=new stay, no row is added and "Save" is enabled with focus
  const banner = await within(editorPane()).findByRole('alert')
  expect(banner.textContent).toBe(en.errors.generic)
  expect(sent.parts).toBe(2)
  expect(titleField().value).toBe('Intro')
  expect(valueField().value).toBe('x')
  expect(draftRows()).toHaveLength(1)
  expect(seen.location?.search).toBe('?item=new')
  expect(await rowsOfPart('Words')).toHaveLength(2)
  await waitFor(() => expect(saveBtn().disabled).toBe(false))
  await waitFor(() => expect(document.activeElement).toBe(saveBtn()))
  // and no gone state is shown and "Close item" does not appear
  expect(
    within(editorPane()).queryByRole('button', {
      name: en.items.editor.gone.close,
    }),
  ).toBeNull()
  expect(within(main()).queryByText(en.parts.errors.gone)).toBeNull()

  // and the next Save removes the banner and sends the request again
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(2))
})

// Discarding a draft and leaving it (web-content-items R17).
const asked = () =>
  within(screen.getByRole('dialog')).getByRole('heading', {
    name: en.items.discard.title,
  })
const answerAsk = (name: string) =>
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name }),
  )
const noQuestion = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
const backButton = () => screen.getByRole('button', { name: 'Back: Greetings' })
const draftPhone = async () => {
  setViewport(360)
  draftBackend()
  openDraftPage()
  await rowsOfPart('Vocabulary')
  fireEvent.click(addItem('Vocabulary'))
  fireEvent.click(pickerEntry(/Stub draft/))
  await screen.findByRole('button', { name: 'Back: Greetings' })
  await waitFor(() => expect(document.activeElement).toBe(titleField()))
}

test('[web-content-items/R17-S1] Discard drops an untouched draft at once', async () => {
  // given the draft open and untouched at 80rem and wider
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  expect(discardBtn().disabled).toBe(false)
  expect(footerNote().textContent).toBe('Not saved yet')
  const sent = requests()

  // when the teacher presses "Discard"
  fireEvent.click(discardBtn())

  // then no dialog opens and no request is sent, the draft and its row are gone, ?item is
  // removed by replacing the entry, and the pane shows the prompt
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(draftRows()).toHaveLength(0))
  expect(requests()).toBe(sent)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
  expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
  expect(await rowsOfPart('Vocabulary')).toHaveLength(2)

  // and focus is on the "Add item" of the draft's part, whose head stays shown, and the tree
  // marks no part
  await waitFor(() =>
    expect(document.activeElement).toBe(addItem('Vocabulary')),
  )
  expect(shownHeads()).toContain('Vocabulary')
  expect(shownHeads()).not.toContain('Dialogues')
  expect(tree().querySelectorAll('[aria-current="true"]')).toHaveLength(0)

  // and in a second run at 360 CSS px the outline is shown with focus on that "Add item"
  cleanup()
  fetchMock.mockReset()
  await draftPhone()
  expect(discardBtn().disabled).toBe(false)
  const phoneSent = requests()
  fireEvent.click(discardBtn())
  expect(screen.queryByRole('dialog')).toBeNull()
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(requests()).toBe(phoneSent)
  expect(seen.location?.search).toBe('')
  expect(draftRows()).toHaveLength(0)
  await waitFor(() =>
    expect(document.activeElement).toBe(addItem('Vocabulary')),
  )
})

test('[web-content-items/R17-S2] Discard of an edited draft asks first', async () => {
  for (const run of ['title', 'editor', 'emptied', 'ru']) {
    // given the draft with its Title typed (the Editor's input, the title typed and emptied)
    const text = run === 'ru' ? ru : en
    draftBackend()
    openDraftPage()
    await pickDraft('Vocabulary')
    if (run === 'editor') {
      fireEvent.change(valueField(), { target: { value: 'typed' } })
    } else {
      fireEvent.change(titleField(), { target: { value: 'Intro' } })
    }
    if (run === 'emptied') {
      fireEvent.change(titleField(), { target: { value: '' } })
      // then the draft counts as untouched: "Discard" drops it at once
      fireEvent.click(discardBtn())
      expect(screen.queryByRole('dialog')).toBeNull()
      await waitFor(() => expect(draftRows()).toHaveLength(0))
      cleanup()
      fetchMock.mockReset()
      continue
    }
    if (run === 'ru') await act(() => i18next.changeLanguage('ru'))
    const sent = requests()

    // when the teacher presses "Discard", activates "Keep editing", presses "Discard" again
    // and activates "Discard changes"
    fireEvent.click(discardBtn())

    // then the first press opens the "Discard changes?" dialog with no request sent
    expect(
      within(await screen.findByRole('dialog')).getByRole('heading', {
        name: text.items.discard.title,
      }),
    ).toBeTruthy()
    expect(requests()).toBe(sent)

    // and "Keep editing" closes it with the typed values kept, the note and focus on "Discard"
    answerAsk(text.items.discard.cancel)
    await noQuestion()
    expect(titleField().value).toBe(run === 'editor' ? '' : 'Intro')
    expect(valueField().value).toBe(run === 'editor' ? 'typed' : '')
    expect(footerNote().textContent).toBe(text.items.draft.notSaved)
    await waitFor(() => expect(document.activeElement).toBe(discardBtn()))

    // and Escape closes it the same way
    fireEvent.click(discardBtn())
    const dialog = await screen.findByRole('dialog')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    await noQuestion()
    expect(draftRows()).toHaveLength(1)
    await waitFor(() => expect(document.activeElement).toBe(discardBtn()))

    // and "Discard changes" removes the draft and its row, with focus on the part's "Add item"
    fireEvent.click(discardBtn())
    await screen.findByRole('dialog')
    answerAsk(text.items.discard.confirm)
    await noQuestion()
    await waitFor(() => expect(draftRows()).toHaveLength(0))
    await waitFor(() => expect(seen.location?.search).toBe(''))
    expect(requests()).toBe(sent)
    await waitFor(() => {
      const active = document.activeElement as HTMLElement
      expect(active.textContent).toBe(text.items.add)
      expect(active.closest('li')?.querySelector('h2')?.textContent).toBe(
        'Vocabulary',
      )
    })
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-items/R17-S3] Choosing another row asks first when the draft is edited', async () => {
  // given the rows A and B of "Vocabulary" and an edited draft open in it
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const rowB = (await rowsOfPart('Vocabulary'))[1]

  // when the teacher presses the row of B
  fireEvent.click(rowB)

  // then the dialog opens with ?item still new, and "Keep editing" keeps the draft with
  // focus on the row of B
  await screen.findByRole('dialog')
  asked()
  expect(seen.location?.search).toBe('?item=new')
  answerAsk(en.items.discard.cancel)
  await noQuestion()
  expect(draftRows()).toHaveLength(1)
  expect(titleField().value).toBe('Intro')
  await waitFor(() => expect(document.activeElement).toBe(rowB))

  // and after "Discard changes" B is selected with focus on its row, the draft and its row gone
  fireEvent.click(rowB)
  await screen.findByRole('dialog')
  answerAsk(en.items.discard.confirm)
  await noQuestion()
  await waitFor(() => expect(seen.location?.search).toBe('?item=i2'))
  expect(draftRows()).toHaveLength(0)
  await waitFor(() => expect(document.activeElement).toBe(rowB))
  expect(rowB.getAttribute('aria-current')).toBe('true')
  cleanup()
  fetchMock.mockReset()

  // and in a second run an untouched draft: the press selects B at once, no dialog
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fireEvent.click((await rowsOfPart('Vocabulary'))[1])
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(seen.location?.search).toBe('?item=i2'))
  expect(draftRows()).toHaveLength(0)
  cleanup()
  fetchMock.mockReset()

  // and a press on the draft's own row opens no dialog and keeps the draft
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  fireEvent.click(screen.getByRole('button', { name: /^Stub, Not saved yet/ }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(draftRows()).toHaveLength(1)
  expect(seen.location?.search).toBe('?item=new')
})

test('[web-content-items/R17-S4] "Add item" asks first when the draft is edited, as for a saved item', async () => {
  // given an edited draft open in "Vocabulary" and no picker open
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const sent = requests()

  // when the teacher presses "Add item"
  fireEvent.click(addItem('Vocabulary'))

  // then the dialog opens and no picker, aria-expanded stays false and nothing is sent
  await screen.findByRole('dialog')
  asked()
  expect(screen.queryByRole('list', { name: en.items.picker.label })).toBeNull()
  expect(addItem('Vocabulary').getAttribute('aria-expanded')).toBe('false')
  expect(requests()).toBe(sent)

  // and "Keep editing" closes it with the draft kept and focus on that "Add item"
  answerAsk(en.items.discard.cancel)
  await noQuestion()
  expect(draftRows()).toHaveLength(1)
  expect(titleField().value).toBe('Intro')
  await waitFor(() =>
    expect(document.activeElement).toBe(addItem('Vocabulary')),
  )

  // and "Discard changes" drops the draft and its row, removes ?item by replacing the entry
  // and opens the picker, and the pick opens a new draft
  fireEvent.click(addItem('Vocabulary'))
  await screen.findByRole('dialog')
  answerAsk(en.items.discard.confirm)
  await noQuestion()
  await screen.findByRole('list', { name: en.items.picker.label })
  expect(draftRows()).toHaveLength(0)
  expect(seen.location?.search).toBe('')
  expect(seen.navigation).toBe('REPLACE')
  fireEvent.click(pickerEntry(/Stub draft/))
  await waitFor(() => expect(draftRows()).toHaveLength(1))
  expect(seen.location?.search).toBe('?item=new')
  expect(titleField().value).toBe('')
  expect(requests()).toBe(sent)
  cleanup()
  fetchMock.mockReset()

  // and in a second run an untouched draft: the picker opens at once, Escape closes it with
  // the draft kept, and the pick of a type drops the draft silently
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fireEvent.click(addItem('Vocabulary'))
  expect(screen.queryByRole('dialog')).toBeNull()
  await screen.findByRole('list', { name: en.items.picker.label })
  fireEvent.keyDown(addItem('Vocabulary'), { key: 'Escape' })
  await waitFor(() =>
    expect(
      screen.queryByRole('list', { name: en.items.picker.label }),
    ).toBeNull(),
  )
  expect(draftRows()).toHaveLength(1)
  fireEvent.click(addItem('Dialogues'))
  fireEvent.click(pickerEntry(/Stub draft/))
  await waitFor(() =>
    expect(
      within(partItem('Dialogues')).getAllByRole('button', {
        name: /Stub, Not saved yet/,
      }),
    ).toHaveLength(1),
  )
  expect(draftRows()).toHaveLength(1)
  expect(screen.queryByRole('dialog')).toBeNull()
})

// The profile menu opened once: a menu left open by "Keep editing" stays open.
function openProfileMenu() {
  const button = screen.getByRole('button', { name: en.header.profile })
  if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(button)
}

// Five exits, each a full page mount with two dialogs: 0.8 to 1 s alone, 1.5 to 2.5 s under 10
// CPU burners (10 cores; once 5.06 s) and over 5 s under 30, so the 5 s default fails on a
// loaded runner.
test('[web-content-items/R17-S5] Links, the profile menu and "Log out" ask first when the draft is edited', async () => {
  const exits = [
    {
      name: 'tree link',
      wide: true,
      press: () =>
        fireEvent.click(
          within(tree()).getByRole('link', { name: 'At the market' }),
        ),
      opener: () => within(tree()).getByRole('link', { name: 'At the market' }),
    },
    {
      name: 'rail link',
      wide: true,
      press: () =>
        fireEvent.click(
          within(
            screen.getByRole('navigation', { name: en.rail.label }),
          ).getByRole('link', { name: en.rail.courses }),
        ),
      opener: () =>
        within(
          screen.getByRole('navigation', { name: en.rail.label }),
        ).getByRole('link', { name: en.rail.courses }),
    },
    {
      name: 'Profile',
      wide: true,
      press: () => {
        openProfileMenu()
        fireEvent.click(
          screen.getByRole('menuitem', { name: en.header.profile }),
        )
      },
      opener: () => screen.getByRole('button', { name: en.header.profile }),
    },
    {
      name: 'Log out',
      wide: true,
      press: () => {
        openProfileMenu()
        fireEvent.click(
          screen.getByRole('menuitem', { name: en.header.logout }),
        )
      },
      opener: () => screen.getByRole('button', { name: en.header.profile }),
    },
    {
      name: 'tab bar link (360 px)',
      wide: false,
      press: () =>
        fireEvent.click(
          within(
            screen.getByRole('navigation', { name: en.rail.label }),
          ).getByRole('link', { name: en.rail.courses }),
        ),
      opener: () =>
        within(
          screen.getByRole('navigation', { name: en.rail.label }),
        ).getByRole('link', { name: en.rail.courses }),
    },
  ]
  for (const exit of exits) {
    // given an edited draft open
    draftBackend({ 'teacher/courses': () => json([]) })
    if (exit.wide) {
      openDraftPage()
      await pickDraft('Vocabulary')
    } else {
      await draftPhone()
    }
    fillDraft()
    const before = seen.location?.pathname
    const sent = requests()

    // when the teacher activates the control
    exit.press()

    // then the dialog opens with the address unchanged and no request, and "Keep editing"
    // closes it with the draft kept and focus on the control
    await screen.findByRole('dialog')
    asked()
    expect(seen.location?.pathname, exit.name).toBe(before)
    expect(seen.location?.search).toBe('?item=new')
    expect(requests(), exit.name).toBe(sent)
    answerAsk(en.items.discard.cancel)
    await noQuestion()
    expect(titleField().value).toBe('Intro')
    await waitFor(() =>
      expect(document.activeElement, exit.name).toBe(exit.opener()),
    )

    // and the same again with "Discard changes" lets the link, the page or the logout go on
    if (exit.name === 'Log out') {
      routeMethod('POST', () => new Response(null, { status: 204 }))
    }
    exit.press()
    await screen.findByRole('dialog')
    answerAsk(en.items.discard.confirm)
    await noQuestion()
    if (exit.name === 'Log out') {
      await waitFor(() => expect(writes()).toContain('POST auth/logout'))
    } else {
      await waitFor(() => expect(seen.location?.pathname).not.toBe(before))
    }
    cleanup()
    fetchMock.mockReset()
  }

  // and a Cmd-click on a link, a language choice and a tree link of the same lesson ask nothing
  setViewport(1280)
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  fireEvent.click(within(tree()).getByRole('link', { name: 'At the market' }), {
    metaKey: true,
  })
  fireEvent.click(
    within(screen.getByRole('navigation', { name: en.rail.label })).getByRole(
      'link',
      { name: en.rail.courses },
    ),
    { ctrlKey: true },
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(draftRows()).toHaveLength(1)
  // a middle click on a link
  fireEvent.click(within(tree()).getByRole('link', { name: 'At the market' }), {
    button: 1,
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(draftRows()).toHaveLength(1)
  // a language choice in the profile menu
  openProfileMenu()
  fireEvent.click(
    screen
      .getAllByRole('menuitemradio')
      .find((item) => item.getAttribute('aria-checked') === 'false')!,
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(draftRows()).toHaveLength(1)
  expect(seen.location?.search).toBe('?item=new')
  await act(() => i18next.changeLanguage('en'))
  // and a tree link of a part of the same lesson
  fireEvent.click(within(tree()).getByRole('link', { name: 'Dialogues' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(draftRows()).toHaveLength(1)
  expect(seen.location?.search).toBe('?item=new')
  cleanup()
  fetchMock.mockReset()

  // and with an untouched draft none of these asks
  draftBackend({ 'teacher/courses': () => json([]) })
  openDraftPage()
  await pickDraft('Vocabulary')
  fireEvent.click(within(tree()).getByRole('link', { name: 'At the market' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(seen.location?.pathname).toBe('/teacher/courses/c1/lessons/l2'),
  )
}, 30_000)

test('[web-content-items/R17-S6] Closing or reloading the tab asks only while the draft is edited', async () => {
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }

  // given an edited draft open
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  expect(unload()).toBe(false)
  fillDraft()

  // when the tab is closed or reloaded, the page cancels the event and shows no dialog of
  // its own
  expect(unload()).toBe(true)
  expect(screen.queryByRole('dialog')).toBeNull()
  cleanup()
  fetchMock.mockReset()

  // and in a third run a draft whose Save answered 201 asks nothing
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  answerPosts(() => json(createdDraft(), 201))
  fireEvent.click(saveBtn())
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
  await waitFor(() => expect(footerNote().textContent).not.toBe(''))
  expect(unload()).toBe(false)
})

test('[web-content-items/R17-S7] The phone back button asks when the draft is edited and drops the draft', async () => {
  // given at 360 CSS px the editor view of a draft opened by a pick, edited
  await draftPhone()
  fillDraft()

  // when the teacher presses the back button
  fireEvent.click(backButton())

  // then the dialog opens and the editor view stays, "Keep editing" closes it with the draft
  // kept and focus on the back button
  await screen.findByRole('dialog')
  asked()
  expect(titleField().value).toBe('Intro')
  answerAsk(en.items.discard.cancel)
  await noQuestion()
  expect(titleField().value).toBe('Intro')
  await waitFor(() => expect(document.activeElement).toBe(backButton()))

  // and "Discard changes" shows the outline with no draft row, ?item gone and focus on the
  // "Add item" of the draft's part
  fireEvent.click(backButton())
  await screen.findByRole('dialog')
  answerAsk(en.items.discard.confirm)
  await noQuestion()
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(draftRows()).toHaveLength(0)
  expect(seen.location?.search).toBe('')
  await waitFor(() =>
    expect(document.activeElement).toBe(addItem('Vocabulary')),
  )
  cleanup()
  fetchMock.mockReset()

  // and in a second run an untouched draft: the back button goes back at once, no dialog
  await draftPhone()
  fireEvent.click(backButton())
  expect(screen.queryByRole('dialog')).toBeNull()
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(draftRows()).toHaveLength(0)
  expect(seen.location?.search).toBe('')
  await waitFor(() =>
    expect(document.activeElement).toBe(addItem('Vocabulary')),
  )
})

test("[web-content-items/R17-S9] Deleting the draft's part takes the draft with it", async () => {
  // given an edited draft open in "Vocabulary", and the part's delete answering 204
  let deleted = false
  draftBackend({
    'teacher/courses/c1/lessons/l1/parts': () =>
      json(deleted ? partsOfL1.slice(1) : partsOfL1),
    'teacher/courses/c1/lessons/l1/parts/p1/delete-impact': () =>
      json({ affectedStudents: 0 }),
  })
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  routeMethod('DELETE', () => {
    deleted = true
    return new Response(null, { status: 204 })
  })

  // when the teacher deletes "Vocabulary" through its delete dialog
  fireEvent.click(headButton('Vocabulary', 'Delete')!)
  const dialog = await screen.findByRole('dialog')
  expect(
    within(dialog).queryByRole('button', { name: en.items.discard.confirm }),
  ).toBeNull()
  const confirm = within(dialog).getByRole('button', {
    name: en.parts.delete.confirm,
  })
  await waitFor(() =>
    expect((confirm as HTMLButtonElement).disabled).toBe(false),
  )
  fireEvent.click(confirm)

  // then no "Discard changes?" opens, the draft and its row leave with the part, ?item is
  // removed by replacing the entry and the pane shows the prompt
  await noQuestion()
  await waitFor(() => expect(h2('Vocabulary')).toBeNull())
  expect(draftRows()).toHaveLength(0)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(seen.navigation).toBe('REPLACE')
  expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
  expect(within(main()).queryByText(en.items.editor.gone.message)).toBeNull()
})

test('[web-content-items/R17-S10] A draft whose part is found gone shows the gone state', async () => {
  for (const path of ['move', 'rename']) {
    // given an edited draft open in "Words" of "Vocabulary", "Words" and "Dialogues"
    const sent = await wordsDraft(() => 'partGone', {
      'teacher/courses/c1/lessons/l1/parts/p2/position': () => problem(404),
      'teacher/courses/c1/lessons/l1/parts/p2': () => problem(404),
    })

    // when a move or a rename of "Words" is answered 404
    if (path === 'move') {
      fireEvent.click(headButton('Words', 'Up')!)
    } else {
      fireEvent.click(headButton('Words', 'Rename')!)
      const dialog = await screen.findByRole('dialog')
      fireEvent.change(within(dialog).getByRole('textbox'), {
        target: { value: 'Renamed' },
      })
      fireEvent.click(
        within(dialog).getByRole('button', { name: en.parts.rename.submit }),
      )
    }

    // then "Words" leaves the outline with its draft row and the part-gone alert, and the
    // pane shows the gone state with the typed values, ?item=new kept and "Close item" focused
    expect(await within(main()).findByText(en.parts.errors.gone)).toBeTruthy()
    expect(sent.parts).toBe(2)
    expect(h2('Words')).toBeNull()
    expect(draftRows()).toHaveLength(0)
    const close = await within(editorPane()).findByRole('button', {
      name: en.items.editor.gone.close,
    })
    await waitFor(() => expect(document.activeElement).toBe(close))
    expect(within(editorPane()).getByRole('alert').textContent).toBe(
      en.items.editor.gone.message,
    )
    expect(titleField().value).toBe('Intro')
    expect(valueField().value).toBe('x')
    expect(seen.location?.search).toBe('?item=new')

    // and "Close item" drops the draft and ?item, shows no second alert, sends no request and
    // moves focus to the head of the part after "Words"
    const before = requests()
    fireEvent.click(close)
    await waitFor(() => expect(seen.location?.search).toBe(''))
    expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(h2('Dialogues')))
    expect(within(main()).getAllByText(en.parts.errors.gone)).toHaveLength(1)
    expect(requests()).toBe(before)
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-items/R17-S10] A draft whose part answers 404 to the items reload of "Try again" shows the gone state', async () => {
  // given an item move of "Words" whose reload failed (500), so its notice with "Try again"
  // stays, and the draft opened in "Words" with its values typed
  let words = 0
  const sent = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'A')]),
      [itemsOf('p2')]: () => {
        words++
        if (words === 1) {
          return json([theory('w1', 'One'), theory('w2', 'Two', 2)])
        }
        return words === 2 ? problem(500, 'INTERNAL_ERROR') : problem(404)
      },
      [`${itemsOf('p2')}/w2/position`]: () => json(theory('w2', 'Two', 1)),
      [itemsOf('p3')]: () => json([theory('i3', 'C')]),
    },
    () => 'partGone',
  )
  openDraftPage(`${lessonPath}?item=w2`)
  await rowsOfPart('Words')
  fireEvent.click(
    await within(editorPane()).findByRole('button', { name: /^Up:/ }),
  )
  const retry = await within(partItem('Words')).findByRole('button', {
    name: en.ui.tryAgain,
  })
  expect(await rowsOfPart('Words')).toHaveLength(2)
  fireEvent.click(addItem('Words'))
  fireEvent.click(pickerEntry(/Stub draft/))
  await waitFor(() => expect(draftRows()).toHaveLength(1))
  fillDraft()

  // when the teacher presses "Try again" and the items request answers 404
  fireEvent.click(retry)

  // then "Words" leaves with its draft row and the alert, the pane shows the gone state with
  // the typed values, ?item=new kept and "Close item" focused
  expect(await within(main()).findByText(en.parts.errors.gone)).toBeTruthy()
  expect(sent.parts).toBe(2)
  expect(h2('Words')).toBeNull()
  expect(draftRows()).toHaveLength(0)
  const close = await within(editorPane()).findByRole('button', {
    name: en.items.editor.gone.close,
  })
  await waitFor(() => expect(document.activeElement).toBe(close))
  expect(within(editorPane()).getByRole('alert').textContent).toBe(
    en.items.editor.gone.message,
  )
  expect(titleField().value).toBe('Intro')
  expect(valueField().value).toBe('x')
  expect(seen.location?.search).toBe('?item=new')

  // and "Close item" drops the draft and ?item, sends no request and focuses the head of
  // "Dialogues"
  const before = requests()
  fireEvent.click(close)
  await waitFor(() => expect(seen.location?.search).toBe(''))
  expect(await screen.findByText(en.items.editor.empty)).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(h2('Dialogues')))
  expect(within(main()).getAllByText(en.parts.errors.gone)).toHaveLength(1)
  expect(requests()).toBe(before)
})

test('[web-content-items/R16-S10] A held "Try again" of another part blocks Save of the draft', async () => {
  // given "Vocabulary" failed to load its items, the draft open in "Dialogues" and typed, and
  // the "Try again" of "Vocabulary" held
  let first = true
  const retried = held(() => json([theory('i1', 'A')]))
  draftBackend({
    [itemsOf('p1')]: () => {
      if (first) {
        first = false
        return problem(500, 'INTERNAL_ERROR')
      }
      return retried.route()
    },
  })
  openDraftPage()
  await pickDraft('Dialogues')
  fillDraft()
  fireEvent.click(
    await within(partItem('Vocabulary')).findByRole('button', {
      name: en.ui.tryAgain,
    }),
  )
  saveBtn().focus()
  const sent = requests()

  // when the teacher presses "Save"
  fireEvent.click(saveBtn())

  // then no POST is sent, the draft stays and Save keeps focus
  expect(requests()).toBe(sent)
  expect(bodies('POST')).toHaveLength(0)
  expect(draftRows()).toHaveLength(1)
  expect(seen.location?.search).toBe('?item=new')
  expect(document.activeElement).toBe(saveBtn())
  await retried.release()
})

test('[web-content-items/R1-S39] A part move answered 404 gives an edited saved item the gone state, and "Close item" focuses the next head', async () => {
  // given the item X of "Words" open with unsaved text, and "Words" deleted elsewhere
  let calls = 0
  const sent = wordsBackend(
    {
      [itemsOf('p1')]: () => json([theory('i1', 'A')]),
      [itemsOf('p2')]: () => {
        calls++
        return calls === 1 ? json([theory('x', 'X')]) : problem(404)
      },
      [itemsOf('p3')]: () => json([theory('i3', 'C')]),
      'teacher/courses/c1/lessons/l1/parts/p2/position': () => problem(404),
    },
    () => 'partGone',
  )
  open(`${lessonPath}?item=x`, linkState)
  await rowsOfPart('Words')
  await waitFor(() => expect(editorText()).toBeTruthy())
  fireEvent.change(editorText(), { target: { value: 'X typed' } })

  // when the teacher presses "Up" of "Words" and the move answers 404
  fireEvent.click(headButton('Words', 'Up')!)

  // then the editor shows the gone state with "Close item" focused, and pressing it focuses
  // the head of "Dialogues"
  await expectGoneThenClosed(sent, 'X typed')
})

test('[web-content-items/R15-S1] D27 A draft pick while the open item has unsaved changes asks first', async () => {
  // given the item i1 of "Vocabulary" open, the picker of "Dialogues" opened, then i1 typed in
  const arrange = async () => {
    draftBackend()
    openDraftPage(`${lessonPath}?item=i1`)
    await rowsOfPart('Vocabulary')
    await waitFor(() => expect(editorText()).toBeTruthy())
    fireEvent.click(addItem('Dialogues'))
    await screen.findByRole('list', { name: en.items.picker.label })
    fireEvent.change(editorText(), { target: { value: 'typed' } })
    return requests()
  }
  const sent = await arrange()

  // when the teacher picks "Stub draft"
  fireEvent.click(pickerEntry(/Stub draft/))

  // then the picker closes and the dialog opens, with no draft and no request
  await screen.findByRole('dialog')
  asked()
  expect(screen.queryByRole('list', { name: en.items.picker.label })).toBeNull()
  expect(draftRows()).toHaveLength(0)
  expect(requests()).toBe(sent)

  // and "Keep editing" keeps the item open with its typed values and focus on "Add item"
  answerAsk(en.items.discard.cancel)
  await noQuestion()
  expect(draftRows()).toHaveLength(0)
  expect(seen.location?.search).toBe('?item=i1')
  expect((editorText() as HTMLTextAreaElement).value).toBe('typed')
  await waitFor(() => expect(document.activeElement).toBe(addItem('Dialogues')))
  cleanup()
  fetchMock.mockReset()

  // and "Discard changes" opens the draft with the Title field focused and no request
  const again = await arrange()
  fireEvent.click(pickerEntry(/Stub draft/))
  await screen.findByRole('dialog')
  answerAsk(en.items.discard.confirm)
  await noQuestion()
  await waitFor(() => expect(draftRows()).toHaveLength(1))
  expect(seen.location?.search).toBe('?item=new')
  expect(requests()).toBe(again)
  await waitFor(() => expect(document.activeElement).toBe(titleField()))
})

test('[web-content-items/R15-S1] A pick of a draft type while a part move runs is ignored, as a ready type is', async () => {
  // given the picker of "Vocabulary" open and a part move held
  const move = held(() => json({ ...partsOfL1[0], position: 2 }))
  draftBackend({
    'teacher/courses/c1/lessons/l1/parts/p2/position': move.route,
  })
  openDraftPage(`${lessonPath}?item=d1`)
  await rowsOfPart('Vocabulary')
  await waitFor(() => expect(editorText()).toBeTruthy())
  fireEvent.click(addItem('Vocabulary'))
  const entry = pickerEntry(/Stub draft/)
  fireEvent.click(headButton('Dialogues', 'Up')!)
  const sent = requests()

  // when the teacher picks "Stub draft" meanwhile
  fireEvent.click(entry)

  // then no draft opens and nothing is sent
  expect(draftRows()).toHaveLength(0)
  expect(requests()).toBe(sent)
  expect(seen.location?.search).toBe('?item=d1')
  await move.release()
})

test('[web-content-items/R16-S10] D29 A row press while the first Save runs asks "Discard changes?"', async () => {
  // given the draft open with "Save" pressed and the POST held
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const gate = held(() => json(createdDraft(), 201))
  routeMethod('POST', gate.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))

  // when the teacher presses a row of another part
  fireEvent.click((await rowsOfPart('Dialogues'))[0])

  // then the dialog opens and nothing else is sent
  await screen.findByRole('dialog')
  asked()
  expect(writes()).toEqual([`POST ${itemsOf('p1')}`])
  answerAsk(en.items.discard.cancel)
  await noQuestion()
  await gate.release()
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
})

test('[web-content-items/R15-S4] D27 A confirmed discard at the item limit keeps the draft and shows the limit banner', async () => {
  // given a draft open in "Vocabulary", the picker of "Dialogues" (1 item) opened, the draft
  // typed, a "Stub draft" pick asked "Discard changes?", and "Dialogues" then at its limit
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  await rowsOfPart('Dialogues')
  fireEvent.click(addItem('Dialogues'))
  fillDraft()
  fireEvent.click(pickerEntry(/Stub draft/))
  await screen.findByRole('dialog')
  asked()
  itemLimit.value = 1

  // when the teacher confirms "Discard changes"
  answerAsk(en.items.discard.confirm)
  await noQuestion()

  // then the typed draft is kept (values, address, row), no second draft opens, and the
  // picker of "Dialogues" is open again with the limit banner
  expect(titleField().value).toBe('Intro')
  expect(valueField().value).toBe('x')
  expect(seen.location?.search).toBe('?item=new')
  expect(draftRows()).toHaveLength(1)
  const panel = await screen.findByRole('list', { name: en.items.picker.label })
  await waitFor(() =>
    expect(within(panel.parentElement!).getByRole('alert').textContent).toBe(
      en.errors.ITEM_LIMIT_REACHED,
    ),
  )
})

test('[web-content-items/R15-S1] A draft opened after a failed Save of an untouched draft has no errors', async () => {
  // given an untouched draft whose Save answered 500
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  routeMethod('POST', () => problem(500, 'INTERNAL'))
  fireEvent.click(saveBtn())
  const banner = await within(editorPane()).findByRole('alert')
  expect(banner.textContent).toBe(en.errors.generic)
  await waitFor(() => expect(saveBtn().disabled).toBe(false))

  // when "Add item" of "Dialogues" picks "Stub draft" (no question, the draft is untouched)
  fireEvent.click(addItem('Dialogues'))
  fireEvent.click(pickerEntry(/Stub draft/))

  // then the new draft shows no banner
  await waitFor(() =>
    expect(
      within(editorPane()).getByText('New item in “Dialogues”'),
    ).toBeTruthy(),
  )
  expect(within(editorPane()).queryByRole('alert')).toBeNull()
})

test('[web-content-items/R16-S4] No draft row stands beside the created row in any render after the 201', async () => {
  // given the draft Save held
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const gate = held(() => json(createdDraft(), 201))
  routeMethod('POST', gate.route)
  fireEvent.click(saveBtn())
  await waitFor(() => expect(bodies('POST')).toHaveLength(1))
  commitRows.length = 0

  // when the 201 arrives
  await gate.release()
  await waitFor(() => expect(seen.location?.search).toBe('?item=n1'))
  await act(() => Promise.resolve())

  // then the draft row and the created row were never rendered together
  expect(commitRows.length).toBeGreaterThan(0)
  expect(commitRows.filter((rows) => rows.draft > 0 && rows.saved > 3)).toEqual(
    [],
  )
  expect(draftRows()).toHaveLength(0)
})

test('[web-content-items/R17-S10] D30 The gone state of a draft keeps the draft head and the draft preview line', async () => {
  // given a draft open in "Words" with typed values, its first Save answered 404
  await wordsDraft(() => 'partGone')
  routeMethod('POST', () => problem(404))
  fireEvent.click(saveBtn())
  const close = await within(editorPane()).findByRole('button', {
    name: en.items.editor.gone.close,
  })
  await waitFor(() => expect(document.activeElement).toBe(close))

  // then the head is the type's full name with "New item in", no position and no word
  // buttons, and the preview is the draft's muted line, not the empty saved preview
  const pane = editorPane()
  expect(within(pane).getByRole('heading', { level: 2 }).textContent).toBe(
    'Stub draft',
  )
  expect(within(pane).getByText('New item in “Words”')).toBeTruthy()
  expect(within(pane).queryByText(/^Item \d+ of \d+/)).toBeNull()
  for (const word of ['Up', 'Down', 'Delete']) {
    expect(
      within(pane).queryByRole('button', { name: new RegExp(`^${word}`) }),
    ).toBeNull()
  }
  expect(
    within(pane).getByText('Appears here after you save the item.'),
  ).toBeTruthy()
  // and the footer note stays "Not saved yet", as the draft's note shows neither of the
  // saved item's notes (D30)
  expect(within(pane).getByText(en.items.draft.notSaved)).toBeTruthy()
  expect(within(pane).queryByText(en.items.editor.note.unsaved)).toBeNull()
  expect(titleField().value).toBe('Intro')
  expect(valueField().value).toBe('x')
})

// The "Preview" link of the outline head (web-content-items R21).
const previewLink = (name = 'Preview: Greetings') =>
  screen.queryByRole('link', { name })
const renameButton = () =>
  screen.queryByRole('button', { name: 'Rename: Greetings' })
const headRow = () => renameButton()!.parentElement!

test('[web-content-items/R21-S1] The link sits right of "Rename", is one real link to the preview address and passes the titles in the router state', async () => {
  for (const width of [1280, 1024]) {
    // given the lesson "Greetings" loaded at 80rem and wider, then at 1024 CSS px
    setViewport(width)
    skipBackend()
    open(lessonPath, linkState)
    await rowsOfPart('Vocabulary')

    // then the head's row holds "Rename" and then the link, with the eye icon and the word
    const link = previewLink()!
    expect(link, String(width)).toBeTruthy()
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe(`${lessonPath}/preview`)
    expect(link.textContent).toBe('Preview')
    expect(link.querySelector('svg')).toBeTruthy()
    expect(Array.from(headRow().children).map((el) => el.textContent)).toEqual([
      'Rename',
      'Preview',
    ])
    expect(link.parentElement).toBe(renameButton()!.parentElement)
    // and the page holds exactly one such link and no button stands in for it
    expect(screen.getAllByRole('link', { name: /^Preview/ })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Preview/ })).toBeNull()
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-content-items/R21-S2] The link appears and disappears exactly where "Rename" does', async () => {
  // given the three requests held
  const courseGate = held(() => json(course))
  const lessons = held(() => json(lessonList))
  const parts = held(() => json(partsOfL1))
  backend({
    'teacher/courses/c1': courseGate.route,
    'teacher/courses/c1/lessons': lessons.route,
    'teacher/courses/c1/lessons/l1/parts': parts.route,
  })

  // when the teacher opens the lesson page
  open(lessonPath, linkState)

  // then there is no link while held
  await screen.findByText(en.ui.loading, { selector: 'main p' })
  expect(previewLink()).toBeNull()
  courseGate.release()
  lessons.release()
  parts.release()
  await rowsOfPart('Vocabulary').catch(() => undefined)
  await waitFor(() => expect(previewLink()).toBeTruthy())
  expect(renameButton()).toBeTruthy()
  cleanup()

  for (const failing of ['parts', 'lessons']) {
    // given, in a second and third run, the parts or the lessons request failing
    let fail = true
    backend({
      [failing === 'parts'
        ? 'teacher/courses/c1/lessons/l1/parts'
        : 'teacher/courses/c1/lessons']: () =>
        fail
          ? problem(500, 'INTERNAL_ERROR')
          : json(failing === 'parts' ? partsOfL1 : lessonList),
    })
    open(lessonPath, linkState)
    const retry = await waitFor(() =>
      within(main()).getByRole('button', { name: en.ui.tryAgain }),
    )

    // then there is no link and no "Rename" on the load error
    expect(previewLink(), failing).toBeNull()
    expect(renameButton(), failing).toBeNull()

    // and both come once "Try again" has loaded the page
    fail = false
    fireEvent.click(retry)
    await waitFor(() => expect(previewLink(), failing).toBeTruthy())
    expect(renameButton(), failing).toBeTruthy()
    cleanup()
  }

  // given, in a fourth run, the lesson not found
  backend({
    'teacher/courses/c1/lessons': () => json([row('l2', 'At the market', 1)]),
  })
  open(lessonPath, linkState)
  await screen.findByText(en.parts.lessonNotFound)

  // then there is no link
  expect(screen.queryByRole('link', { name: /^Preview/ })).toBeNull()

  // given, in a fifth run, the loaded page at 360 CSS px: the outline view
  cleanup()
  setViewport(360)
  skipBackend()
  open(lessonPath, linkState)
  await rowsOfPart('Vocabulary')

  // then the first row holds both labels
  expect(headRow().textContent).toBe('RenamePreview')
  expect(previewLink()).toBeTruthy()

  // and in a sixth run the editor view (an item selected) has no link
  cleanup()
  skipBackend()
  open(`${lessonPath}?item=i2`, linkState)
  await screen.findByRole('region', { name: en.items.editor.label })
  expect(previewLink()).toBeNull()
})

test('[web-content-items/R21-S3] "Rename", then "Preview", then the skip link: one tab stop each, after the tree', async () => {
  // given the lesson page at 80rem with an item selected
  skipBackend()
  open(`${lessonPath}?item=i2`, linkState)
  await rowsOfPart('Vocabulary')
  await screen.findByRole('region', { name: en.items.editor.label })

  // when the focusable controls are listed in document order (the order Tab walks)
  const stops = Array.from(
    document.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
  ).filter((el) => el.tabIndex >= 0)
  const index = (el: HTMLElement) => stops.indexOf(el)

  // then the tree comes first, then "Rename", "Preview" and the first skip link, adjacent
  const link = previewLink()!
  expect(index(link)).toBe(index(renameButton()!) + 1)
  expect(index(skipLinks()[0])).toBe(index(link) + 1)
  expect(
    index(within(tree()).getByRole('link', { name: 'At the market' })),
  ).toBeLessThan(index(renameButton()!))
  // and the link is one stop, with no tabindex of its own
  expect(link.hasAttribute('tabindex')).toBe(false)

  // and Enter (a click) on it opens the preview page with no reload
  fireEvent.click(link)
  await waitFor(() =>
    expect(seen.location?.pathname).toBe(`${lessonPath}/preview`),
  )
  expect(seen.navigation).toBe('PUSH')
})

test('[web-content-items/R21-S4] A plain click with nothing to discard opens the preview at once with the titles in the state and focus on its heading', async () => {
  // given the lesson page with no unsaved changes
  skipBackend()
  open(lessonPath, linkState)
  await rowsOfPart('Vocabulary')

  // when the teacher presses "Preview"
  fireEvent.click(previewLink()!)

  // then no dialog opens, the address is the preview, the state names both titles and the h1
  // holds the focus
  await waitFor(() =>
    expect(seen.location?.pathname).toBe(`${lessonPath}/preview`),
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(seen.location?.state).toEqual({
    title: 'Greetings',
    courseTitle: 'English B1',
  })
  await waitFor(() => expect(document.activeElement).toBe(h1()))
  expect(h1().textContent).toBe('Greetings')
})

test('[web-content-items/R21-S5] A plain click with unsaved changes asks first; "Keep editing" returns focus to the link and "Discard changes" opens the preview', async () => {
  const runs = ['item', 'draft', 'saving'] as const
  for (const run of runs) {
    // given an item with unsaved changes, an open draft, or a Save in flight
    draftBackend()
    openDraftPage(run === 'item' ? `${lessonPath}?item=i2` : lessonPath)
    let typed: () => string
    if (run === 'item') {
      await rowsOfPart('Vocabulary')
      const text = await screen.findByRole('textbox', {
        name: en.items.theory.textLabel,
      })
      fireEvent.change(text, { target: { value: 'B typed' } })
      typed = () => (text as HTMLTextAreaElement).value
    } else {
      await pickDraft('Vocabulary')
      fillDraft()
      typed = () => valueField().value
      if (run === 'saving') {
        routeMethod('POST', held(() => json(createdDraft(), 201)).route)
        fireEvent.click(saveBtn())
        await waitFor(() => expect(bodies('POST')).toHaveLength(1))
      }
    }
    const before = seen.location?.search
    const sent = requests()

    // when the teacher presses "Preview", then "Keep editing", then "Preview" and "Discard"
    fireEvent.click(previewLink()!)

    // then the dialog opens with the address unchanged and no request
    await screen.findByRole('dialog')
    asked()
    expect(seen.location?.pathname, run).toBe(lessonPath)
    expect(seen.location?.search, run).toBe(before)
    expect(requests(), run).toBe(sent)

    // and "Keep editing" closes it with the typed values kept and focus on the link
    answerAsk(en.items.discard.cancel)
    await noQuestion()
    expect(typed(), run).toBe(run === 'item' ? 'B typed' : 'x')
    await waitFor(() => expect(document.activeElement, run).toBe(previewLink()))
    expect(seen.location?.pathname, run).toBe(lessonPath)

    // and "Discard changes" opens the preview page
    fireEvent.click(previewLink()!)
    await screen.findByRole('dialog')
    answerAsk(en.items.discard.confirm)
    await noQuestion()
    await waitFor(() =>
      expect(seen.location?.pathname, run).toBe(`${lessonPath}/preview`),
    )
    cleanup()
    fetchMock.mockReset()
  }

  // and with no unsaved changes no dialog opens (R21-S4 holds the preview itself)
  skipBackend()
  open(lessonPath, linkState)
  await rowsOfPart('Vocabulary')
  fireEvent.click(previewLink()!)
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(seen.location?.pathname).toBe(`${lessonPath}/preview`),
  )
})

test('[web-content-items/R21-S6] A modified or middle click asks nothing, is not prevented and leaves the page and its draft as they are', async () => {
  // given an open draft with typed values
  draftBackend()
  openDraftPage()
  await pickDraft('Vocabulary')
  fillDraft()
  const sent = requests()
  const clicks: Record<string, MouseEventInit> = {
    Cmd: { metaKey: true },
    Ctrl: { ctrlKey: true },
    Shift: { shiftKey: true },
    Alt: { altKey: true },
    middle: { button: 1 },
  }

  for (const [name, init] of Object.entries(clicks)) {
    // when the teacher clicks the link with the modifier or the middle button
    // (`fireEvent` answers false when a handler prevented the default)
    const notPrevented = fireEvent.click(previewLink()!, init)

    // then no dialog opens, the default is not prevented and the page keeps its draft
    expect(notPrevented, name).toBe(true)
    expect(screen.queryByRole('dialog'), name).toBeNull()
    expect(seen.location?.pathname, name).toBe(lessonPath)
    expect(seen.location?.search, name).toBe('?item=new')
    expect(valueField().value, name).toBe('x')
    expect(requests(), name).toBe(sent)
  }
})

test('[web-content-items/R21-S10] In Russian the head row reads «Переименовать» and «Посмотреть» and the link is named after the lesson', async () => {
  // given the UI language ru and the lesson "Приветствия"
  await i18next.changeLanguage('ru')
  const title = 'Приветствия'
  backend({
    'teacher/courses/c1/lessons': () =>
      json([row('l1', title, 1), row('l2', 'At the market', 2)]),
  })
  open(lessonPath, { title, courseTitle: 'English B1' })

  // when the lesson page is shown
  const link = await screen.findByRole('link', { name: `Посмотреть: ${title}` })

  // then the row reads both words in order and the link is the preview address
  expect(link.textContent).toBe('Посмотреть')
  expect(link.previousElementSibling?.textContent).toBe('Переименовать')
  expect(link.getAttribute('href')).toBe(`${lessonPath}/preview`)

  // and the preview page's way back reads «Назад: Приветствия»
  fireEvent.click(link)
  expect(
    await screen.findByRole('link', { name: `Назад: ${title}` }),
  ).toBeTruthy()
})
