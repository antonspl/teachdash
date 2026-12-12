import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { useEffect } from 'react'
import { MemoryRouter, useLocation, type InitialEntry } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { App } from '../App'
import en from '../i18n/en.json'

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

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  window.matchMedia = matchMediaStub
  viewport = 1280
  Element.prototype.scrollIntoView = scrollIntoView
  window.scrollTo = vi.fn()
})

afterEach(() => {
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

const seen: { location?: ReturnType<typeof useLocation> } = {}
function LocationProbe() {
  const location = useLocation()
  useEffect(() => {
    seen.location = location
  })
  return null
}

function open(path: string, state?: unknown) {
  const [pathname, query] = path.split('?')
  const entry: InitialEntry = {
    pathname,
    search: query === undefined ? '' : `?${query}`,
    state,
  }
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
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
    expect(document.activeElement).toBe(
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
  expect(document.activeElement).toBe(h1())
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
  expect(document.activeElement).toBe(treeButton('Show parts: Greetings'))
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
  // and there is no count and no "Add lesson"
  expect(pane.queryByRole('button', { name: /Add lesson/ })).toBeNull()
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
  // focus was on the removed button: it stays in the part (its head, until "Add item" exists)
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(first).getByRole('heading', { level: 2 }),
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
  // given a link that carries a part and an address with ?item
  backend()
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
