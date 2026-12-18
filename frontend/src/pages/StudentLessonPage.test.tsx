import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App'
import { onCaughtError } from '../caughtError'
import { setUiLanguage } from '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
} from '../items/registry'
import { theoryEntry } from '../items/theory/entry'
import { setWide } from '../test-viewport'
import { waitForFocus } from '../test-focus'

// jsdom has no layout: the menu's placement would find its opener off screen.
vi.mock('../ui/overlayPosition', async (importActual) => ({
  ...(await importActual<typeof import('../ui/overlayPosition')>()),
  watchOverlayPosition: () => () => {},
}))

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

type Handler = () => Promise<Response> | Response

function problem(status: number, code: string) {
  return new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

function user(role: string) {
  return Response.json({
    id: '1',
    name: 'Sam Student',
    email: 's@example.com',
    role,
    timeZone: 'UTC',
    nativeLanguage: 'en',
  })
}

function pending() {
  let finish!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    finish = resolve
  })
  return { promise, finish }
}

const failing = () => problem(500, 'INTERNAL_ERROR')

const theoryItem = {
  id: 'i1',
  type: 'theory',
  title: 'Hello',
  content: { text: 'Say **hello**.' },
}
const gapContent = (gaps: number) => ({
  segments: [
    { type: 'text', text: 'I have a ' },
    ...Array.from({ length: gaps }, () => ({ type: 'gap' })),
    { type: 'text', text: '.' },
  ],
})
const lessonBody = {
  id: '5',
  title: 'Greetings',
  parts: [
    {
      id: 'p1',
      title: 'Warm-up',
      items: [
        theoryItem,
        { id: 'i2', type: 'gap-fill', title: null, content: gapContent(1) },
      ],
    },
    {
      id: 'p2',
      title: 'Practice',
      items: [
        {
          id: 'i3',
          type: 'gap-fill',
          title: 'Colours',
          content: gapContent(2),
        },
      ],
    },
  ],
}
const lesson = () => Response.json(lessonBody)
const answers = () => Response.json([])
const courses = () =>
  Response.json([
    {
      id: '11',
      title: 'English B1',
      instructionLanguage: 'ru',
      targetLanguage: 'en',
    },
  ])

const LESSON = 'student/courses/11/lessons/5'
const ANSWERS = `${LESSON}/answers`
const COURSE_LINK = '/student/courses/11'

