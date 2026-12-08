import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { listTeachers } from './adminTeachers'
import { listCourses } from './courses'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function answerPages(...pages: Response[]) {
  pages.forEach((page) => fetchMock.mockResolvedValueOnce(page))
}

const teacher = (id: string) => ({
  id,
  name: `Teacher ${id}`,
  email: `t${id}@example.com`,
  role: 'TEACHER',
  timeZone: 'UTC',
  active: true,
  hasPassword: true,
})

const course = (id: string) => ({
  id,
  title: `Course ${id}`,
  instructionLanguage: 'en',
  targetLanguage: null,
})

test('listTeachers loads every page until the total is reached', async () => {
  answerPages(
    reply({ items: [teacher('1'), teacher('2')], total: 3 }),
    reply({ items: [teacher('3')], total: 3 }),
  )

  const list = await listTeachers()

  expect(list.map((item) => item.id)).toEqual(['1', '2', '3'])
  expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual([
    '/api/admin/teachers?page=0&size=100',
    '/api/admin/teachers?page=1&size=100',
  ])
})

test('listCourses loads every page until the total is reached', async () => {
  answerPages(
    reply({ items: [course('1')], total: 2 }),
    reply({ items: [course('2')], total: 2 }),
  )

  const list = await listCourses()

  expect(list.map((item) => item.id)).toEqual(['1', '2'])
  expect(String(fetchMock.mock.calls[1][0])).toBe(
    '/api/teacher/courses?page=1&size=100',
  )
})

test('a single page that holds the total is the only request', async () => {
  answerPages(reply({ items: [teacher('1')], total: 1 }))

  await listTeachers()

  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('a bare array is rejected', async () => {
  answerPages(reply([teacher('1')]))
  await expect(listTeachers()).rejects.toThrow()

  answerPages(reply([course('1')]))
  await expect(listCourses()).rejects.toThrow()
})

test('an object without items is rejected', async () => {
  answerPages(reply({ total: 1 }))
  await expect(listTeachers()).rejects.toThrow()

  answerPages(reply({ courses: [course('1')], total: 1 }))
  await expect(listCourses()).rejects.toThrow()
})

test('a failing second page rejects and returns no partial list', async () => {
  answerPages(
    reply({ items: [teacher('1')], total: 2 }),
    reply({ status: 500, code: 'INTERNAL_ERROR' }, 500),
  )

  await expect(listTeachers()).rejects.toThrow()
})

test('a later page that repeats an id keeps it once', async () => {
  answerPages(
    reply({ items: [teacher('1'), teacher('2')], total: 3 }),
    reply({ items: [teacher('2'), teacher('3')], total: 3 }),
  )

  const list = await listTeachers()

  expect(list.map((item) => item.id)).toEqual(['1', '2', '3'])
})

test('an empty later page ends the loop', async () => {
  answerPages(
    reply({ items: [course('1')], total: 5 }),
    reply({ items: [], total: 5 }),
  )

  const list = await listCourses()

  expect(list.map((item) => item.id)).toEqual(['1'])
})
