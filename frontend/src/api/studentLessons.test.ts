import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from './client'
import {
  answerProblem,
  getLesson,
  listAnswers,
  submitAnswer,
} from './studentLessons'
import { listMyCourses } from './studentCourses'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function reply(body: unknown, status = 200, type = 'application/json') {
  fetchMock.mockResolvedValue(
    new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': type },
    }),
  )
}

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
  return { url, method: init.method ?? 'GET', body: init.body as string }
}

test('the courses carry both languages, a missing target language is null', async () => {
  reply([
    { id: 1, title: 'A', instructionLanguage: 'en', targetLanguage: 'de' },
    { id: 2, title: 'B', instructionLanguage: 'ru', targetLanguage: null },
  ])
  expect(await listMyCourses()).toEqual([
    { id: '1', title: 'A', instructionLanguage: 'en', targetLanguage: 'de' },
    { id: '2', title: 'B', instructionLanguage: 'ru', targetLanguage: null },
  ])
})

test('a lesson is read in order with string ids and an item of an unknown shape is kept', async () => {
  reply({
    id: 5,
    title: 'Greetings',
    parts: [
      {
        id: 1,
        title: 'Part',
        items: [
          { id: 3, type: 'gap-fill', title: null, content: { segments: [] } },
          'junk',
          { id: 4, type: 7 },
        ],
      },
    ],
  })
  const lesson = await getLesson('c 1', 'l1')
  expect(lastCall()).toMatchObject({
    url: '/api/student/courses/c%201/lessons/l1',
    method: 'GET',
  })
  expect(lesson.id).toBe('5')
  expect(lesson.parts[0].items).toEqual([
    { id: '3', type: 'gap-fill', title: null, content: { segments: [] } },
    { id: '', type: '', title: null, content: null },
    { id: '4', type: '', title: null, content: undefined },
  ])
})

test.each([null, [], 'x', {}, { parts: 'x' }])(
  'a lesson body %j that is not an object with a parts list throws',
  async (body) => {
    reply(body)
    await expect(getLesson('c', 'l')).rejects.toThrow()
  },
)

test('an empty parts list is an empty lesson, not an error', async () => {
  reply({ id: 1, title: 'T', parts: [] })
  expect((await getLesson('c', 'l')).parts).toEqual([])
})

test('the answers are read from the answers path and a body that is not a list throws', async () => {
  reply([
    {
      itemId: 9,
      result: 'wrong',
      answer: ['a'],
      submittedAt: '2026-01-01T10:00:00Z',
      itemChanged: true,
      acceptedAnswers: [['b']],
      marks: ['wrong'],
    },
    null,
  ])
  const answers = await listAnswers('c', 'l')
  expect(lastCall().url).toBe('/api/student/courses/c/lessons/l/answers')
  expect(answers).toEqual([
    {
      itemId: '9',
      result: 'wrong',
      answer: ['a'],
      submittedAt: '2026-01-01T10:00:00Z',
      itemChanged: true,
      acceptedAnswers: [['b']],
      marks: ['wrong'],
    },
  ])
  reply({ answers: [] })
  await expect(listAnswers('c', 'l')).rejects.toThrow()
})

test('an answer is sent with PUT to the item path', async () => {
  reply({ itemId: 4, result: 'correct', submittedAt: '2026-01-01T10:00:00Z' })
  const sent = await submitAnswer('c', 'l', 'i 4', { answer: ['x'] })
  expect(lastCall()).toMatchObject({
    url: '/api/student/courses/c/lessons/l/items/i%204/answer',
    method: 'PUT',
    body: '{"answer":["x"]}',
  })
  expect(sent).toEqual({
    itemId: '4',
    result: 'correct',
    submittedAt: '2026-01-01T10:00:00Z',
  })
})

test('a 400 answer[i] maps to the unit index and an answer code stays apart', async () => {
  reply(
    {
      code: 'VALIDATION_FAILED',
      errors: [
        { field: 'answer[2]', code: 'TOO_LONG' },
        { field: 'answer[0]', code: 'INVALID_TYPE' },
        { field: 'answer[2]', code: 'INVALID_FORMAT' },
        { field: 'answer', code: 'TOO_SHORT' },
        { field: 'other', code: 'REQUIRED' },
      ],
    },
    400,
    'application/problem+json',
  )
  const error = await submitAnswer('c', 'l', 'i', { answer: [] }).catch(
    (failure: unknown) => failure,
  )
  expect(error).toBeInstanceOf(ApiError)
  expect(answerProblem(error as ApiError)).toEqual({
    answer: ['TOO_SHORT'],
    units: { 2: ['TOO_LONG', 'INVALID_FORMAT'], 0: ['INVALID_TYPE'] },
  })
})

test('a 413 whose body is not problem+json is an ApiError with the status and no code', async () => {
  reply('<html>Request Entity Too Large</html>', 413, 'text/html')
  const error = await submitAnswer('c', 'l', 'i', { answer: [] }).catch(
    (failure: unknown) => failure,
  )
  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({
    status: 413,
    code: undefined,
    isProblem: false,
  })
  expect(answerProblem(error as ApiError)).toEqual({ answer: [], units: {} })
})
