import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { setUnauthorizedHandler } from '../api/client'
import { useLessonPreview } from './useLessonPreview'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  setUnauthorizedHandler(undefined)
  vi.unstubAllGlobals()
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const failure = (status: number) => json({ status, code: 'X' }, status)

const course = (target: string | null = 'en') => ({
  id: 'c1',
  title: 'English',
  instructionLanguage: 'ru',
  targetLanguage: target,
})
const lessons = [
  { id: 'l1', title: 'Greetings', position: 1 },
  { id: 'l2', title: 'Food', position: 2 },
]
const part = (id: string, position: number) => ({
  id,
  title: `Part ${id}`,
  position,
  createdAt: '',
  updatedAt: '',
})
const theory = (id: string) => ({
  id,
  type: 'theory',
  title: null,
  payload: { text: 'Hello' },
  position: 1,
  version: 1,
  createdAt: '',
  updatedAt: '',
})

type Route = () => Response | Promise<Response>

const paths = {
  course: 'teacher/courses/c1',
  lessons: 'teacher/courses/c1/lessons',
  parts: 'teacher/courses/c1/lessons/l1/parts',
  items: (id: string) => `teacher/courses/c1/lessons/l1/parts/${id}/items`,
}

// Every route answers its default unless the test replaces it.
function backend(routes: Record<string, Route> = {}) {
  const all: Record<string, Route> = {
    [paths.course]: () => json(course()),
    [paths.lessons]: () => json(lessons),
    [paths.parts]: () => json([part('p1', 1), part('p2', 2)]),
    [paths.items('p1')]: () => json([theory('i1')]),
    [paths.items('p2')]: () => json([theory('i2')]),
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '')]
    return Promise.resolve(handler ? handler() : failure(500))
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

function calls(path: string) {
  return fetchMock.mock.calls.filter(
    (call: unknown[]) => String(call[0]) === `/api/${path}`,
  )
}

function open() {
  return renderHook(() => useLessonPreview('c1', 'l1'))
}

test('[web-content-items/R22-S8] The page is loading while the course, lessons and parts requests are held', async () => {
  const held = gate(() => json([part('p1', 1)]))
  backend({ [paths.parts]: held.route })
  const { result } = open()
  await waitFor(() => expect(calls(paths.parts)).toHaveLength(1))
  expect(result.current.page).toBe('loading')
  expect(result.current.parts).toEqual([])
  expect(result.current.lessonTitle).toBeUndefined()
  held.release()
  await waitFor(() => expect(result.current.page).toBe('ready'))
  expect(result.current.lessonTitle).toBe('Greetings')
})

