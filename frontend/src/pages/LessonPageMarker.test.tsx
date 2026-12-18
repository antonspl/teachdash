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
import {
  MemoryRouter,
  useLocation,
  useNavigate,
  type InitialEntry,
  type NavigateFunction,
} from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { App } from '../App'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'

// The current-part marker of the lesson tree (web-content-structure R19): which part link has
// aria-current="true" as the selection changes. The look is checked in the browser
// (`e2e/lessonMarks.spec.ts`).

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

const scrollIntoView = vi.fn()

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

type Row = {
  id: string
  title: string
  position: number
  createdAt: string
  updatedAt: string
}

function row(id: string, title: string, position: number): Row {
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

type Theory = ReturnType<typeof theory>

const teacher = {
  id: '1',
  name: 'Anna Smith',
  email: 'anna@example.com',
  role: 'TEACHER',
  timeZone: 'UTC',
}

// What the backend holds; the default routes read and change it.
const store: {
  course: { id: string; title: string }
  lessons: Row[]
  parts: Record<string, Row[]>
  items: Record<string, Theory[]>
} = { course: { id: 'c1', title: '' }, lessons: [], parts: {}, items: {} }

function numbered(list: Row[]) {
  return list.map((part, index) => ({ ...part, position: index + 1 }))
}

// The lesson "Greetings" with "Vocabulary", "Dialogues" and "Quiz", two items each, and
// "At the market", which also has a part "Dialogues".
function greetings() {
  store.course = { id: 'c1', title: 'English B1' }
  store.lessons = [row('l1', 'Greetings', 1), row('l2', 'At the market', 2)]
  store.parts = {
    l1: [
      row('p1', 'Vocabulary', 1),
      row('p2', 'Dialogues', 2),
      row('p3', 'Quiz', 3),
    ],
    l2: [row('p9', 'Prices', 1), row('p10', 'Dialogues', 2)],
  }
  store.items = {
    p1: [theory('v1', 'Hello'), theory('v2', 'Goodbye', 2)],
    p2: [theory('d1', 'At the door'), theory('d2', 'On the phone', 2)],
    p3: [theory('q1', 'Question one'), theory('q2', 'Question two', 2)],
    p9: [],
    p10: [],
  }
}

type Route = (init: RequestInit) => Response | Promise<Response>

const PARTS = 'teacher/courses/c1/lessons/l1/parts'
const itemsOf = (part: string) => `GET ${PARTS}/${part}/items`

function backend(routes: Record<string, Route> = {}) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    const path = String(url).replace('/api/', '')
    const key = `${init.method ?? 'GET'} ${path}`
    if (routes[key]) return Promise.resolve(routes[key](init))
    return Promise.resolve(answer(key, init))
  })
}