// Answers each API path; anything else is a 401 problem.
function backend(
  lessonHandler: Handler = lesson,
  routes: Record<string, Handler> = {},
  role = 'STUDENT',
) {
  const all: Record<string, Handler> = {
    me: () => user(role),
    languages: () => Response.json([{ code: 'en', content: false }]),
    'student/courses': courses,
    [LESSON]: lessonHandler,
    [ANSWERS]: answers,
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[url.replace('/api/', '').split('?')[0]]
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
  return <p data-testid="where">{location.pathname}</p>
}

const fromLink = {
  pathname: `${COURSE_LINK}/lessons/5`,
  state: { title: 'Greetings', courseTitle: 'English B1' },
}

function open(
  entry: string | { pathname: string; state: unknown } = fromLink,
  { wide = true, types }: { wide?: boolean; types?: AnyItemTypeEntry[] } = {},
) {
  setWide(wide)
  const app = (
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <Where />
    </MemoryRouter>
  )
  return render(
    types ? <ItemTypesContext value={types}>{app}</ItemTypesContext> : app,
    { onCaughtError },
  )
}

// A plain object is shown with JSON.stringify (String gives `[object Object]`); a value
// JSON cannot serialise (a cycle) falls back to String.
function stringify(value: object) {
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

// Everything a console spy was given, with the message and stack of an Error (JSON.stringify
// would show an Error as `{}`).
function consoleText(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls
    .flat()
    .map((arg) =>
      arg instanceof Error
        ? `${arg}${arg.message}${arg.stack}`
        : typeof arg === 'object' && arg !== null
          ? stringify(arg)
          : String(arg),
    )
    .join('\n')
}

const direct = `${COURSE_LINK}/lessons/5`
const h1 = (name: string) => screen.findByRole('heading', { level: 1, name })
const tryAgain = () =>
  screen.getByRole('button', { name: en.ui.tryAgain }) as HTMLButtonElement

test('[web-student-content/R3-S1] The lesson is shown in order through the registry views', async () => {
  // given
  backend()

  // when
  open()

  // then the h1 and the sections in the response's order
  await h1('Greetings')
  await screen.findByText('Warm-up')
  const headings = screen
    .getAllByRole('heading')
    .map((heading) => [heading.tagName, heading.textContent])
  expect(headings).toEqual([
    ['H1', 'Greetings'],
    ['H2', 'Warm-up'],
    ['H3', 'Hello'],
    ['H2', 'Practice'],
    ['H3', 'Colours'],
  ])

  // and the registry views: Markdown, one input, two inputs
  expect(screen.getByText('hello').tagName).toBe('STRONG')
  const inputs = screen.getAllByRole('textbox')
  expect(inputs.map((input) => input.getAttribute('aria-label'))).toEqual([
    'Gap 1',
    'Gap 1',
    'Gap 2',
  ])

  // and one request of each, no accepted answer on the page
  expect(calls(LESSON)).toHaveLength(1)
  expect(calls(ANSWERS)).toHaveLength(1)
  expect(calls('student/courses')).toHaveLength(1)
  expect(screen.queryByText(/acceptedAnswers/)).toBeNull()
})

test('[web-student-content/R3-S2] An untitled item, an empty part and an empty lesson', async () => {
  for (const language of ['en', 'ru'] as const) {
    // given a part with no item and an item with a null title
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    backend(() =>
      Response.json({
        id: '5',
        title: 'Greetings',
        parts: [
          { id: 'p1', title: 'Empty part', items: [] },
          {
            id: 'p2',
            title: 'Full part',
            items: [{ ...theoryItem, title: null }],
          },
        ],
      }),
    )

    // when
    const view = open()

    // then
    await screen.findByText(copy.studentLesson.partEmpty)
    expect(
      screen.getByRole('heading', { level: 2, name: 'Empty part' }),
    ).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
    view.unmount()
    fetchMock.mockReset()

    // and a lesson with no part
    backend(() => Response.json({ id: '5', title: 'Greetings', parts: [] }))
    open()
    await screen.findByText(copy.studentLesson.empty)
    expect(screen.queryByRole('list')).toBeNull()
    expect(within(screen.getByRole('main')).queryByRole('button')).toBeNull()
    cleanup()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R3-S3] An item of an unregistered type is a muted line', async () => {
  // given
  backend(() =>
    Response.json({
      id: '5',
      title: 'Greetings',
      parts: [
        {
          id: 'p1',
          title: 'Part',
          items: [
            { id: 'a', type: 'unregistered-type', title: 'Odd', content: {} },
            {
              id: 'b',
              type: 'theory',
              title: 'Plain',
              content: { text: 'Hi' },
            },
          ],
        },
      ],
    }),
  )

  // when
  open()

  // then the unregistered item has its title and the line, no button
  await screen.findByRole('heading', { level: 3, name: 'Odd' })
  expect(screen.getByText(en.studentLesson.unsupported)).toBeTruthy()
  expect(screen.queryByRole('button', { name: /send/i })).toBeNull()

  // and the item after it is shown as usual, through its View with no send button
  expect(screen.getByText('Hi')).toBeTruthy()
  expect(theoryEntry.AnswerResult).toBeUndefined()
  expect(screen.getAllByText(en.studentLesson.unsupported)).toHaveLength(1)
})

test('[web-student-content/R3-S4] A view that throws does not take the page down', async () => {
  // given a registry with a View that throws and the working theory entry
  const boom = 'a secret student text'
  const throwing = {
    ...theoryEntry,
    code: 'boom',
    View: () => {
      throw new Error('broken view')
    },
  } as AnyItemTypeEntry
  backend(() =>
    Response.json({
      id: '5',
      title: 'Greetings',
      parts: [
        {
          id: 'p1',
          title: 'Part',
          items: [
            { id: 'a', type: 'boom', title: 'Broken', content: { text: boom } },
            { id: 'b', type: 'theory', title: 'Fine', content: { text: 'Hi' } },
          ],
        },
      ],
    }),
  )
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

  // when
  open(fromLink, { types: [...ITEM_TYPES, throwing] })

  // then the broken item has its title and the line, the other is shown, h1 and back stay
  await screen.findByRole('heading', { level: 3, name: 'Broken' })
  expect(screen.getByText(en.studentLesson.unsupported)).toBeTruthy()
  expect(screen.getByText('Hi')).toBeTruthy()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Greetings',
  )
  expect(
    screen.getByRole('link', {
      name: en.studentLesson.back.replace('{{course}}', 'English B1'),
    }),
  ).toBeTruthy()

  // and nothing of the item content is written to the console
  expect(consoleText(logged)).not.toContain(boom)
  logged.mockRestore()
})

test('[web-student-content/R3-S5] The content language is the course target language, else its instruction language', async () => {
  for (const [target, expected] of [
    ['en', 'en'],
    [null, 'ru'],
  ] as const) {
    // given
    backend(lesson, {
      'student/courses': () =>
        Response.json([
          {
            id: '11',
            title: 'English B1',
            instructionLanguage: 'ru',
            targetLanguage: target,
          },
        ]),
    })

    // when
    const view = open(direct)

    // then the content carries the course language, the page text the UI language
    await screen.findByText('Warm-up')
    await waitFor(() =>
      expect(screen.getAllByRole('textbox')[0].getAttribute('lang')).toBe(
        expected,
      ),
    )
    expect(
      screen.getByText('hello').closest('[lang]')!.getAttribute('lang'),
    ).toBe(expected)
    // and so does the gap-fill text, while its Send button stays in the UI language
    for (const text of screen.getAllByText(/I have a/)) {
      expect(text.closest('[lang]')!.getAttribute('lang')).toBe(expected)
    }
    expect(
      screen
        .getAllByRole('button', { name: en.studentLesson.send })[0]
        .closest('[lang]')
        ?.getAttribute('lang') ?? 'en',
    ).toBe('en')
    expect(
      screen.getByText('Warm-up').closest('[lang]')?.getAttribute('lang') ??
        'en',
    ).toBe('en')
    // and the course title and the languages come from one request
    expect(calls('student/courses')).toHaveLength(1)
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R3-S6] A slow or failing courses lookup never blocks the page', async () => {
  // given the lookup is held
  const held = pending()
  backend(lesson, { 'student/courses': () => held.promise })

  // when the page is opened directly
  open(direct)

  // then the lesson shows at once with the UI language and the fallback back label
  await screen.findByText('Warm-up')
  expect(screen.getAllByRole('textbox')[0].getAttribute('lang')).toBe('en')
  expect(
    screen.getByRole('link', {
      name: en.studentLesson.back.replace(
        '{{course}}',
        en.lessons.pageTitleFallback,
      ),
    }),
  ).toBeTruthy()

  // when the lookup answers the page updates
  held.finish(courses())
  await screen.findByRole('link', { name: 'Back: English B1' })
  await waitFor(() =>
    expect(screen.getAllByRole('textbox')[0].getAttribute('lang')).toBe('en'),
  )
  cleanup()
  fetchMock.mockReset()

  // and a failing lookup and one without the course add nothing and show no message
  for (const lookup of [failing, () => Response.json([])]) {
    backend(lesson, { 'student/courses': lookup })
    const view = open(direct)
    await screen.findByText('Warm-up')
    await waitFor(() => expect(calls('student/courses')).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('link', { name: 'Back: Course' })).toBeTruthy()
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R3-S7] The back link, the title bar and the title', async () => {
  // given the open from the link, wide
  backend()
  let view = open()

  // then a back link above the h1, no title-bar button, the h1 from the state at once
  await screen.findByText('Warm-up')
  const back = screen.getByRole('link', { name: 'Back: English B1' })
  expect(back.getAttribute('href')).toBe(COURSE_LINK)
  expect(
    back.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(document.querySelector('[data-frame-back]')).toBeNull()
  expect(
    document.querySelector('[aria-current="page"]')?.textContent,
  ).toContain(en.rail.home)
  view.unmount()
  fetchMock.mockReset()

  // and narrow: the title bar's button and the parent line, no wide link
  backend()
  view = open(fromLink, { wide: false })
  await screen.findByText('Warm-up')
  expect(screen.queryByRole('link', { name: /^Back/ })).toBeNull()
  const button = document.querySelector<HTMLButtonElement>('[data-frame-back]')!
  expect(button.getAttribute('aria-label')).toBe('Back: English B1')
  expect(screen.getByText('English B1', { selector: 'p' })).toBeTruthy()
  fireEvent.click(button)
  await waitFor(() =>
    expect(screen.getByTestId('where').textContent).toBe(COURSE_LINK),
  )
  view.unmount()
  fetchMock.mockReset()

  // and opened directly: the h1 is "Lesson" while loading, then the response title
  const held = pending()
  backend(() => held.promise)
  open(direct)
  await h1(en.parts.pageTitleFallback)
  held.finish(lesson())
  await h1('Greetings')
  await screen.findByRole('link', { name: 'Back: English B1' })

  // and a state without a non-empty string title is ignored
  cleanup()
  fetchMock.mockReset()
  backend()
  open({ pathname: direct, state: { title: '', courseTitle: 5 } })
  await h1('Greetings')
  await screen.findByRole('link', { name: 'Back: English B1' })
})

test('[web-student-content/R3-S8] The page waits for the lesson and the answers', async () => {
  for (const held of ['lesson', 'answers'] as const) {
    // given one response held
    const wait = pending()
    backend(held === 'lesson' ? () => wait.promise : lesson, {
      [ANSWERS]: held === 'answers' ? () => wait.promise : answers,
    })

    // when
    const view = open()

    // then the title and the loading text, nothing else
    await h1('Greetings')
    await screen.findByText(en.ui.loading)
    await waitFor(() => expect(calls(ANSWERS)).toHaveLength(1))
    expect(screen.queryByText('Warm-up')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByText(en.studentLesson.empty)).toBeNull()
    expect(screen.queryByText(en.studentLesson.notFound)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()

    // when both have answered
    wait.finish(held === 'lesson' ? lesson() : answers())

    // then the lesson shows
    await screen.findByText('Warm-up')
    expect(screen.queryByText(en.ui.loading)).toBeNull()
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R3-S9] A closed or unknown lesson is not available', async () => {
  for (const language of ['en', 'ru'] as const) {
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    for (const which of ['lesson', 'answers'] as const) {
      // given a 404 of one of the two requests
      backend(which === 'lesson' ? () => problem(404, 'NOT_FOUND') : lesson, {
        [ANSWERS]:
          which === 'answers' ? () => problem(404, 'NOT_FOUND') : answers,
      })

      // when, with a title in the state
      const view = open()

      // then
      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toBe(copy.studentLesson.notFound)
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: copy.parts.pageTitleFallback,
        }),
      ).toBeTruthy()
      expect(screen.queryByText('Greetings')).toBeNull()
      expect(
        screen
          .getByRole('link', { name: copy.studentLesson.toCourse })
          .getAttribute('href'),
      ).toBe(COURSE_LINK)
      expect(screen.queryByText('Warm-up')).toBeNull()
      view.unmount()
      fetchMock.mockReset()
    }
  }

  // and a retry that answers 404 shows the same state with focus on the h1
  await setUiLanguage('en')
  backend(failing)
  open()
  await screen.findByText(en.studentLesson.loadFailed)
  backend(() => problem(404, 'NOT_FOUND'))
  fireEvent.click(tryAgain())
  await screen.findByText(en.studentLesson.notFound)
  await waitForFocus(() =>
    screen.getByRole('heading', { level: 1, name: en.parts.pageTitleFallback }),
  )
})

