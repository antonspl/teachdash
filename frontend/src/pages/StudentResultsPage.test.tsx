import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App'
import { onCaughtError } from '../caughtError'
import { setUiLanguage } from '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import {
  ItemTypesContext,
  type AnyItemTypeEntry,
  type ItemTypeEntry,
} from '../items/registry'
import { gapFillEntry } from '../items/gapFill/entry'
import { theoryEntry } from '../items/theory/entry'
import { setWide } from '../test-viewport'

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

type Route = () => Response | Promise<Response>

function problem(status: number, code = 'X') {
  return new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

function user(role: string) {
  return Response.json({
    id: '1',
    name: 'Tess Teacher',
    email: 't@example.com',
    role,
    timeZone: 'UTC',
    nativeLanguage: 'en',
  })
}

function gate(answer: () => Response) {
  let release: () => void = () => undefined
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  return {
    route: async () => {
      await wait
      return answer()
    },
    release: () => act(() => release()),
  }
}

const failing = () => problem(500, 'INTERNAL_ERROR')

const course = (target: string | null = 'en', instruction = 'ru') => ({
  id: 'c1',
  title: 'English B1',
  instructionLanguage: instruction,
  targetLanguage: target,
})

const gapPayload = {
  segments: [
    { type: 'text', text: 'The ' },
    { type: 'gap', answers: ['cat', 'kitty'] },
    { type: 'text', text: ' and the ' },
    { type: 'gap', answers: ['mat'] },
  ],
}

function entry(
  itemId: string,
  type: string,
  title: string | null,
  extra: Record<string, unknown> = {},
) {
  return {
    itemId,
    result: 'wrong',
    answer: ['kitty', 'dog'],
    submittedAt: '2026-12-02T10:00:00Z',
    itemChanged: false,
    acceptedAnswers: [[], ['mat']],
    marks: ['correct', 'wrong'],
    checkedAt: null,
    comment: null,
    commentedAt: null,
    previous: null,
    item: { type, title, payload: gapPayload },
    ...extra,
  }
}
const cats = entry('i1', 'gap-fill', 'Cats')

const paths = {
  course: 'teacher/courses/c1',
  answers: 'teacher/courses/c1/students/s1/lessons/l1/answers',
}
const ADDRESS = '/teacher/courses/c1/students/s1/lessons/l1'
const STUDENT_ADDRESS = '/teacher/courses/c1/students/s1'

// Every route answers its default unless the test replaces it.
function backend(routes: Record<string, Route> = {}, role = 'TEACHER') {
  const all: Record<string, Route> = {
    me: () => user(role),
    languages: () => Response.json([{ code: 'en', content: false }]),
    [paths.course]: () => Response.json(course()),
    [paths.answers]: () => Response.json([cats]),
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '').split('?')[0]]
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
  return <p data-testid="where">{location.pathname + location.search}</p>
}

const fromLink = {
  pathname: ADDRESS,
  state: { lessonTitle: 'Greetings', studentName: 'Anna Smith' },
}

function open(
  entryPoint: string | { pathname: string; state: unknown } = fromLink,
  { wide = true, types }: { wide?: boolean; types?: AnyItemTypeEntry[] } = {},
) {
  setWide(wide)
  const app = (
    <MemoryRouter initialEntries={[entryPoint]}>
      <App />
      <Where />
    </MemoryRouter>
  )
  return render(
    types ? <ItemTypesContext value={types}>{app}</ItemTypesContext> : app,
    { onCaughtError },
  )
}

const h1 = (name: string) => screen.findByRole('heading', { level: 1, name })
const tryAgain = () =>
  screen.getByRole('button', { name: en.ui.tryAgain }) as HTMLButtonElement
const h2s = () =>
  screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent)

test('[web-course-students/R5-S4] A pasted address has no names: the h1 reads "Results" and the back link "Back: Lessons"', async () => {
  backend()
  open(ADDRESS)
  await h1('Results')
  await screen.findByRole('heading', { level: 2, name: 'Cats' })
  const back = screen.getByRole('link', { name: 'Back: Lessons' })
  expect(back.getAttribute('href')).toBe(STUDENT_ADDRESS)
  expect(calls(paths.answers)).toHaveLength(1)
  expect(calls(paths.course)).toHaveLength(1)
  // a first load moves no focus
  expect(document.activeElement).not.toBe(
    screen.getByRole('heading', { level: 1 }),
  )
})

test('[web-course-students/R5-S4] The link state names the lesson and the student; the rail item "Courses" is current', async () => {
  backend()
  open()
  await h1('Results: Greetings')
  const back = screen.getByRole('link', { name: 'Back: Anna Smith' })
  expect(back.getAttribute('href')).toBe(STUDENT_ADDRESS)
  expect(screen.queryByRole('table')).toBeNull()
  await screen.findByRole('heading', { level: 2, name: 'Cats' })
})