function answer(key: string, init: RequestInit): Response {
  if (key === 'GET me') return json(teacher)
  if (key === 'GET teacher/courses/c1') {
    return json({
      ...store.course,
      instructionLanguage: 'en',
      targetLanguage: null,
    })
  }
  if (key === 'GET teacher/courses/c1/lessons') return json(store.lessons)
  if (key.endsWith('/delete-impact')) return json({ affectedStudents: 0 })
  let match = /^GET teacher\/courses\/c1\/lessons\/(\w+)\/parts$/.exec(key)
  if (match) return json(store.parts[match[1]] ?? [])
  match = /^GET teacher\/courses\/c1\/lessons\/\w+\/parts\/(\w+)\/items$/.exec(
    key,
  )
  if (match) return json(store.items[match[1]] ?? [])
  match = /^PATCH teacher\/courses\/c1\/lessons\/l1\/parts\/(\w+)$/.exec(key)
  if (match) {
    const { title } = JSON.parse(init.body as string) as { title: string }
    const id = match[1]
    store.parts.l1 = store.parts.l1.map((part) =>
      part.id === id ? { ...part, title } : part,
    )
    return json(store.parts.l1.find((part) => part.id === id))
  }
  match =
    /^PATCH teacher\/courses\/c1\/lessons\/l1\/parts\/(\w+)\/position$/.exec(
      key,
    )
  if (match) {
    const { position } = JSON.parse(init.body as string) as { position: number }
    const list = [...store.parts.l1]
    const index = list.findIndex((part) => part.id === match![1])
    const [moved] = list.splice(index, 1)
    list.splice(position - 1, 0, moved)
    store.parts.l1 = numbered(list)
    return json(store.parts.l1.find((part) => part.id === match![1]))
  }
  match = /^DELETE teacher\/courses\/c1\/lessons\/l1\/parts\/(\w+)$/.exec(key)
  if (match) {
    store.parts.l1 = numbered(
      store.parts.l1.filter((part) => part.id !== match![1]),
    )
    return new Response(null, { status: 204 })
  }
  match =
    /^DELETE teacher\/courses\/c1\/lessons\/l1\/parts\/(\w+)\/items\/(\w+)$/.exec(
      key,
    )
  if (match) {
    store.items[match[1]] = store.items[match[1]].filter(
      (item) => item.id !== match![2],
    )
    return new Response(null, { status: 204 })
  }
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

const seen: { search?: string; navigate?: NavigateFunction } = {}
function Probe() {
  const location = useLocation()
  const navigate = useNavigate()
  useLayoutEffect(() => {
    seen.search = location.search
    seen.navigate = navigate
  })
  return null
}

const lessonPath = '/teacher/courses/c1/lessons/l1'

function open(entries: string[]) {
  const initialEntries: InitialEntry[] = entries.map((path) => {
    const [pathname, query] = path.split('?')
    return {
      pathname,
      search: query === undefined ? '' : `?${query}`,
      state: { title: 'Greetings', courseTitle: store.course.title },
    }
  })
  return render(
    <MemoryRouter
      initialEntries={initialEntries}
      initialIndex={initialEntries.length - 1}
    >
      <App />
      <Probe />
    </MemoryRouter>,
  )
}

const tree = () => screen.getByRole('navigation', { name: en.tree.label })
const treeLink = (name: string) => within(tree()).getByRole('link', { name })
// The tree's links marked as the current part.
const marked = () =>
  within(tree())
    .queryAllByRole('link', { current: true })
    .map((link) => link.textContent)

async function settled() {
  await screen.findByRole('list', { name: en.parts.listLabel })
  await waitFor(() =>
    expect(within(tree()).queryByText(en.tree.loading)).toBeNull(),
  )
  await waitFor(() => expect(screen.queryByText(en.ui.loading)).toBeNull())
}

async function rowsOf(part: string) {
  return within(
    await screen.findByRole('list', { name: `Items in “${part}”` }),
  ).getAllByRole('button')
}

async function selected(part: string, index = 0) {
  await waitFor(async () =>
    expect((await rowsOf(part))[index].getAttribute('aria-current')).toBe(
      'true',
    ),
  )
}

const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))

function dialogButton(name: string) {
  return within(screen.getByRole('dialog')).getByRole('button', { name })
}

test('[web-content-structure/R19-S1] Selecting an item marks its part in the tree', async () => {
  // given the lesson at 80rem and wider with no item selected
  greetings()
  backend()
  open([lessonPath])
  await settled()
  expect(marked()).toEqual([])

  // when the teacher selects an item of "Dialogues" in the outline
  fireEvent.click((await rowsOf('Dialogues'))[1])
  await selected('Dialogues', 1)

  // then the tree's part link "Dialogues" alone has aria-current="true"
  expect(treeLink('Dialogues').getAttribute('aria-current')).toBe('true')
  expect(treeLink('Vocabulary').getAttribute('aria-current')).toBeNull()
  expect(treeLink('Quiz').getAttribute('aria-current')).toBeNull()
  // and the lesson link keeps aria-current="page", one element has aria-current="true"
  expect(treeLink('Greetings').getAttribute('aria-current')).toBe('page')
  expect(tree().querySelectorAll('[aria-current="true"]')).toHaveLength(1)
})

test('[web-content-structure/R19-S3] With no selected item no part is marked', async () => {
  // given the lesson page opened without ?item
  greetings()
  backend()

  // when the page is shown
  open([lessonPath])
  await settled()

  // then no part link has aria-current, and the lesson link has aria-current="page"
  for (const name of ['Vocabulary', 'Dialogues', 'Quiz']) {
    expect(treeLink(name).getAttribute('aria-current'), name).toBeNull()
  }
  expect(treeLink('Greetings').getAttribute('aria-current')).toBe('page')
  expect(tree().querySelectorAll('[aria-current="true"]')).toHaveLength(0)
})

