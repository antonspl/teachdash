import {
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
  )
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
  expect(JSON.stringify(logged.mock.calls)).not.toContain(boom)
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
  expect(document.activeElement).toBe(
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