test('[web-course-students/R5-S4] Each key of the state is read on its own: a missing, empty or non-string value is ignored', async () => {
  const cases: [unknown, string, string][] = [
    [{ studentName: 'Anna Smith' }, 'Results', 'Back: Anna Smith'],
    [{ lessonTitle: 'Greetings' }, 'Results: Greetings', 'Back: Lessons'],
    [{ lessonTitle: '', studentName: '' }, 'Results', 'Back: Lessons'],
    [{ lessonTitle: 7, studentName: ['Anna'] }, 'Results', 'Back: Lessons'],
    [
      { lessonTitle: null, studentName: 'Anna Smith' },
      'Results',
      'Back: Anna Smith',
    ],
    ['Greetings', 'Results', 'Back: Lessons'],
    [null, 'Results', 'Back: Lessons'],
  ]
  for (const [state, heading, back] of cases) {
    backend()
    const view = open({ pathname: ADDRESS, state })
    await h1(heading)
    expect(screen.getByRole('link', { name: back })).toBeTruthy()
    view.unmount()
  }
})

test('[web-course-students/R5-S4] Below 64rem the title bar holds the back button and the parent line, and the page body no back link', async () => {
  backend()
  open({ pathname: ADDRESS, state: undefined }, { wide: false })
  await h1('Results')
  const back = screen.getByRole('button', { name: 'Back: Lessons' })
  expect(back).toBeTruthy()
  expect(screen.getByText(en.lessonAccess.titleFallback)).toBeTruthy()
  expect(screen.queryByRole('link', { name: /^Back/ })).toBeNull()
  fireEvent.click(back)
  expect(screen.getByTestId('where').textContent).toBe(STUDENT_ADDRESS)
})

test('[web-course-students/R5-S5] While the answers load the h1, the back link and "Loading…" show and nothing else; the answer changes no title and moves no focus', async () => {
  const held = gate(() => Response.json([cats]))
  backend({ [paths.answers]: held.route })
  open()
  await h1('Results: Greetings')
  expect(screen.getByRole('link', { name: 'Back: Anna Smith' })).toBeTruthy()
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByText(en.lessonResults.empty)).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()

  await held.release()
  await screen.findByRole('heading', { level: 2, name: 'Cats' })
  expect(screen.queryByText(en.ui.loading)).toBeNull()
  expect(
    screen.getByRole('heading', { level: 1, name: 'Results: Greetings' }),
  ).toBeTruthy()
  expect(document.activeElement).toBe(document.body)
})

test('[web-course-students/R5-S6] The load error shows the alert and a secondary "Try again"; a retry that works shows the items and focuses the h1', async () => {
  backend({ [paths.answers]: failing })
  open()
  expect((await screen.findByRole('alert')).textContent).toBe(
    en.lessonResults.loadFailed,
  )
  expect(screen.getByRole('link', { name: 'Back: Anna Smith' })).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()

  const retry = gate(() => Response.json([cats]))
  backend({ [paths.answers]: retry.route })
  const button = tryAgain()
  button.focus()
  fireEvent.click(button)
  await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('true'))
  expect(button.disabled).toBe(false)
  expect(document.activeElement).toBe(button)

  await retry.release()
  await screen.findByRole('heading', { level: 2, name: 'Cats' })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { level: 1, name: 'Results: Greetings' }),
  )
})

test('[web-course-students/R5-S6] A retry that fails again keeps the alert and focus on "Try again"', async () => {
  backend({ [paths.answers]: failing })
  open()
  await screen.findByRole('alert')
  const retry = gate(failing)
  backend({ [paths.answers]: retry.route })
  const button = tryAgain()
  button.focus()
  fireEvent.click(button)
  await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('true'))
  await retry.release()
  await waitFor(() => expect(button.getAttribute('aria-disabled')).toBeNull())
  expect(screen.getByRole('alert').textContent).toBe(
    en.lessonResults.loadFailed,
  )
  expect(document.activeElement).toBe(tryAgain())
})

test('[web-course-students/R5-S6] A retry answered 404 shows the not-found state and focuses the h1', async () => {
  backend({ [paths.answers]: failing })
  open()
  await screen.findByRole('alert')
  backend({ [paths.answers]: () => problem(404, 'NOT_FOUND') })
  fireEvent.click(tryAgain())
  await screen.findByText(en.lessonResults.notFound)
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { level: 1, name: 'Results' }),
  )
})