test('[web-content-structure/R19-S4] Selecting an item of another part moves the marker', async () => {
  // given an item of "Vocabulary" selected and the marker on it
  greetings()
  backend()
  open([`${lessonPath}?item=v1`])
  await settled()
  await waitFor(() => expect(marked()).toEqual(['Vocabulary']))

  // when the teacher selects an item of "Quiz"
  fireEvent.click((await rowsOf('Quiz'))[0])
  await selected('Quiz', 0)

  // then "Quiz" alone is marked
  expect(marked()).toEqual(['Quiz'])
  expect(treeLink('Vocabulary').getAttribute('aria-current')).toBeNull()
  expect(tree().querySelectorAll('[aria-current="true"]')).toHaveLength(1)

  // and another item of "Quiz" keeps the marker there
  fireEvent.click((await rowsOf('Quiz'))[1])
  await selected('Quiz', 1)
  expect(marked()).toEqual(['Quiz'])
})

test('[web-content-structure/R19-S5] The marker goes when the address loses the selection', async () => {
  // given an entry without ?item and, on top of it, the same lesson with an item of
  // "Dialogues" selected
  greetings()
  backend()
  open([lessonPath, `${lessonPath}?item=d1`])
  await settled()
  await waitFor(() => expect(marked()).toEqual(['Dialogues']))

  // when the address goes Back to the entry without ?item while the page stays open
  act(() => void seen.navigate!(-1))

  // then no part is marked and the editor pane shows its prompt
  await waitFor(() => expect(seen.search).toBe(''))
  await waitFor(() => expect(marked()).toEqual([]))
  expect(screen.getByText(en.items.editor.empty)).toBeTruthy()
})

test('[web-content-structure/R19-S6] Deleting the selected item removes the marker', async () => {
  // given an item of "Dialogues" selected and the marker on it
  greetings()
  backend()
  open([`${lessonPath}?item=d2`])
  await settled()
  await waitFor(() => expect(marked()).toEqual(['Dialogues']))

  // when the teacher deletes that item and the delete succeeds
  fireEvent.click(screen.getByRole('button', { name: 'Delete: Theory' }))
  await screen.findByRole('dialog')
  fireEvent.click(dialogButton(en.items.delete.confirm))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // then the selection is cleared and no part link is marked
  await waitFor(() => expect(seen.search).toBe(''))
  expect(marked()).toEqual([])
  expect(tree().querySelectorAll('[aria-current="true"]')).toHaveLength(0)
  // and the head of "Dialogues" stays revealed as the part of the last action
  expect(screen.getByRole('button', { name: 'Rename: Dialogues' })).toBeTruthy()
})

test('[web-content-structure/R19-S7] Deleting the part of the selected item removes the marker, also when the part was already gone', async () => {
  for (const run of ['deleted', 'already gone']) {
    // given an item of "Dialogues" selected and the marker on it
    greetings()
    backend(
      run === 'deleted'
        ? {}
        : {
            [`DELETE ${PARTS}/p2`]: () => {
              store.parts.l1 = numbered(
                store.parts.l1.filter((part) => part.id !== 'p2'),
              )
              return problem(404)
            },
          },
    )
    const view = open([`${lessonPath}?item=d1`])
    await settled()
    await waitFor(() => expect(marked(), run).toEqual(['Dialogues']))

    // when the teacher deletes the part "Dialogues"
    fireEvent.click(screen.getByRole('button', { name: 'Delete: Dialogues' }))
    await screen.findByRole('dialog')
    fireEvent.click(dialogButton(en.parts.delete.confirm))

    // then the part link is gone from the tree, ?item is removed and nothing is marked
    await waitFor(() =>
      expect(
        within(tree()).queryByRole('link', { name: 'Dialogues' }),
        run,
      ).toBeNull(),
    )
    await waitFor(() => expect(seen.search, run).toBe(''))
    expect(marked(), run).toEqual([])
    expect(tree().querySelectorAll('[aria-current="true"]'), run).toHaveLength(
      0,
    )
    view.unmount()
    cleanup()
  }
})