test('[web-content-items/R22-S8] A parts request failing with a server error is the page load failure, and a pending retry sends nothing twice', async () => {
  backend({ [paths.parts]: () => failure(500) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('failed'))
  expect(result.current.parts).toEqual([])
  expect(result.current.focus).toBeUndefined()

  // the retry is held: the page stays failed and pending, a second press sends nothing
  const held = gate(() => json([part('p1', 1)]))
  backend({ [paths.parts]: held.route })
  const before = calls(paths.parts).length
  let first: Promise<void> = Promise.resolve()
  act(() => {
    first = result.current.retry()
  })
  await waitFor(() => expect(result.current.retrying).toBe(true))
  await act(async () => {
    await result.current.retry()
  })
  expect(calls(paths.parts).length - before).toBe(1)
  expect(result.current.page).toBe('failed')

  // the success shows the lesson and asks for focus on the h1
  held.release()
  await act(() => first)
  expect(result.current.page).toBe('ready')
  expect(result.current.retrying).toBe(false)
  expect(result.current.focus?.target).toBe('page')
})

test('[web-content-items/R22-S8] A failed retry keeps the load failure and moves no focus', async () => {
  backend({ [paths.parts]: () => failure(500) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('failed'))
  await act(() => result.current.retry())
  expect(result.current.page).toBe('failed')
  expect(result.current.retrying).toBe(false)
  expect(result.current.focus).toBeUndefined()
})

test('[web-content-items/R22-S8] A lesson list that is not a list is the page load failure', async () => {
  backend({ [paths.lessons]: () => json({ items: [] }) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('failed'))
  expect(result.current.parts).toEqual([])
})

test('[web-content-items/R22-S8] A course request failing with a server error alone is tolerated: the lesson shows with no course title and no language', async () => {
  backend({ [paths.course]: () => failure(500) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('ready'))
  expect(result.current.lessonTitle).toBe('Greetings')
  expect(result.current.courseTitle).toBeUndefined()
  expect(result.current.contentLanguage).toBeUndefined()
  await waitFor(() =>
    expect(result.current.parts.map((entry) => entry.items.status)).toEqual([
      'ready',
      'ready',
    ]),
  )
})

test('[web-content-items/R22-S8] A 401 reaches the session-ended flow of the API client', async () => {
  const ended = vi.fn()
  setUnauthorizedHandler(ended)
  backend({ [paths.parts]: () => failure(401) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('failed'))
  expect(ended).toHaveBeenCalled()
})

test('[web-content-items/R22-S9] A lesson missing from the list is not found', async () => {
  backend({ [paths.lessons]: () => json([lessons[1]]) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('notFound'))
  expect(result.current.lessonTitle).toBeUndefined()
  expect(result.current.parts).toEqual([])
  expect(calls(paths.items('p1'))).toHaveLength(0)
})

test('[web-content-items/R22-S9] A parts request answered 404 is not found', async () => {
  backend({ [paths.parts]: () => failure(404) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('notFound'))
  expect(result.current.lessonTitle).toBeUndefined()
})

test('[web-content-items/R22-S9] A course request answered 404 is not found, unlike a server error', async () => {
  backend({ [paths.course]: () => failure(404) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('notFound'))
  expect(result.current.parts).toEqual([])
  expect(result.current.courseTitle).toBeUndefined()
})

test('[web-content-items/R22-S9] A retry answered 404 is not found and asks for focus on the h1', async () => {
  backend({ [paths.parts]: () => failure(500) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('failed'))
  backend({ [paths.parts]: () => failure(404) })
  await act(() => result.current.retry())
  expect(result.current.page).toBe('notFound')
  expect(result.current.focus?.target).toBe('page')
})

test('[web-content-items/R22-S10] A held items request is loading while the others show, with no page failure', async () => {
  const held = gate(() => json([theory('i2')]))
  backend({ [paths.items('p2')]: held.route })
  const { result } = open()
  await waitFor(() =>
    expect(result.current.parts[0]?.items.status).toBe('ready'),
  )
  expect(result.current.page).toBe('ready')
  expect(result.current.parts[1]?.items).toEqual({ status: 'loading' })
  held.release()
  await waitFor(() =>
    expect(result.current.parts[1]?.items.status).toBe('ready'),
  )
})

test('[web-content-items/R22-S10] A failed part retries alone, pending-safe, and its success asks for focus on that part', async () => {
  backend({ [paths.items('p2')]: () => failure(500) })
  const { result } = open()
  await waitFor(() =>
    expect(result.current.parts[1]?.items).toEqual({
      status: 'failed',
      retrying: false,
    }),
  )
  expect(result.current.parts[0]?.items.status).toBe('ready')
  expect(result.current.page).toBe('ready')

  const held = gate(() => json([theory('i2')]))
  backend({ [paths.items('p2')]: held.route })
  const before = calls(paths.items('p2')).length
  let first: Promise<void> = Promise.resolve()
  act(() => {
    first = result.current.retryPart('p2')
  })
  await waitFor(() =>
    expect(result.current.parts[1]?.items).toEqual({
      status: 'failed',
      retrying: true,
    }),
  )
  await act(async () => {
    await result.current.retryPart('p2')
  })
  expect(calls(paths.items('p2')).length - before).toBe(1)
  expect(calls(paths.items('p1'))).toHaveLength(1)

  held.release()
  await act(() => first)
  expect(result.current.parts[1]?.items.status).toBe('ready')
  expect(result.current.focus).toMatchObject({ target: 'part', partId: 'p2' })
})

test('[web-content-items/R22-S10] A failed part retry that fails again stays failed and moves no focus', async () => {
  backend({ [paths.items('p2')]: () => failure(500) })
  const { result } = open()
  await waitFor(() =>
    expect(result.current.parts[1]?.items.status).toBe('failed'),
  )
  await act(() => result.current.retryPart('p2'))
  expect(result.current.parts[1]?.items).toEqual({
    status: 'failed',
    retrying: false,
  })
  expect(result.current.focus).toBeUndefined()
})

test('[web-content-items/R22-S10] An items 404 reads the parts list again and drops the part the list no longer holds', async () => {
  let reads = 0
  backend({
    [paths.items('p2')]: () => failure(404),
    [paths.parts]: () =>
      json(++reads === 1 ? [part('p1', 1), part('p2', 2)] : [part('p1', 1)]),
  })
  const { result } = open()
  await waitFor(() => expect(result.current.parts).toHaveLength(1))
  expect(reads).toBe(2)
  expect(result.current.parts[0]?.part.id).toBe('p1')
  expect(result.current.parts[0]?.items.status).toBe('ready')
  expect(result.current.page).toBe('ready')
})

test('[web-content-items/R22-S10] An items 404 with the parts list read again answering 404 is not found', async () => {
  let reads = 0
  backend({
    [paths.items('p2')]: () => failure(404),
    [paths.parts]: () =>
      ++reads === 1 ? json([part('p1', 1), part('p2', 2)]) : failure(404),
  })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('notFound'))
  expect(result.current.parts).toEqual([])
})

test('[web-content-items/R22-S10] An items 404 for a part the list still holds is that part failed, not dropped', async () => {
  backend({ [paths.items('p2')]: () => failure(404) })
  const { result } = open()
  await waitFor(() =>
    expect(result.current.parts[1]?.items.status).toBe('failed'),
  )
  expect(result.current.parts).toHaveLength(2)
})

test('[web-content-items/R22-S11] The content language is the target language, else the instruction language', async () => {
  backend()
  const first = open()
  await waitFor(() => expect(first.result.current.page).toBe('ready'))
  expect(first.result.current.contentLanguage).toBe('en')
  expect(first.result.current.courseTitle).toBe('English')
  first.unmount()

  backend({ [paths.course]: () => json(course(null)) })
  const second = open()
  await waitFor(() => expect(second.result.current.page).toBe('ready'))
  expect(second.result.current.contentLanguage).toBe('ru')
})

test('[web-content-items/R22-S11] A course request failing with a server error leaves the content language undefined', async () => {
  backend({ [paths.course]: () => failure(500) })
  const { result } = open()
  await waitFor(() => expect(result.current.page).toBe('ready'))
  expect(result.current.contentLanguage).toBeUndefined()
})

test('[web-content-items/R22-S1] The items come with their payloads, in the order of the parts', async () => {
  backend()
  const { result } = open()
  await waitFor(() =>
    expect(result.current.parts.map((entry) => entry.items.status)).toEqual([
      'ready',
      'ready',
    ]),
  )
  const first = result.current.parts[0]!.items
  expect(first.status === 'ready' && first.items[0]?.payload).toEqual({
    text: 'Hello',
  })
  expect(result.current.parts.map((entry) => entry.part.id)).toEqual([
    'p1',
    'p2',
  ])
})