test('[web-student-content/R3-S10] The lesson fails to load and Try again works', async () => {
  for (const failure of [failing, () => Response.json('not a lesson')]) {
    // given a failed first load
    backend(failure)
    const view = open()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(en.studentLesson.loadFailed)
    expect(screen.queryByText('Warm-up')).toBeNull()
    expect(tryAgain().className).toContain('secondary')

    // when the retry is pending
    const held = pending()
    backend(() => held.promise)
    tryAgain().focus()
    fireEvent.click(tryAgain())

    // then the button keeps its label and focus, is aria-disabled, and sends no second request
    await waitFor(() =>
      expect(tryAgain().getAttribute('aria-disabled')).toBe('true'),
    )
    expect(tryAgain().disabled).toBe(false)
    expect(document.activeElement).toBe(tryAgain())
    const sent = calls(LESSON).length
    fireEvent.click(tryAgain())
    expect(calls(LESSON)).toHaveLength(sent)

    // when the retry fails, focus stays on the button and the alert stays
    held.finish(failing())
    await waitFor(() =>
      expect(tryAgain().getAttribute('aria-disabled')).toBeNull(),
    )
    expect(document.activeElement).toBe(tryAgain())
    expect(screen.getByRole('alert')).toBeTruthy()

    // when the next retry works, the lesson shows and the h1 has focus
    backend()
    fireEvent.click(tryAgain())
    await screen.findByText('Warm-up')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    )
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R3-S11] The reading area is white and holds one centred column of the reading width', () => {
  // the numbers at 1280 and 1920 are measured in the browser (studentLesson.spec.ts)
  const css = readFileSync(
    join(import.meta.dirname, '../ui/Page.module.css'),
    'utf8',
  )
  const lesson = /\n\.lesson \{([^}]*)\}/.exec(css)![1]
  expect(lesson).toContain('background: var(--color-surface)')
  expect(lesson).toContain('var(--reading-width)')
})

test('[web-student-content/R3-S13] Only a student reaches the page, and a session end is handled', async () => {
  for (const [role, landing] of [
    ['ADMIN', en.rail.teachers],
    ['TEACHER', en.rail.courses],
  ] as const) {
    backend(lesson, {}, role)
    const view = open()
    await screen.findByRole('heading', { level: 1, name: landing })
    expect(calls(LESSON)).toHaveLength(0)
    view.unmount()
    fetchMock.mockReset()
  }

  // a signed-out visitor goes to the login page
  backend(lesson, { me: () => problem(401, 'UNAUTHENTICATED') })
  const visitor = open()
  await screen.findByRole('heading', { level: 1, name: en.login.title })
  expect(calls(LESSON)).toHaveLength(0)
  visitor.unmount()

  // the student's 401 on Try again shows the login page and its message
  backend(failing)
  open()
  await screen.findByRole('alert')
  backend(() => problem(401, 'UNAUTHENTICATED'), {
    me: () => problem(401, 'UNAUTHENTICATED'),
  })
  fireEvent.click(tryAgain())
  await screen.findByRole('heading', { level: 1, name: en.login.title })
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
})

test('[web-student-content/R3-S14] An answers entry of an item that is not in the lesson is ignored', async () => {
  // given an entry of an item of the lesson and one of an item that is in no part
  backend(
    () =>
      Response.json({
        id: '5',
        title: 'Greetings',
        parts: [
          {
            id: 'p1',
            title: 'Part',
            items: [
              theoryItem,
              'not an item',
              { id: 'x', type: 'unregistered-type', title: 'Odd' },
            ],
          },
        ],
      }),
    {
      [ANSWERS]: () =>
        Response.json([
          { itemId: 'i1', result: 'correct', answer: ['a'] },
          { itemId: 'nowhere', result: 'wrong', answer: ['b'] },
        ]),
    },
  )

  // when
  open()

  // then the page shows no error and nothing of the stray entry
  await screen.findByText('Part')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByText(en.studentLesson.result.wrong)).toBeNull()

  // and the items of an unknown shape are kept as unregistered items
  expect(screen.getByRole('heading', { level: 3, name: 'Odd' })).toBeTruthy()
  expect(screen.getAllByText(en.studentLesson.unsupported)).toHaveLength(2)
})

// --- The answer frame and the result block (tasks 4.1 and 4.3) ---

const PUT_I2 = `${LESSON}/items/i2/answer`
const PUT_I3 = `${LESSON}/items/i3/answer`

function entryOf(
  itemId: string,
  fields: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    itemId,
    result: 'wrong',
    answer: ['go'],
    submittedAt: '2026-01-01T00:00:00Z',
    itemChanged: false,
    marks: ['wrong'],
    acceptedAnswers: [['went']],
    ...fields,
  }
}

function puts() {
  return fetchMock.mock.calls.filter(
    (call) => (call[1] as RequestInit | undefined)?.method === 'PUT',
  )
}

const sendButtons = () =>
  screen.getAllByRole('button', { name: en.studentLesson.send })

// The gap-fill View reports its fitted answer in an effect after it mounts: let it settle.
async function ready() {
  await screen.findByText('Practice')
  await act(async () => {})
}

test('[web-student-content/R4-S1] An answerable item has a form with one Send button', async () => {
  // given a lesson of a theory item, two gap-fill items and an unregistered item
  backend(() =>
    Response.json({
      ...lessonBody,
      parts: [
        {
          ...lessonBody.parts[0],
          items: [
            ...lessonBody.parts[0].items,
            { id: 'u', type: 'odd', title: 'Odd', content: null },
          ],
        },
        lessonBody.parts[1],
      ],
    }),
  )

  // when
  const { container } = open()
  await ready()

  // then each gap-fill item is a form with its inputs, one submit button and a live region
  const forms = container.querySelectorAll('form')
  expect(forms).toHaveLength(2)
  for (const form of forms) {
    const buttons = within(form).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['Send'])
    expect((buttons[0] as HTMLButtonElement).type).toBe('submit')
    expect(within(form).getAllByRole('status')).toHaveLength(1)
    expect(within(form).getAllByRole('textbox').length).toBeGreaterThan(0)
  }

  // and the theory item and the unregistered item have none of it
  expect(sendButtons()).toHaveLength(2)
  expect(container.querySelectorAll('[role="status"]')).toHaveLength(2)
  const odd = screen.getByRole('heading', { level: 3, name: 'Odd' })
  expect(odd.parentElement?.querySelector('form, button')).toBeNull()
})

test('[web-student-content/R4-S1] The send button reads «Отправить» in Russian', async () => {
  // given
  await setUiLanguage('ru')
  backend()

  // when
  open()
  await ready()

  // then
  expect(
    screen.getAllByRole('button', { name: ru.studentLesson.send }),
  ).toHaveLength(2)
})

test('[web-student-content/R4-S3] Stored answers fill the inputs after a reload', async () => {
  // given a stored wrong answer of the two-gap item and none for the other
  backend(lesson, {
    [ANSWERS]: () =>
      Response.json([entryOf('i3', { answer: ['go', 'walk'], marks: null })]),
  })

  // when
  open()
  await ready()

  // then the first item's inputs hold the stored answer, the other is empty, no marker
  const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
  expect(inputs.map((input) => input.value)).toEqual(['', 'go', 'walk'])
  expect(screen.queryByText(/unsaved/i)).toBeNull()
  expect(calls(ANSWERS)).toHaveLength(1)
})

test('[web-student-content/R4-S3] An empty answers list gives empty inputs and no result', async () => {
  // given
  backend()

  // when
  open()
  await ready()

  // then
  const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
  expect(inputs.map((input) => input.value)).toEqual(['', '', ''])
  expect(screen.queryByText(en.studentLesson.result.wrong)).toBeNull()
  expect(calls(ANSWERS)).toHaveLength(1)
})

test('[web-student-content/R4-S4] Send sends the answer in gap order, blanks as empty strings', async () => {
  // given a two-gap item with "kitty" typed into "Gap 1" and "Gap 2" left empty
  backend(lesson, {
    [PUT_I3]: () => Response.json({ itemId: 'i3', result: 'wrong' }),
  })
  open()
  await ready()
  const inputs = screen.getAllByRole('textbox')
  fireEvent.change(inputs[1], { target: { value: 'kitty' } })

  // when
  fireEvent.click(sendButtons()[1])

  // then exactly one PUT with the default body, the text as typed
  await waitFor(() => expect(puts()).toHaveLength(1))
  expect(String(puts()[0][0])).toBe(`/api/${PUT_I3}`)
  expect(JSON.parse((puts()[0][1] as RequestInit).body as string)).toEqual({
    answer: ['kitty', ''],
  })
})

test('[web-student-content/R4-S4] The button is enabled with every gap empty and sends empty strings', async () => {
  // given
  backend(lesson, {
    [PUT_I3]: () => Response.json({ itemId: 'i3', result: 'wrong' }),
  })
  open()
  await ready()

  // when
  const button = sendButtons()[1] as HTMLButtonElement
  expect(button.disabled).toBe(false)
  fireEvent.click(button)

  // then nothing else is sent for another item
  await waitFor(() => expect(puts()).toHaveLength(1))
  expect(JSON.parse((puts()[0][1] as RequestInit).body as string)).toEqual({
    answer: ['', ''],
  })
  expect(calls(PUT_I2)).toHaveLength(0)
})