test('[web-content-structure/R19-S8] A renamed part keeps the marker', async () => {
  // given an item of "Dialogues" selected and the marker on it
  greetings()
  backend()
  open([`${lessonPath}?item=d1`])
  await settled()
  await waitFor(() => expect(marked()).toEqual(['Dialogues']))

  // when the teacher renames "Dialogues" to "Conversations"
  fireEvent.click(screen.getByRole('button', { name: 'Rename: Dialogues' }))
  await screen.findByRole('dialog')
  fireEvent.change(screen.getByLabelText(en.parts.create.titleLabel), {
    target: { value: 'Conversations' },
  })
  fireEvent.click(dialogButton(en.parts.rename.submit))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // then the tree's link reads "Conversations" and is still marked, the selection kept
  await waitFor(() => expect(marked()).toEqual(['Conversations']))
  expect(seen.search).toBe('?item=d1')
})

test('[web-content-structure/R19-S9] A moved part keeps the marker at its new place', async () => {
  for (const direction of ['Up', 'Down']) {
    // given an item of "Dialogues" selected and the marker on it
    greetings()
    backend()
    const view = open([`${lessonPath}?item=d1`])
    await settled()
    await waitFor(() => expect(marked(), direction).toEqual(['Dialogues']))

    // when the teacher moves "Dialogues" up, or down
    fireEvent.click(
      screen.getByRole('button', { name: `${direction}: Dialogues` }),
    )

    // then once the list has reloaded the tree lists it at its new place, still marked
    const expected =
      direction === 'Up'
        ? ['Dialogues', 'Vocabulary', 'Quiz']
        : ['Vocabulary', 'Quiz', 'Dialogues']
    await waitFor(() =>
      expect(
        within(tree())
          .getAllByRole('link')
          .map((link) => link.textContent)
          .slice(1, 4),
        direction,
      ).toEqual(expected),
    )
    expect(marked(), direction).toEqual(['Dialogues'])
    expect(
      tree().querySelectorAll('[aria-current="true"]'),
      direction,
    ).toHaveLength(1)
    view.unmount()
    cleanup()
  }
})

test('[web-content-structure/R19-S10] After a reload the marker waits for the item', async () => {
  // given ?item=d2 with the items of "Dialogues" held, and the ones of "Quiz" held too
  greetings()
  const dialogues = held(() => json(store.items.p2))
  const quiz = held(() => json(store.items.p3))
  backend({ [itemsOf('p2')]: dialogues.route, [itemsOf('p3')]: quiz.route })

  // when the page is opened at 80rem and wider
  open([`${lessonPath}?item=d2`])
  await screen.findByRole('list', { name: en.parts.listLabel })
  await waitFor(() => expect(treeLink('Dialogues')).toBeTruthy())
  await pause()

  // then while the request is held no part is marked
  expect(marked()).toEqual([])

  // and once "Dialogues" answers with d2 it is marked, while "Quiz" still loads
  dialogues.release()
  await waitFor(() => expect(marked()).toEqual(['Dialogues']))
  expect(
    within(
      screen.getByRole('heading', { level: 2, name: 'Quiz' }).closest('li')!,
    ).getByText(en.ui.loading),
  ).toBeTruthy()
  quiz.release()
})

test('[web-content-structure/R19-S11] An items load that failed marks nothing', async () => {
  // given ?item=d2 and the items of "Dialogues" failing
  greetings()
  let broken = true
  backend({
    [itemsOf('p2')]: () =>
      broken ? problem(500, 'INTERNAL_ERROR') : json(store.items.p2),
  })

  // when the lesson page is shown
  open([`${lessonPath}?item=d2`])
  await screen.findByRole('list', { name: en.parts.listLabel })
  const part = screen
    .getByRole('heading', { level: 2, name: 'Dialogues' })
    .closest('li')!
  const retry = await within(part).findByRole('button', {
    name: en.ui.tryAgain,
  })
  await pause()

  // then no part is marked
  expect(marked()).toEqual([])

  // and after "Try again" loads items that hold d2, "Dialogues" is marked
  broken = false
  fireEvent.click(retry)
  await waitFor(() => expect(marked()).toEqual(['Dialogues']))
})

