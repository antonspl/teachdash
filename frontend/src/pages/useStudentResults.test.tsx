import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { setUnauthorizedHandler } from '../api/client'
import { useStudentResults } from './useStudentResults'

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
const entry = (itemId: string) => ({
  itemId,
  result: 'wrong',
  answer: ['dog'],
  submittedAt: '2026-12-02T10:00:00Z',
  itemChanged: false,
  acceptedAnswers: [['cat']],
  marks: ['wrong'],
  checkedAt: null,
  comment: null,
  commentedAt: null,
  previous: null,
  item: { type: 'gap-fill', title: 'Cats', payload: {} },
})

type Route = () => Response | Promise<Response>

const paths = {
  course: 'teacher/courses/c1',
  answers: 'teacher/courses/c1/students/s1/lessons/l1/answers',
}

// Every route answers its default unless the test replaces it.
function backend(routes: Record<string, Route> = {}) {
  const all: Record<string, Route> = {
    [paths.course]: () => json(course()),
    [paths.answers]: () => json([entry('i1')]),
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '')]
    return Promise.resolve(handler ? handler() : failure(500))
  })
}

const calls = (path: string) =>
  fetchMock.mock.calls.filter((call) => String(call[0]) === `/api/${path}`)

const load = () => renderHook(() => useStudentResults('c1', 's1', 'l1'))

test('[web-course-students/R5-S4] The answers and the course load together, and the answers are read as entries', async () => {
  backend()
  const { result } = load()
  expect(result.current.page).toBe('loading')
  await waitFor(() => expect(result.current.page).toBe('ready'))
  expect(calls(paths.answers)).toHaveLength(1)
  expect(calls(paths.course)).toHaveLength(1)
  expect(result.current.results).toHaveLength(1)
  expect(result.current.results[0].item.title).toBe('Cats')
  expect(result.current.results[0].acceptedAnswers).toEqual([['cat']])
  expect(result.current.focus).toBeUndefined()
})

test('[web-course-students/R5-S7] A 404 of the answers, and a 404 of the course alone, is not found', async () => {
  backend({ [paths.answers]: () => failure(404) })
  const first = load()
  await waitFor(() => expect(first.result.current.page).toBe('notFound'))
  expect(first.result.current.results).toEqual([])
  first.unmount()

  backend({ [paths.course]: () => failure(404) })
  const second = load()
  await waitFor(() => expect(second.result.current.page).toBe('notFound'))
  // the answered items are dropped
  expect(second.result.current.results).toEqual([])
})

test('[web-course-students/R5-S6] A failure of the answers is a load error and a retry reads both again', async () => {
  backend({ [paths.answers]: () => failure(500) })
  const { result } = load()
  await waitFor(() => expect(result.current.page).toBe('failed'))
  expect(result.current.focus).toBeUndefined()

  backend()
  await act(() => result.current.retry())
  expect(result.current.page).toBe('ready')
  expect(result.current.results).toHaveLength(1)
  expect(result.current.focus).toBeDefined()
  // two reads of each: the first load and the retry
  expect(calls(paths.answers)).toHaveLength(2)
  expect(calls(paths.course)).toHaveLength(2)
})

test('[web-course-students/R5-S6] A failed retry stays failed and moves no focus; a retry answered 404 is not found with a focus move', async () => {
  backend({ [paths.answers]: () => failure(500) })
  const { result } = load()
  await waitFor(() => expect(result.current.page).toBe('failed'))

  await act(() => result.current.retry())
  expect(result.current.page).toBe('failed')
  expect(result.current.retrying).toBe(false)
  expect(result.current.focus).toBeUndefined()

  backend({ [paths.answers]: () => failure(404) })
  await act(() => result.current.retry())
  expect(result.current.page).toBe('notFound')
  expect(result.current.focus).toBeDefined()
})

test('[web-course-students/R5-S6] A second press during a pending retry sends nothing', async () => {
  backend({ [paths.answers]: () => failure(500) })
  const { result } = load()
  await waitFor(() => expect(result.current.page).toBe('failed'))
  const before = calls(paths.answers).length

  let release: () => void = () => undefined
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  backend({
    [paths.answers]: async () => {
      await held
      return json([entry('i1')])
    },
  })
  let first!: Promise<void>
  act(() => {
    first = result.current.retry()
    void result.current.retry()
  })
  await waitFor(() => expect(result.current.retrying).toBe(true))
  expect(calls(paths.answers).length - before).toBe(1)
  await act(async () => {
    release()
    await first
  })
  expect(result.current.page).toBe('ready')
})

test('[web-course-students/R6-S8] The content language is the course target language, else its instruction language', async () => {
  backend()
  const target = load()
  await waitFor(() => expect(target.result.current.page).toBe('ready'))
  expect(target.result.current.contentLanguage).toBe('en')
  target.unmount()

  backend({ [paths.course]: () => json(course(null)) })
  const instruction = load()
  await waitFor(() => expect(instruction.result.current.page).toBe('ready'))
  expect(instruction.result.current.contentLanguage).toBe('ru')
})

test('[web-course-students/R6-S8] A failure of the course alone is tolerated: the items are ready with no language', async () => {
  backend({ [paths.course]: () => failure(500) })
  const { result } = load()
  await waitFor(() => expect(result.current.page).toBe('ready'))
  expect(result.current.results).toHaveLength(1)
  expect(result.current.contentLanguage).toBeUndefined()
})

test('[web-course-students/R5-S10] A 401 reaches the session-ended handler', async () => {
  const ended = vi.fn()
  setUnauthorizedHandler(ended)
  backend({ [paths.answers]: () => failure(401) })
  load()
  await waitFor(() => expect(ended).toHaveBeenCalled())
})