test('[web-student-content/R4-S5] The frame is busy until the answers are read again', async () => {
  // given the PUT held, and a stored result under the form
  const held = pending()
  backend(lesson, {
    [ANSWERS]: () => Response.json([entryOf('i3', { answer: ['a', 'b'] })]),
    [PUT_I3]: () => held.promise as unknown as Response,
  })
  const { container } = open()
  await ready()
  fireEvent.change(screen.getAllByRole('textbox')[1], {
    target: { value: 'x' },
  })

  // when the student sends and a second submit is dispatched in code
  fireEvent.click(sendButtons()[1])
  const form = container.querySelectorAll('form')[1]
  await waitFor(() => expect(screen.getByText('Sending…')).toBeTruthy())
  fireEvent.submit(form)

  // then the button is busy, natively disabled and the View is disabled
  const busy = screen.getByRole('button', {
    name: en.studentLesson.sending,
  }) as HTMLButtonElement
  expect(busy.disabled).toBe(true)
  expect(busy.getAttribute('aria-busy')).toBe('true')
  const inputs = within(form).getAllByRole('textbox') as HTMLInputElement[]
  expect(inputs.every((input) => input.disabled)).toBe(true)

  // and the old result block stays under aria-busy
  const block = within(form).getByText(en.studentLesson.result.wrong)
    .parentElement?.parentElement
  expect(block?.getAttribute('aria-busy')).toBe('true')

  // and only one PUT was sent
  expect(puts()).toHaveLength(1)
  held.finish(Response.json({ itemId: 'i3', result: 'wrong' }))
  await waitFor(() => expect(screen.queryByText('Sending…')).toBeNull())
})

test('[web-student-content/R4-S5] The frame stays busy through the re-read', async () => {
  // given the PUT answered and the re-read held
  const held = pending()
  let reads = 0
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      return reads === 1 ? Response.json([]) : (held.promise as never)
    },
    [PUT_I3]: () => Response.json({ itemId: 'i3', result: 'wrong' }),
  })
  open()
  await ready()

  // when
  fireEvent.click(sendButtons()[1])
  await waitFor(() => expect(reads).toBe(2))

  // then the button still reads "Sending…" until the re-read has answered
  expect(screen.getByText('Sending…')).toBeTruthy()
  held.finish(Response.json([entryOf('i3', { answer: ['', ''] })]))
  await waitFor(() => expect(screen.queryByText('Sending…')).toBeNull())
  expect(puts()).toHaveLength(1)
})

test('[web-student-content/R4-S6] Enter in a gap sends the form once, with no key handler', async () => {
  // given a form whose submit is the native one (jsdom does not turn Enter into a submit;
  // the real key is in the Playwright run)
  const held = pending()
  backend(lesson, { [PUT_I3]: () => held.promise as unknown as Response })
  const { container } = open()
  await ready()
  const form = container.querySelectorAll('form')[1]

  // when the form submits twice, as a second Enter would
  fireEvent.submit(form)
  fireEvent.submit(form)

  // then one PUT; the button and inputs carry no key handler of the frame
  await waitFor(() => expect(puts()).toHaveLength(1))
  const source = readFileSync(
    join(process.cwd(), 'src/ui/AnswerFrame.tsx'),
    'utf8',
  )
  expect(source).not.toMatch(/onKey(Down|Up|Press)/)
  held.finish(Response.json({ itemId: 'i3', result: 'wrong' }))
  await waitFor(() => expect(screen.queryByText('Sending…')).toBeNull())
})

test('[web-student-content/R4-S7] After a 200 the answers are read again, focus returns and the result is announced', async () => {
  // given a send answered 200 and a re-read with a wrong result, twice
  let stored: unknown[] = []
  backend(lesson, {
    [ANSWERS]: () => Response.json(stored),
    [PUT_I3]: () => {
      stored = [
        entryOf('i3', {
          answer: ['', ''],
          marks: ['wrong', 'wrong'],
          acceptedAnswers: [['a'], ['b']],
        }),
      ]
      return Response.json({ itemId: 'i3', result: 'wrong' })
    },
  })
  const { container } = open()
  await ready()
  const form = container.querySelectorAll('form')[1]
  const status = within(form).getByRole('status')
  const writes: string[] = []
  new MutationObserver(() => writes.push(status.textContent ?? '')).observe(
    status,
    { childList: true, characterData: true, subtree: true },
  )

  // when the student sends with focus on "Send"
  const button = within(form).getByRole('button', { name: 'Send' })
  button.focus()
  fireEvent.click(button)
  await waitFor(() => expect(status.textContent).toBe('Not correct'))

  // then the result comes from the re-read, focus is back on "Send" and the region was
  // written with the word
  expect(calls(ANSWERS)).toHaveLength(2)
  await waitFor(() => expect(document.activeElement).toBe(button))
  expect(within(form).getAllByRole('listitem')).toHaveLength(2)

  // and the same result again clears the region first, then writes it
  writes.length = 0
  fireEvent.click(button)
  await waitFor(() => expect(writes).toContain(''))
  await waitFor(() => expect(status.textContent).toBe('Not correct'))
  expect(writes.indexOf('')).toBeLessThan(writes.lastIndexOf('Not correct'))
})

test('[web-student-content/R4-S7] Focus returns to the gap that had it and stays where the student moved it', async () => {
  // given a held send started from "Gap 2" of the two-gap item
  const held = pending()
  backend(lesson, { [PUT_I3]: () => held.promise as unknown as Response })
  const { container } = open()
  await ready()
  const form = container.querySelectorAll('form')[1]
  const gap2 = within(form).getByRole('textbox', { name: 'Gap 2' })
  gap2.focus()
  fireEvent.submit(form)
  await waitFor(() => expect(puts()).toHaveLength(1))

  // when it ends
  held.finish(Response.json({ itemId: 'i3', result: 'wrong' }))

  // then focus is on "Gap 2"
  await waitFor(() => expect(document.activeElement).toBe(gap2))
})

test('[web-student-content/R4-S7] Nothing is restored when the student moved focus to another control', async () => {
  // given a held send
  const held = pending()
  backend(lesson, { [PUT_I3]: () => held.promise as unknown as Response })
  const { container } = open()
  await ready()
  const form = container.querySelectorAll('form')[1]
  const other = within(container.querySelectorAll('form')[0]).getByRole(
    'textbox',
  )
  fireEvent.submit(form)
  await waitFor(() => expect(puts()).toHaveLength(1))

  // when focus moves to the other item's input before the request ends
  other.focus()
  held.finish(Response.json({ itemId: 'i3', result: 'wrong' }))
  await waitFor(() => expect(screen.queryByText('Sending…')).toBeNull())

  // then it stays there
  expect(document.activeElement).toBe(other)
})

test('[web-student-content/R4-S7] Focus on a tabindex -1 ancestor of the form at the end still restores focus to Send', async () => {
  // given a send held, as after a mouse click in Safari (focus on a region, not a control)
  const held = pending()
  backend(lesson, { [PUT_I3]: () => held.promise as unknown as Response })
  const { container } = open()
  await ready()
  const form = container.querySelectorAll('form')[1]
  const button = within(form).getByRole('button', { name: 'Send' })
  const region = container
  region.tabIndex = -1
  region.focus()
  fireEvent.submit(form)
  await waitFor(() => expect(puts()).toHaveLength(1))
  region.focus()

  // when it ends
  held.finish(Response.json({ itemId: 'i3', result: 'wrong' }))

  // then focus is on "Send"
  await waitFor(() => expect(document.activeElement).toBe(button))
})