test('[web-content-structure/R19-S12] An unknown item id marks nothing at any time', async () => {
  // given ?item=zz, which no part holds; every change of the tree is watched
  greetings()
  backend()
  let ever = false
  const observer = new MutationObserver(() => {
    if (document.querySelector('nav [aria-current="true"]')) ever = true
  })
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-current'],
  })

  // when the lesson page is shown
  open([`${lessonPath}?item=zz`])
  await settled()

  // then the id is dropped and no part link was ever marked
  await waitFor(() => expect(seen.search).toBe(''))
  await pause()
  observer.disconnect()
  expect(ever).toBe(false)
  expect(marked()).toEqual([])
})

test('[web-content-structure/R19-S13] Parts of another lesson are never marked', async () => {
  // given an item of "Dialogues" of "Greetings" selected
  greetings()
  backend()
  open([`${lessonPath}?item=d1`])
  await settled()
  await waitFor(() => expect(marked()).toEqual(['Dialogues']))

  // when the teacher expands "At the market", which also has a part "Dialogues"
  fireEvent.click(
    within(tree()).getByRole('button', { name: 'Show parts: At the market' }),
  )
  await within(tree()).findByRole('link', { name: 'Prices' })

  // then only the part link under "Greetings" is marked
  const links = within(tree()).getAllByRole('link', { name: 'Dialogues' })
  expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
    'true',
    null,
  ])
  expect(
    within(tree())
      .getByRole('link', { name: 'Prices' })
      .getAttribute('aria-current'),
  ).toBeNull()
  expect(tree().querySelectorAll('[aria-current="true"]')).toHaveLength(1)
})

test('[web-content-structure/R19-S14] Picking a part in the tree marks nothing by itself', async () => {
  // given an item of "Vocabulary" selected and the marker on it, at 80rem and wider
  greetings()
  backend()
  open([`${lessonPath}?item=v1`])
  await settled()
  await waitFor(() => expect(marked()).toEqual(['Vocabulary']))

  // when the teacher activates the tree's part link "Quiz"
  fireEvent.click(treeLink('Quiz'))

  // then the outline scrolls to the head of "Quiz" and focuses it, ?item is unchanged
  const head = screen.getByRole('heading', { level: 2, name: 'Quiz' })
  expect(scrollIntoView.mock.contexts).toContain(head)
  expect(document.activeElement).toBe(head)
  expect(seen.search).toBe('?item=v1')
  // and the marker stays on "Vocabulary"
  expect(marked()).toEqual(['Vocabulary'])
  expect(treeLink('Quiz').getAttribute('aria-current')).toBeNull()
})

test('[web-content-structure/R19-S15] A selection change neither expands the collapsed lesson nor marks a hidden part', async () => {
  // given an item of "Vocabulary" selected and "Greetings" collapsed with its chevron
  greetings()
  backend()
  open([`${lessonPath}?item=v1`])
  await settled()
  await waitFor(() => expect(marked()).toEqual(['Vocabulary']))
  const chevron = within(tree()).getByRole('button', {
    name: 'Show parts: Greetings',
  })
  fireEvent.click(chevron)
  expect(chevron.getAttribute('aria-expanded')).toBe('false')
  scrollIntoView.mockClear()

  // when the teacher selects an item of "Quiz"
  fireEvent.click((await rowsOf('Quiz'))[0])
  await selected('Quiz', 0)

  // then "Greetings" stays collapsed, nothing in the tree was scrolled into view, and no
  // part link is shown or marked
  expect(chevron.getAttribute('aria-expanded')).toBe('false')
  expect(
    scrollIntoView.mock.contexts.filter((element) =>
      tree().contains(element as Node),
    ),
  ).toEqual([])
  expect(within(tree()).queryByRole('link', { name: 'Quiz' })).toBeNull()
  expect(marked()).toEqual([])

  // and when the teacher expands "Greetings" again, "Quiz" is marked
  fireEvent.click(chevron)
  await waitFor(() => expect(marked()).toEqual(['Quiz']))
})