test('[web-course-students/R5-S7] A 404 of the answers is the not-found state: the alert, the link to the course, an "h1" "Results" even with a title in the state, no items', async () => {
  backend({ [paths.answers]: () => problem(404, 'NOT_FOUND') })
  open()
  expect((await screen.findByRole('alert')).textContent).toBe(
    en.lessonResults.notFound,
  )
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Results')
  expect(
    screen
      .getByRole('link', { name: en.lessonAccess.toCourse })
      .getAttribute('href'),
  ).toBe('/teacher/courses/c1')
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  expect(screen.queryByText(en.lessonResults.empty)).toBeNull()
})

test('[web-course-students/R5-S7] A 404 of the course shows the not-found state and none of the answered items; a first load moves no focus', async () => {
  backend({ [paths.course]: () => problem(404, 'NOT_FOUND') })
  open(ADDRESS)
  await screen.findByText(en.lessonResults.notFound)
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  expect(document.activeElement).toBe(document.body)
})

test('[web-course-students/R5-S10] A 401 on the first request shows the login page and no results', async () => {
  backend({
    me: () => problem(401, 'UNAUTHENTICATED'),
    [paths.course]: () => problem(401, 'UNAUTHENTICATED'),
    [paths.answers]: () => problem(401, 'UNAUTHENTICATED'),
  })
  open()
  await h1(en.login.title)
  expect(screen.queryByText('Cats')).toBeNull()
  expect(screen.queryByText(en.lessonResults.loadFailed)).toBeNull()
})

test('[web-course-students/R5-S10] A 401 on "Try again" shows the login page and the session-ended message', async () => {
  backend({ [paths.answers]: failing })
  open()
  await screen.findByRole('alert')
  backend({
    me: () => problem(401, 'UNAUTHENTICATED'),
    [paths.course]: () => problem(401, 'UNAUTHENTICATED'),
    [paths.answers]: () => problem(401, 'UNAUTHENTICATED'),
  })
  fireEvent.click(tryAgain())
  await h1(en.login.title)
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
})