test('[web-student-content/R4-S8] After a result the View stays editable and a new send replaces the answer', async () => {
  // given a stored wrong answer
  let stored = [
    entryOf('i3', {
      answer: ['a', 'b'],
      marks: ['wrong', 'wrong'],
      acceptedAnswers: [['a'], ['b']],
    }),
  ]
  const held = pending()
  let reads = 0
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      return reads === 1 ? Response.json(stored) : (held.promise as never)
    },
    [PUT_I3]: () => Response.json({ itemId: 'i3', result: 'correct' }),
  })
  const { container } = open()
  await ready()
  const form = container.querySelectorAll('form')[1]
  const gap2 = within(form).getByRole('textbox', {
    name: 'Gap 2',
  }) as HTMLInputElement
  expect(gap2.disabled).toBe(false)

  // when "Gap 2" is changed and "Send" pressed again, with the re-read held
  fireEvent.change(gap2, { target: { value: 'c' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Send' }))
  await waitFor(() => expect(puts()).toHaveLength(1))
  expect(JSON.parse((puts()[0][1] as RequestInit).body as string)).toEqual({
    answer: ['a', 'c'],
  })

  // then the result block of the last stored answer stays while it is held
  expect(
    within(form).getAllByText(en.studentLesson.result.wrong).length,
  ).toBeGreaterThan(0)
  expect(within(form).getAllByRole('listitem')).toHaveLength(2)

  // and the re-read replaces result, marks and right answers together
  stored = [
    entryOf('i3', {
      result: 'correct',
      answer: ['a', 'c'],
      marks: ['correct', 'correct'],
      acceptedAnswers: [['a'], ['c']],
    }),
  ]
  held.finish(Response.json(stored))
  await waitFor(() =>
    expect(
      within(form)
        .queryAllByText(en.studentLesson.result.correct)
        .filter((node) => !node.closest('ol, [role="status"]')),
    ).toHaveLength(1),
  )
  expect(within(form).queryByText(en.studentLesson.result.wrong)).toBeNull()
  expect(
    (within(form).getByRole('textbox', { name: 'Gap 2' }) as HTMLInputElement)
      .value,
  ).toBe('c')
})

// A stand-in answerable type: the theory view with an `AnswerResult` of its own.
function answerable(AnswerResult: AnyItemTypeEntry['AnswerResult']) {
  return {
    ...theoryEntry,
    code: 'quiz',
    View: () => <p>Quiz view</p>,
    AnswerResult,
  } as AnyItemTypeEntry
}

function quizLesson(count = 3) {
  return () =>
    Response.json({
      id: '5',
      title: 'Greetings',
      parts: [
        {
          id: 'p1',
          title: 'Quiz part',
          items: Array.from({ length: count }, (_, at) => ({
            id: `q${at + 1}`,
            type: 'quiz',
            title: `Quiz ${at + 1}`,
            content: {},
          })),
        },
      ],
    })
}

test('[web-student-content/R5-S1] The three results are an icon and a word', async () => {
  // given three stored answers of an answerable type, one of each result
  const type = answerable(() => null)
  const stored = () =>
    Response.json([
      entryOf('q1', { result: 'correct' }),
      entryOf('q2', { result: 'wrong' }),
      entryOf('q3', { result: 'unchecked' }),
    ])
  for (const [language, bundle] of [
    ['en', en],
    ['ru', ru],
  ] as const) {
    await setUiLanguage(language)
    backend(quizLesson(), { [ANSWERS]: stored })

    // when
    const { container, unmount } = open(fromLink, { types: [type] })
    await screen.findByText('Quiz part')

    // then each result is visible once, as an icon and a word, under its send row
    const lines = [...container.querySelectorAll('form')].map(
      (form) => form.querySelector('svg')?.parentElement?.textContent,
    )
    expect(lines).toEqual([
      bundle.studentLesson.result.correct,
      bundle.studentLesson.result.wrong,
      bundle.studentLesson.result.unchecked,
    ])
    for (const word of Object.values(bundle.studentLesson.result)) {
      expect(screen.getAllByText(word)).toHaveLength(1)
    }
    unmount()
    cleanup()
  }
})

test('[web-student-content/R5-S1] A result block follows the send row, with no second word of a unit row', async () => {
  // given a gap-fill answer, correct, with its rows
  backend(lesson, {
    [ANSWERS]: () =>
      Response.json([
        entryOf('i3', {
          result: 'correct',
          answer: ['a', 'b'],
          marks: ['correct', 'correct'],
        }),
      ]),
  })

  // when
  const { container } = open()
  await ready()

  // then the item result word is visible once and the rows carry hidden words only
  const form = container.querySelectorAll('form')[1]
  const children = [...form.children].map((child) => child.tagName)
  expect(children.indexOf('DIV')).toBeGreaterThan(-1)
  expect(
    within(form).getAllByText(en.studentLesson.result.correct, {
      selector: 'span',
    }).length,
  ).toBeGreaterThanOrEqual(1)
  const visible = within(form)
    .getAllByText(en.studentLesson.result.correct)
    .filter((node) => !node.closest('ol'))
  expect(visible).toHaveLength(1)
})

test('[web-student-content/R5-S5] A changed item shows a note', async () => {
  // given an entry of one gap with itemChanged, while the item now has two gaps
  backend(lesson, {
    [ANSWERS]: () =>
      Response.json([
        entryOf('i3', { itemChanged: true, answer: ['old'], marks: ['wrong'] }),
        entryOf('i2', { itemChanged: true, answer: ['old'], marks: ['wrong'] }),
      ]),
  })

  // when
  const { container } = open()
  await ready()

  // then both runs show the note as a neutral status above the result block
  const note = screen.getAllByText(en.studentLesson.itemChanged)
  expect(note).toHaveLength(2)
  expect(note[0].closest('[role="status"]')).toBeTruthy()
  const [oneGap, twoGaps] = [...container.querySelectorAll('form')]

  // and the two-gap item shows the item result alone and the stored answer fitted
  expect(within(twoGaps).queryByRole('list')).toBeNull()
  expect(within(twoGaps).getByText(en.studentLesson.result.wrong)).toBeTruthy()
  expect(
    (within(twoGaps).getAllByRole('textbox') as HTMLInputElement[]).map(
      (input) => input.value,
    ),
  ).toEqual(['old', ''])

  // and the one-gap item still lines up and shows its rows
  expect(within(oneGap).getAllByRole('listitem')).toHaveLength(1)
})

test('[web-student-content/R5-S5] With itemChanged false no note is shown', async () => {
  // given
  backend(lesson, { [ANSWERS]: () => Response.json([entryOf('i2')]) })

  // when
  open()
  await ready()

  // then
  expect(screen.queryByText(en.studentLesson.itemChanged)).toBeNull()
})

test('[web-student-content/R5-S6] The result belongs to the stored answer, not to what is typed', async () => {
  // given the item of two gaps shown with its result
  backend(lesson, {
    [ANSWERS]: () =>
      Response.json([
        entryOf('i3', {
          answer: ['cat', 'dog'],
          marks: ['correct', 'wrong'],
          acceptedAnswers: [
            ['cat', 'kitty'],
            ['mat', 'rug'],
          ],
        }),
      ]),
  })
  const { container } = open()
  await ready()
  const form = container.querySelectorAll('form')[1]
  const before = form.innerHTML
  const status = within(form).getByRole('status')

  // when "dogs" is typed into "Gap 2" without sending
  const gap2 = within(form).getByRole('textbox', { name: 'Gap 2' })
  fireEvent.change(gap2, { target: { value: 'dogs' } })

  // then the rows keep the answers sent and the right answers, and the status stays empty
  const rows = within(form).getAllByRole('listitem')
  expect(rows[1].textContent).toContain('dog')
  expect(rows[1].textContent).not.toContain('dogs')
  expect(rows[1].textContent).toContain('mat or rug')
  expect(status.textContent).toBe('')
  expect(form.innerHTML.replace(/value="[^"]*"/g, '')).toBe(
    before.replace(/value="[^"]*"/g, ''),
  )
})

test('[web-student-content/R3-S4] An AnswerResult that throws drops only the per-unit result', async () => {
  // given an answerable type whose AnswerResult throws, with a stored answer
  const boom = 'a secret answer'
  const type = answerable(() => {
    throw new Error(boom)
  })
  backend(quizLesson(1), {
    [ANSWERS]: () => Response.json([entryOf('q1', { answer: [boom] })]),
  })
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

  // when
  open(fromLink, { types: [type] })
  await screen.findByText('Quiz part')

  // then the View and the item result stay, the page is not empty
  expect(screen.getByText('Quiz view')).toBeTruthy()
  expect(screen.getByText(en.studentLesson.result.wrong)).toBeTruthy()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Greetings',
  )
  expect(consoleText(logged)).not.toContain(boom)
  logged.mockRestore()
})

test('[web-student-content/R3-S14] A stored answer of an item of the lesson is shown', async () => {
  // given an entry of an item of the lesson and a stray one
  backend(lesson, {
    [ANSWERS]: () =>
      Response.json([entryOf('i2'), entryOf('nowhere', { result: 'correct' })]),
  })

  // when
  open()
  await ready()

  // then the item's result is shown once and the stray entry shows nothing
  const shown = (word: string) =>
    screen.queryAllByText(word).filter((node) => !node.closest('ol'))
  expect(shown(en.studentLesson.result.wrong)).toHaveLength(1)
  expect(shown(en.studentLesson.result.correct)).toHaveLength(0)
})