test('[web-content-structure/R19-S16] The drawer shows the marker and keeps its focus on the current lesson', async () => {
  // given the lesson page at 1024 CSS px with an item of "Dialogues" selected
  setViewport(1024)
  greetings()
  backend()
  open([`${lessonPath}?item=d1`])
  await screen.findByRole('list', { name: en.parts.listLabel })
  await selected('Dialogues', 0)

  // when the teacher presses "Show lessons"
  fireEvent.click(screen.getByRole('button', { name: en.tree.show }))
  const drawer = await screen.findByRole('dialog', { name: en.tree.label })

  // then the drawer's "Dialogues" is marked, the lesson link keeps "page", focus is on it
  const dialogues = await within(drawer).findByRole('link', {
    name: 'Dialogues',
  })
  expect(dialogues.getAttribute('aria-current')).toBe('true')
  const lesson = within(drawer).getByRole('link', { name: 'Greetings' })
  expect(lesson.getAttribute('aria-current')).toBe('page')
  expect(document.activeElement).toBe(lesson)
  expect(drawer.querySelectorAll('[aria-current="true"]')).toHaveLength(1)
})

test('[web-content-structure/R19-S17] Phones have no tree and no marker', async () => {
  // given 360 CSS px with ?item naming an item of "Dialogues", in the editor view
  setViewport(360)
  greetings()
  backend()
  open([`${lessonPath}?item=d1`])
  const back = await screen.findByRole('button', { name: 'Back: Greetings' })
  // (#119: the text shows in the textarea and in the "How students see it" box)
  await screen.findAllByText('At the door')

  // then there is no tree and nothing has aria-current="true"
  expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
  expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(0)

  // and the same in the outline view after the back button
  fireEvent.click(back)
  await screen.findByRole('list', { name: en.parts.listLabel })
  expect(screen.queryByRole('navigation', { name: en.tree.label })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Dialogues' })).toBeNull()
  expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(0)
})

const longTitle = 'Я'.repeat(200)

test('[web-content-structure/R19-S18] The marker in Russian with a long part title', async () => {
  // given the UI in Russian, the parts «Лексика» and a 200-letter title, an item of the
  // long-titled part selected
  await i18next.changeLanguage('ru')
  greetings()
  store.course = { id: 'c1', title: 'Русский язык' }
  store.lessons = [row('l1', 'Приветствия', 1), row('l2', 'На рынке', 2)]
  store.parts.l1 = [row('p1', 'Лексика', 1), row('p2', longTitle, 2)]
  store.items.p2 = [theory('d1', 'У двери')]
  backend()

  // when the tree is shown
  open([`${lessonPath}?item=d1`])
  const nav = await screen.findByRole('navigation', { name: ru.tree.label })
  await waitFor(() =>
    expect(
      within(nav)
        .getByRole('link', { name: longTitle })
        .getAttribute('aria-current'),
    ).toBe('true'),
  )

  // then «Лексика» is not marked and no text in the tree is English
  expect(
    within(nav)
      .getByRole('link', { name: 'Лексика' })
      .getAttribute('aria-current'),
  ).toBeNull()
  const words = [
    nav.textContent ?? '',
    ...Array.from(nav.querySelectorAll('[aria-label]')).map(
      (element) => element.getAttribute('aria-label') ?? '',
    ),
  ]
  for (const text of words) expect(text).not.toMatch(/[A-Za-z]/)
})

test('[web-content-structure/R19-S19] The marked link is named by its title only', async () => {
  // given a part whose title is near the wrap point, its item selected
  greetings()
  store.parts.l1 = [
    row('p1', 'Vocabulary', 1),
    row('p2', 'Dialogues at the door abc', 2),
    row('p3', 'Quiz', 3),
  ]
  backend()

  // when the tree marks it
  open([`${lessonPath}?item=d1`])
  await settled()
  const link = treeLink('Dialogues at the door abc')
  await waitFor(() => expect(link.getAttribute('aria-current')).toBe('true'))

  // then its name and text are its title only, and the bold copy is hidden
  expect(link.textContent).toBe('Dialogues at the door abc')
  const copy = link.querySelector('[data-label]')
  expect(copy?.getAttribute('aria-hidden')).toBe('true')
  expect(copy?.textContent).toBe('')
  // and an unmarked part of the current lesson has the same structure
  expect(treeLink('Quiz').textContent).toBe('Quiz')
})