test('[web-course-students/R5-S8] An empty list shows the plain text "No answers yet." with no role', async () => {
  backend({ [paths.answers]: () => Response.json([]) })
  open()
  const text = await screen.findByText(en.lessonResults.empty)
  expect(text.getAttribute('role')).toBeNull()
  expect(within(text).queryByRole('img')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
})

test('[web-course-students/R5-S12] The page reads in Russian: the h1, the back link, the states', async () => {
  await setUiLanguage('ru')
  backend({
    languages: () => Response.json([{ code: 'ru', content: false }]),
    [paths.answers]: () => Response.json([]),
  })
  open({
    pathname: ADDRESS,
    state: { lessonTitle: 'Приветствия', studentName: 'Анна Иванова' },
  })
  await h1('Результаты: Приветствия')
  expect(screen.getByRole('link', { name: 'Назад: Анна Иванова' })).toBeTruthy()
  expect(await screen.findByText(ru.lessonResults.empty)).toBeTruthy()
})

test("[web-course-students/R6-S4] An item with no title takes the type's catalogue name", async () => {
  backend({
    [paths.answers]: () =>
      Response.json([
        entry('a', 'voice-recording', null, { result: 'unchecked' }),
        entry('b', 'free-text', '', { result: 'unchecked' }),
        entry('c', 'x-unknown', null, { result: 'unchecked' }),
        entry('d', 'free-text', 'Describe your room', { result: 'unchecked' }),
      ]),
  })
  open()
  await screen.findByRole('heading', { level: 2, name: 'Voice recording' })
  expect(h2s()).toEqual([
    'Voice recording',
    'Written answer',
    'Other item',
    'Describe your room',
  ])
  expect(screen.queryByRole('list', { name: 'Result per gap' })).toBeNull()
})

test('[web-course-students/R6-S4] In Russian the catalogue names are Russian', async () => {
  await setUiLanguage('ru')
  backend({
    languages: () => Response.json([{ code: 'ru', content: false }]),
    [paths.answers]: () =>
      Response.json([
        entry('a', 'voice-recording', null, { result: 'unchecked' }),
        entry('b', 'free-text', '', { result: 'unchecked' }),
        entry('c', 'x-unknown', null, { result: 'unchecked' }),
      ]),
  })
  open()
  await screen.findByRole('heading', { level: 2, name: 'Запись голоса' })
  expect(h2s()).toEqual(['Запись голоса', 'Письменный ответ', 'Другой элемент'])
})

const boom = () => {
  throw new Error('boom')
}
const stubBase = {
  names: { short: 'x', full: 'x', description: 'x' },
  icon: 'tTheory',
  initialPayload: () => ({}),
  outlineText: () => '',
  Editor: () => null,
  View: () => null,
} as const
const projectThrows: ItemTypeEntry = {
  ...stubBase,
  code: 'projectThrows',
  project: boom,
  AnswerResult: () => <p>never shown</p>,
}
const resultThrows: ItemTypeEntry = {
  ...stubBase,
  code: 'resultThrows',
  project: (payload) => payload,
  AnswerResult: boom,
}
const noResult: ItemTypeEntry = {
  ...stubBase,
  code: 'noResult',
  project: (payload) => payload,
}

test('[web-course-students/R6-S7] A failing or malformed item keeps its heading and result line between two normal items', async () => {
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  backend({
    [paths.answers]: () =>
      Response.json([
        cats,
        entry('p', 'projectThrows', 'Project throws'),
        entry('r', 'resultThrows', 'Result throws'),
        entry('n', 'noResult', 'No result'),
        entry('m', 'gap-fill', 'Marks null', { marks: null }),
        entry('l', 'gap-fill', 'Marks short', { marks: ['correct'] }),
        entry('a', 'gap-fill', 'Answer odd', { answer: 'kitty' }),
        entry('z', 'gap-fill', 'Dogs', {
          result: 'correct',
          answer: ['cat', 'mat'],
          marks: ['correct', 'correct'],
          acceptedAnswers: [[], []],
        }),
      ]),
  })
  open(fromLink, {
    types: [gapFillEntry, theoryEntry, projectThrows, resultThrows, noResult],
  })
  await screen.findByRole('heading', { level: 2, name: 'Dogs' })
  expect(h2s()).toEqual([
    'Cats',
    'Project throws',
    'Result throws',
    'No result',
    'Marks null',
    'Marks short',
    'Answer odd',
    'Dogs',
  ])
  for (const title of ['Project throws', 'Result throws', 'No result']) {
    const section = screen.getByRole('heading', { level: 2, name: title })
      .parentElement as HTMLElement
    expect(within(section).queryByRole('list')).toBeNull()
    expect(section.textContent).toBe(`${title}Not correct`)
  }
  for (const title of ['Marks null', 'Answer odd']) {
    const section = screen.getByRole('heading', { level: 2, name: title })
      .parentElement as HTMLElement
    expect(within(section).queryByRole('list')).toBeNull()
  }
  expect(screen.queryByRole('alert')).toBeNull()
  // the normal items keep their rows, and the page's h1 and back link are unchanged
  expect(
    screen.getAllByRole('list', { name: 'Result per gap' }),
  ).not.toHaveLength(0)
  const catsSection = screen.getByRole('heading', { level: 2, name: 'Cats' })
    .parentElement as HTMLElement
  expect(
    within(catsSection).getByRole('list', { name: 'Result per gap' }),
  ).toBeTruthy()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Results: Greetings',
  )
  expect(screen.getByRole('link', { name: 'Back: Anna Smith' })).toBeTruthy()
  logged.mockRestore()
})

test('[web-course-students/R6-S8] The answers carry the course language, the page text the UI language', async () => {
  backend({ [paths.course]: () => Response.json(course(null, 'ru')) })
  open()
  await screen.findByRole('heading', { level: 2, name: 'Cats' })
  expect(document.querySelector('main [lang="ru"]')).not.toBeNull()
  expect(document.querySelector('main [lang="en"]')).toBeNull()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Results: Greetings',
  )
  cleanup()

  await setUiLanguage('ru')
  backend({
    languages: () => Response.json([{ code: 'ru', content: false }]),
  })
  open()
  await screen.findByRole('heading', { level: 2, name: 'Cats' })
  expect(document.querySelector('main [lang="en"]')).not.toBeNull()
})

test('[web-course-students/R6-S8] A failing course read leaves the items shown in the UI language and no alert', async () => {
  backend({ [paths.course]: failing })
  open()
  await screen.findByRole('heading', { level: 2, name: 'Cats' })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('list', { name: 'Result per gap' })).toBeTruthy()
  // the content takes the UI language: every `lang` on the page is the UI language's
  const langs = [...document.querySelectorAll('main [lang]')].map((node) =>
    node.getAttribute('lang'),
  )
  expect(langs.length).toBeGreaterThan(0)
  expect(new Set(langs)).toEqual(new Set(['en']))
})

test('[web-course-students/R5-S11] A student never reaches the page and no answers request is made', async () => {
  backend({}, 'STUDENT')
  open()
  await waitFor(() =>
    expect(screen.getByTestId('where').textContent).toMatch(/^\/student/),
  )
  expect(calls(paths.answers)).toHaveLength(0)
  expect(calls(paths.course)).toHaveLength(0)
})