// The error paths of a send (task 4.2).
function withErrors(
  status: number,
  code: string,
  errors?: { field: string; code: string }[],
) {
  return new Response(JSON.stringify({ status, code, errors }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

const banner = (text: string) =>
  screen.findByText(text).then((node) => node.closest('[role="alert"]'))

const sendOfSecond = () => sendButtons()[1] as HTMLButtonElement

test('[web-student-content/R4-S9] The re-read fails after a 200: the result alone and Try again', async () => {
  // given a 200 and a failing re-read, then a held retry
  let reads = 0
  const held = pending()
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      if (reads === 1) return Response.json([])
      if (reads === 2) return failing()
      return held.promise as unknown as Response
    },
    [PUT_I3]: () => Response.json({ itemId: 'i3', result: 'correct' }),
  })
  open()
  await ready()

  // when
  fireEvent.click(sendOfSecond())

  // then the item result of the PUT stands alone with the text and a secondary Try again
  const text = await screen.findByText(en.studentLesson.resultLoadFailed)
  expect(text.closest('[role="alert"]')).toBeTruthy()
  expect(screen.getByText(en.studentLesson.result.correct)).toBeTruthy()
  expect(
    screen.queryByRole('list', { name: en.items.gapFill.result.perGap }),
  ).toBeNull()
  expect(sendOfSecond().disabled).toBe(false)
  expect(screen.queryByText(en.studentLesson.sending)).toBeNull()

  // and a pending retry keeps label and focus, is aria-disabled and sends nothing twice
  const retry = tryAgain()
  retry.focus()
  fireEvent.click(retry)
  fireEvent.click(retry)
  await waitFor(() => expect(reads).toBe(3))
  expect(retry.getAttribute('aria-disabled')).toBe('true')
  expect(retry.textContent).toBe(en.ui.tryAgain)
  expect(document.activeElement).toBe(retry)
  expect(calls(ANSWERS)).toHaveLength(3)

  // and a successful retry shows the stored result and rows, with focus on "Send"
  held.finish(
    Response.json([
      entryOf('i3', {
        answer: ['', ''],
        marks: ['wrong', 'wrong'],
        acceptedAnswers: [['a'], ['b']],
      }),
    ]),
  )
  await screen.findByRole('list', { name: en.items.gapFill.result.perGap })
  expect(screen.queryByText(en.studentLesson.resultLoadFailed)).toBeNull()
  expect(document.activeElement).toBe(sendOfSecond())
})

test('[web-student-content/R4-S9] A failed retry keeps the text and focus; a 404 retry is not available', async () => {
  // given a re-read that fails again on the retry
  let reads = 0
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      return reads === 1 ? Response.json([]) : failing()
    },
    [PUT_I3]: () => Response.json({ itemId: 'i3', result: 'correct' }),
  })
  const view = open()
  await ready()
  fireEvent.click(sendOfSecond())
  await screen.findByText(en.studentLesson.resultLoadFailed)

  // when the retry fails
  const retry = tryAgain()
  retry.focus()
  fireEvent.click(retry)
  await waitFor(() => expect(reads).toBe(3))
  await waitFor(() => expect(retry.getAttribute('aria-disabled')).toBeNull())

  // then the text and focus stay
  expect(screen.getByText(en.studentLesson.resultLoadFailed)).toBeTruthy()
  expect(document.activeElement).toBe(retry)
  view.unmount()
  fetchMock.mockReset()

  // and in a second run a retry answering 404 shows the not-available state, focus on the h1
  reads = 0
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      if (reads === 1) return Response.json([])
      return reads === 2 ? failing() : problem(404, 'NOT_FOUND')
    },
    [PUT_I3]: () => Response.json({ itemId: 'i3', result: 'correct' }),
  })
  open()
  await ready()
  fireEvent.click(sendOfSecond())
  await screen.findByText(en.studentLesson.resultLoadFailed)
  fireEvent.click(tryAgain())
  expect((await banner(en.studentLesson.notFound))?.textContent).toBe(
    en.studentLesson.notFound,
  )
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
})

test('[web-student-content/R4-S10] A 400 at a gap marks it, shows its message and focuses it', async () => {
  // given three gaps and a 400 at two of them
  const three = {
    ...lessonBody,
    parts: [
      {
        id: 'p1',
        title: 'Practice',
        items: [
          { id: 'i3', type: 'gap-fill', title: null, content: gapContent(3) },
        ],
      },
    ],
  }
  let reply: () => Response = () =>
    withErrors(400, 'VALIDATION_FAILED', [
      { field: 'answer[1]', code: 'TOO_LONG' },
      { field: 'answer[2]', code: 'INVALID_FORMAT' },
    ])
  backend(() => Response.json(three), { [PUT_I3]: () => reply() })
  open()
  await screen.findByText('Practice')
  await act(async () => {})
  const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
  fireEvent.change(inputs[1], { target: { value: 'kept' } })

  // when
  fireEvent.click(sendButtons()[0])

  // then the two inputs are marked with their messages, focus on "Gap 2", the answer kept
  const first = await screen.findByText(
    'Gap 2: the answer is too long: at most 200 characters.',
  )
  const second = screen.getByText(
    'Gap 3: This value is not valid. Please check it.',
  )
  expect(inputs[1].getAttribute('aria-invalid')).toBe('true')
  expect(inputs[2].getAttribute('aria-invalid')).toBe('true')
  expect(inputs[0].getAttribute('aria-invalid')).toBeNull()
  expect(inputs[1].getAttribute('aria-describedby')).toContain(first.id)
  expect(inputs[2].getAttribute('aria-describedby')).toContain(second.id)
  expect(document.activeElement).toBe(inputs[1])
  expect(inputs[1].value).toBe('kept')

  // and no banner, no alert role on the messages
  expect(screen.queryByRole('alert')).toBeNull()
  expect(first.closest('[role="alert"]')).toBeNull()

  // and the marks clear when the next send starts
  const held = pending()
  reply = () => held.promise as unknown as Response
  fireEvent.click(sendButtons()[0])
  await waitFor(() => expect(inputs[1].getAttribute('aria-invalid')).toBeNull())
  expect(screen.queryByText(/Gap 2: the answer/)).toBeNull()
  held.finish(Response.json({ itemId: 'i3', result: 'wrong' }))
})

