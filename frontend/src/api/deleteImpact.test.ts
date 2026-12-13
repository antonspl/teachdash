import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  itemDeleteImpact,
  lessonDeleteImpact,
  partDeleteImpact,
} from './deleteImpact'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function answer(body: unknown, status = 200) {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
  return { url, method: init.method ?? 'GET', signal: init.signal }
}

test('the lesson, part and item counts are read from their delete-impact paths with the signal', async () => {
  const signal = new AbortController().signal
  answer({ affectedStudents: 3 })

  expect(await lessonDeleteImpact('c 1', 'l1', signal)).toBe(3)
  expect(lastCall()).toEqual({
    url: '/api/teacher/courses/c%201/lessons/l1/delete-impact',
    method: 'GET',
    signal,
  })

  answer({ affectedStudents: 0 })
  expect(await partDeleteImpact('c1', 'l1', 'p/1', signal)).toBe(0)
  expect(lastCall()).toEqual({
    url: '/api/teacher/courses/c1/lessons/l1/parts/p%2F1/delete-impact',
    method: 'GET',
    signal,
  })

  answer({ affectedStudents: 21 })
  expect(await itemDeleteImpact('c1', 'l1', 'p1', 'i1', signal)).toBe(21)
  expect(lastCall()).toEqual({
    url: '/api/teacher/courses/c1/lessons/l1/parts/p1/items/i1/delete-impact',
    method: 'GET',
    signal,
  })
})

test.each([
  ['no count', {}],
  ['a negative count', { affectedStudents: -1 }],
  ['a count as a string', { affectedStudents: '3' }],
  ['a fractional count', { affectedStudents: 1.5 }],
  ['no object', null],
])(
  '[web-content-structure/R13-S6] a 200 body with %s is a failed read',
  async (_name, body) => {
    const signal = new AbortController().signal
    answer(body)
    await expect(lessonDeleteImpact('c1', 'l1', signal)).rejects.toThrow(
      'not a delete impact',
    )
    answer(body)
    await expect(partDeleteImpact('c1', 'l1', 'p1', signal)).rejects.toThrow(
      'not a delete impact',
    )
    answer(body)
    await expect(
      itemDeleteImpact('c1', 'l1', 'p1', 'i1', signal),
    ).rejects.toThrow('not a delete impact')
  },
)

test('an aborted read rejects with the abort, not as a failed count', async () => {
  const controller = new AbortController()
  fetchMock.mockImplementation(
    (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () =>
          reject(new DOMException('Aborted', 'AbortError')),
        )
      }),
  )
  const read = lessonDeleteImpact('c1', 'l1', controller.signal)
  controller.abort()
  await expect(read).rejects.toMatchObject({ name: 'AbortError' })
})