test('[web-student-content/R4-S11] A 400 at the answer is the changed item with Reload', async () => {
  for (const code of ['TOO_SHORT', 'TOO_LONG']) {
    // given a 400 at `answer`, and a lesson whose reload has other content
    let loads = 0
    let reads = 0
    backend(
      () => {
        loads += 1
        return loads === 1
          ? lesson()
          : Response.json({
              ...lessonBody,
              parts: [
                {
                  id: 'p2',
                  title: 'Practice',
                  items: [
                    {
                      id: 'i3',
                      type: 'gap-fill',
                      title: 'Colours',
                      content: gapContent(3),
                    },
                  ],
                },
              ],
            })
      },
      {
        [ANSWERS]: () => {
          reads += 1
          return Response.json(
            reads === 1 ? [] : [entryOf('i3', { answer: ['a', 'b', 'c'] })],
          )
        },
        [PUT_I3]: () =>
          withErrors(400, 'VALIDATION_FAILED', [{ field: 'answer', code }]),
      },
    )
    const view = open()
    await ready()
    const input = screen.getAllByRole('textbox')[1] as HTMLInputElement
    fireEvent.change(input, { target: { value: 'typed' } })
    const send = sendOfSecond()
    send.focus()

    // when
    fireEvent.click(send)

    // then the danger banner and Reload, focus on "Send", the typed answer kept
    const alert = await banner(en.studentLesson.answerInvalid)
    expect(alert).toBeTruthy()
    const reload = screen.getByRole('button', { name: en.studentLesson.reload })
    expect(
      screen.getAllByRole('textbox')[1].getAttribute('aria-invalid'),
    ).toBeNull()
    expect(document.activeElement).toBe(sendOfSecond())
    expect((screen.getAllByRole('textbox')[1] as HTMLInputElement).value).toBe(
      'typed',
    )

    // and Reload reads both again, shows the new content and stored answers, focus on the h1
    fireEvent.click(reload)
    await waitFor(() => expect(screen.getAllByRole('textbox')).toHaveLength(3))
    expect(
      (screen.getAllByRole('textbox') as HTMLInputElement[]).map(
        (i) => i.value,
      ),
    ).toEqual(['a', 'b', 'c'])
    expect(screen.queryByText(en.studentLesson.answerInvalid)).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    )
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R4-S10] Unit marks drawn while focus was elsewhere do not leave a banner after the next success', async () => {
  // given a 400 at a gap that lands while the student has focused a control outside the form
  const one = {
    ...lessonBody,
    parts: [
      {
        id: 'p1',
        title: 'Practice',
        items: [
          { id: 'i3', type: 'gap-fill', title: null, content: gapContent(3) },
        ],
      },
    ],
  }
  const first = pending()
  let sends = 0
  let stored = false
  backend(() => Response.json(one), {
    [PUT_I3]: () => {
      sends += 1
      return sends === 1
        ? (first.promise as unknown as Response)
        : Response.json({ itemId: 'i3', result: 'correct' })
    },
    [ANSWERS]: () =>
      Response.json(
        stored
          ? [
              entryOf('i3', {
                result: 'correct',
                answer: ['a', 'b', 'c'],
                marks: ['correct', 'correct', 'correct'],
                acceptedAnswers: [[], [], []],
              }),
            ]
          : [],
      ),
  })
  open()
  await ready()
  fireEvent.click(sendButtons()[0])
  const outside = screen.getAllByRole('link')[0]
  outside.focus()
  first.finish(
    withErrors(400, 'VALIDATION_FAILED', [
      { field: 'answer[1]', code: 'TOO_LONG' },
    ]) as Response,
  )
  await screen.findByText(
    'Gap 2: the answer is too long: at most 200 characters.',
  )
  expect(document.activeElement).toBe(outside)

  // when the student sends again and it succeeds
  stored = true
  screen.getAllByRole('textbox')[1].focus()
  fireEvent.click(sendButtons()[0])

  // then the result shows and no "could not be sent" banner appears
  await waitFor(() => expect(puts()).toHaveLength(2))
  await screen.findAllByText(en.studentLesson.result.correct)
  await act(async () => {})
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByText(en.studentLesson.sendFailed)).toBeNull()
})

test('[web-student-content/R4-S11] Send is held while Reload runs', async () => {
  // given the changed-item banner and a Reload that stays pending
  const slow = pending()
  let loads = 0
  backend(
    () => {
      loads += 1
      return loads === 1 ? lesson() : (slow.promise as unknown as Response)
    },
    {
      [PUT_I3]: () =>
        withErrors(400, 'VALIDATION_FAILED', [
          { field: 'answer', code: 'TOO_SHORT' },
        ]),
    },
  )
  open()
  await ready()
  fireEvent.click(sendOfSecond())
  await banner(en.studentLesson.answerInvalid)
  expect(puts()).toHaveLength(1)

  // when Reload is pressed
  fireEvent.click(screen.getByRole('button', { name: en.studentLesson.reload }))
  await waitFor(() => expect(loads).toBe(2))

  // then Send is disabled and a submit sends nothing
  expect(sendOfSecond().disabled).toBe(true)
  const form = sendOfSecond().closest('form') as HTMLFormElement
  fireEvent.submit(form)
  await act(async () => {})
  expect(puts()).toHaveLength(1)
  slow.finish(lesson())
})

test('[web-student-content/R4-S12] A 404 on send reads the lesson again', async () => {
  for (const run of ['gone', 'there', 'failed'] as const) {
    // given a 404 on send and a re-read of the lesson by the run
    let loads = 0
    backend(
      () => {
        loads += 1
        if (loads === 1) return lesson()
        if (run === 'gone') return problem(404, 'NOT_FOUND')
        return run === 'there' ? lesson() : failing()
      },
      { [PUT_I3]: () => problem(404, 'NOT_FOUND') },
    )
    const view = open()
    await ready()
    fireEvent.change(screen.getAllByRole('textbox')[1], {
      target: { value: 'typed' },
    })
    const send = sendOfSecond()
    send.focus()

    // when
    fireEvent.click(send)

    if (run === 'gone') {
      // then the not-available state, focus on the h1
      await banner(en.studentLesson.notFound)
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { level: 1 }),
      )
      expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    } else {
      // then the banner, the typed answer kept, focus on "Send"
      expect((await banner(en.studentLesson.sendFailed))?.textContent).toBe(
        en.studentLesson.sendFailed,
      )
      expect(screen.queryByText(en.studentLesson.notFound)).toBeNull()
      expect(
        (screen.getAllByRole('textbox')[1] as HTMLInputElement).value,
      ).toBe('typed')
      expect(document.activeElement).toBe(sendOfSecond())
      expect(sendOfSecond().disabled).toBe(false)
    }
    expect(loads).toBe(2)
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R4-S13] A locked answer, a too large body and other failures are banners', async () => {
  const runs: [() => Response | Promise<Response>, string][] = [
    [() => problem(409, 'HOMEWORK_LOCKED'), en.studentLesson.locked],
    [() => problem(413, 'FILE_TOO_LARGE'), en.studentLesson.tooLarge],
    [failing, en.studentLesson.sendFailed],
    [
      () => Promise.reject(new TypeError('network')),
      en.studentLesson.sendFailed,
    ],
  ]
  for (const [reply, text] of runs) {
    // given
    backend(lesson, { [PUT_I3]: reply as () => Response })
    const view = open()
    await ready()
    fireEvent.change(screen.getAllByRole('textbox')[1], {
      target: { value: 'typed' },
    })
    const send = sendOfSecond()
    send.focus()

    // when
    fireEvent.click(send)

    // then the banner sits between the View and the send row; the answer stays
    const alert = await banner(text)
    expect(alert).toBeTruthy()
    const form = alert!.closest('form')!
    const nodes = Array.from(
      form.querySelectorAll('input, [role="alert"], button'),
    )
    expect(nodes.indexOf(alert!)).toBeGreaterThan(
      nodes.indexOf(form.querySelectorAll('input')[1]),
    )
    expect(nodes.indexOf(alert!)).toBeLessThan(
      nodes.indexOf(within(form).getByRole('button', { name: 'Send' })),
    )
    expect((screen.getAllByRole('textbox')[1] as HTMLInputElement).value).toBe(
      'typed',
    )
    expect(document.activeElement).toBe(sendOfSecond())
    expect(sendOfSecond().disabled).toBe(false)

    // and the banner clears when the next send starts
    const held = pending()
    backend(lesson, { [PUT_I3]: () => held.promise as unknown as Response })
    fireEvent.click(sendOfSecond())
    await waitFor(() => expect(screen.queryByText(text)).toBeNull())
    held.finish(Response.json({ itemId: 'i3', result: 'wrong' }))
    await waitFor(() => expect(screen.queryByText('Sending…')).toBeNull())
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R4-S14] A failed answers read holds the frames', async () => {
  // given the lesson read, the answers failing, then a held retry
  let reads = 0
  const held = pending()
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      if (reads === 1) return failing()
      if (reads === 2) return held.promise as unknown as Response
      return failing()
    },
  })

  // when
  open()
  await ready()

  // then the lesson text, the alert with Try again and every frame held
  expect(screen.getByText('hello')).toBeTruthy()
  const alert = screen
    .getByText(en.studentLesson.answersFailed)
    .closest('[role="alert"]')
  expect(alert).toBeTruthy()
  const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
  expect(inputs.every((input) => input.disabled)).toBe(true)
  for (const button of sendButtons() as HTMLButtonElement[]) {
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-busy')).toBeNull()
    expect(button.textContent).toBe('Send')
  }
  fireEvent.click(sendButtons()[0])
  fireEvent.submit(document.querySelector('form')!)
  expect(puts()).toHaveLength(0)

  // and while the retry is pending focus stays on Try again
  const retry = tryAgain()
  retry.focus()
  fireEvent.click(retry)
  await waitFor(() => expect(reads).toBe(2))
  expect(document.activeElement).toBe(retry)
  expect(retry.getAttribute('aria-disabled')).toBe('true')

  // and a successful retry fills the inputs, releases the frames, focus on the h1
  held.finish(Response.json([entryOf('i3', { answer: ['a', 'b'] })]))
  await waitFor(() =>
    expect(
      (screen.getAllByRole('textbox') as HTMLInputElement[]).map(
        (i) => i.value,
      ),
    ).toEqual(['', 'a', 'b']),
  )
  expect(screen.queryByText(en.studentLesson.answersFailed)).toBeNull()
  expect((sendButtons() as HTMLButtonElement[]).every((b) => !b.disabled)).toBe(
    true,
  )
  expect(
    (screen.getAllByRole('textbox') as HTMLInputElement[]).every(
      (i) => !i.disabled,
    ),
  ).toBe(true)
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
})

test('[web-student-content/R4-S14] A failed retry keeps the alert and focus; a 404 retry is not available', async () => {
  // given the answers failing on the open and on the first retry
  let reads = 0
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      return reads <= 2 ? failing() : problem(404, 'NOT_FOUND')
    },
  })
  open()
  await ready()

  // when the retry fails
  const retry = tryAgain()
  retry.focus()
  fireEvent.click(retry)
  await waitFor(() => expect(reads).toBe(2))
  await waitFor(() => expect(retry.getAttribute('aria-disabled')).toBeNull())

  // then the alert and the held frames stay, focus on Try again
  expect(screen.getByText(en.studentLesson.answersFailed)).toBeTruthy()
  expect(document.activeElement).toBe(tryAgain())
  expect((sendButtons()[0] as HTMLButtonElement).disabled).toBe(true)

  // and a retry answering 404 is the not-available state, focus on the h1
  fireEvent.click(tryAgain())
  await banner(en.studentLesson.notFound)
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
})

test('[web-student-content/R4-S16] An answer code with unit codes is the changed item', async () => {
  // given three gaps and a 400 with a code at the answer and one at a unit
  backend(
    () =>
      Response.json({
        ...lessonBody,
        parts: [
          {
            id: 'p1',
            title: 'Practice',
            items: [
              {
                id: 'i3',
                type: 'gap-fill',
                title: null,
                content: gapContent(3),
              },
            ],
          },
        ],
      }),
    {
      [PUT_I3]: () =>
        withErrors(400, 'VALIDATION_FAILED', [
          { field: 'answer', code: 'TOO_SHORT' },
          { field: 'answer[1]', code: 'TOO_LONG' },
        ]),
    },
  )
  open()
  await screen.findByText('Practice')
  await act(async () => {})
  fireEvent.change(screen.getAllByRole('textbox')[0], {
    target: { value: 'typed' },
  })
  sendButtons()[0].focus()

  // when
  fireEvent.click(sendButtons()[0])

  // then the banner with Reload, no mark, no unit message, focus on "Send", answers kept
  await banner(en.studentLesson.answerInvalid)
  expect(
    screen.getByRole('button', { name: en.studentLesson.reload }),
  ).toBeTruthy()
  expect(document.querySelector('[aria-invalid="true"]')).toBeNull()
  expect(screen.queryByText(/Gap 2: the answer/)).toBeNull()
  expect(document.activeElement).toBe(sendButtons()[0])
  expect((screen.getAllByRole('textbox')[0] as HTMLInputElement).value).toBe(
    'typed',
  )
})

test('[web-student-content/R4-S17] A 400 that maps to nothing is the generic banner', async () => {
  const runs = [
    () =>
      withErrors(400, 'VALIDATION_FAILED', [
        { field: 'answer[5]', code: 'TOO_LONG' },
      ]),
    () => problem(400, 'VALIDATION_FAILED'),
  ]
  for (const reply of runs) {
    // given two gaps and a 400 at a unit past them, or with no list
    backend(lesson, { [PUT_I3]: reply })
    const view = open()
    await ready()
    fireEvent.change(screen.getAllByRole('textbox')[1], {
      target: { value: 'typed' },
    })
    sendOfSecond().focus()

    // when
    fireEvent.click(sendOfSecond())

    // then the generic banner, nothing marked, focus on "Send", answer kept, button idle
    expect((await banner(en.studentLesson.sendFailed))?.textContent).toBe(
      en.studentLesson.sendFailed,
    )
    expect(document.querySelector('[aria-invalid="true"]')).toBeNull()
    expect(document.activeElement).toBe(sendOfSecond())
    expect((screen.getAllByRole('textbox')[1] as HTMLInputElement).value).toBe(
      'typed',
    )
    expect(sendOfSecond().disabled).toBe(false)
    view.unmount()
    fetchMock.mockReset()
  }
})

test('[web-student-content/R4-S17] A 400 that maps to nothing is the generic banner even when the student has focused another control', async () => {
  // given a held send, and focus moved outside the form before the 400 at a unit past the gaps
  const first = pending()
  backend(lesson, { [PUT_I3]: () => first.promise as unknown as Response })
  open()
  await ready()
  const send = sendOfSecond()
  fireEvent.click(send)
  const outside = screen.getAllByRole('link')[0]
  outside.focus()

  // when the 400 lands
  first.finish(
    withErrors(400, 'VALIDATION_FAILED', [
      { field: 'answer[5]', code: 'TOO_LONG' },
    ]) as Response,
  )

  // then the generic banner is shown, nothing is marked, focus stays where the student put it
  expect((await banner(en.studentLesson.sendFailed))?.textContent).toBe(
    en.studentLesson.sendFailed,
  )
  expect(document.querySelector('[aria-invalid="true"]')).toBeNull()
  expect(document.activeElement).toBe(outside)
  expect(sendOfSecond().disabled).toBe(false)
})

test('[web-student-content/R4-S5] The result of a PUT alone stays with aria-busy and a held Try again while the next send runs', async () => {
  // given a 200 whose re-read failed, so the item result stands alone with "Try again"
  let reads = 0
  const second = pending()
  let sends = 0
  backend(lesson, {
    [ANSWERS]: () => {
      reads += 1
      return reads === 2 ? failing() : Response.json([])
    },
    [PUT_I3]: () => {
      sends += 1
      return sends === 1
        ? Response.json({ itemId: 'i3', result: 'correct' })
        : (second.promise as unknown as Response)
    },
  })
  open()
  await ready()
  fireEvent.click(sendOfSecond())
  const text = await screen.findByText(en.studentLesson.resultLoadFailed)
  const block = text.closest('[aria-busy], div')!.parentElement!
  expect(block.hasAttribute('aria-busy')).toBe(false)

  // when the student sends again and the PUT is held
  fireEvent.click(sendOfSecond())
  await screen.findByText(en.studentLesson.sending)

  // then the block has aria-busy and "Try again" ignores presses
  const retry = tryAgain()
  expect(block.getAttribute('aria-busy')).toBe('true')
  expect(retry.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(retry)
  expect(reads).toBe(2)
  second.finish(Response.json({ itemId: 'i3', result: 'correct' }) as Response)
  await waitFor(() => expect(reads).toBe(3))
})

test('[web-student-content/R5-S8] An unknown result shows no item result line and the rest of the item stays', async () => {
  // given an answers entry whose result is the string "other"
  backend(lesson, {
    [ANSWERS]: () =>
      Response.json([
        entryOf('i3', {
          result: 'other',
          answer: ['a', 'b'],
          marks: ['correct', 'wrong'],
          acceptedAnswers: [['a'], ['c']],
        }),
      ]),
  })
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

  // when
  open()
  await ready()

  // then no item result line, the inputs, "Send" and the per-gap rows are shown, nothing throws
  for (const word of Object.values(en.studentLesson.result)) {
    // (the visually hidden words of the rows are not the item line)
    expect(
      screen
        .queryAllByText(word)
        .filter((node) => node.parentElement?.tagName === 'P'),
    ).toHaveLength(0)
  }
  expect((screen.getAllByRole('textbox')[2] as HTMLInputElement).value).toBe(
    'b',
  )
  expect(sendOfSecond().disabled).toBe(false)
  expect(
    screen.getByRole('list', { name: en.items.gapFill.result.perGap }),
  ).toBeTruthy()
  expect(screen.queryByText(en.studentLesson.unsupported)).toBeNull()
  expect(logged).not.toHaveBeenCalled()
  logged.mockRestore()
})

test('[web-student-content/R4-S13] The error copy exists in both languages', () => {
  for (const key of [
    'answersFailed',
    'sendFailed',
    'tooLarge',
    'locked',
    'answerInvalid',
    'reload',
    'resultLoadFailed',
  ] as const) {
    expect(en.studentLesson[key]).not.toBe('')
    expect(ru.studentLesson[key]).not.toBe('')
  }
})
