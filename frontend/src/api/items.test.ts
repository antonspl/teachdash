import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createItem, deleteItem, listItems, moveItem } from './items'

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

const valid = {
  id: 7,
  type: 'theory',
  title: null,
  payload: { text: 'Use **do/does**.' },
  position: 2,
  version: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-02T10:00:00Z',
}

const base = '/api/teacher/courses/c%201/lessons/l1/parts/p2/items'

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
  return { url, method: init.method ?? 'GET', body: init.body as string }
}

test('items are listed from the part path with string ids', async () => {
  answer([valid])
  const items = await listItems('c 1', 'l1', 'p2')
  expect(items).toEqual([{ ...valid, id: '7' }])
  expect(lastCall()).toMatchObject({ url: base, method: 'GET' })
})

test('an item without a title keeps a null title and a title is kept', async () => {
  answer([valid, { ...valid, id: 8, title: 'Rules' }])
  const items = await listItems('c 1', 'l1', 'p2')
  expect(items.map((item) => item.title)).toEqual([null, 'Rules'])
})

test('an item list answer that is not a list is rejected', async () => {
  answer({ items: [] })
  await expect(listItems('1', '2', '3')).rejects.toThrow('not a list')
})

test.each([
  ['no id', { ...valid, id: undefined }],
  ['no type', { ...valid, type: 5 }],
  ['no position', { ...valid, position: '1' }],
])('an item with %s is rejected', async (_name, item) => {
  answer([valid, item])
  await expect(listItems('1', '2', '3')).rejects.toThrow('not an item')
})

test('an item is created with a POST of the type and the payload and no title', async () => {
  answer(valid, 201)
  const item = await createItem('c 1', 'l1', 'p2', 'theory', {
    text: 'Theory text goes here.',
  })
  expect(item.position).toBe(2)
  expect(lastCall()).toMatchObject({ url: base, method: 'POST' })
  expect(JSON.parse(lastCall().body)).toEqual({
    type: 'theory',
    payload: { text: 'Theory text goes here.' },
  })
})

test('an item is moved with a PATCH of the position and the moved item is returned', async () => {
  answer(valid)
  const moved = await moveItem('c 1', 'l1', 'p2', '7', 3)
  expect(moved.id).toBe('7')
  expect(lastCall()).toMatchObject({
    url: `${base}/7/position`,
    method: 'PATCH',
  })
  expect(JSON.parse(lastCall().body)).toEqual({ position: 3 })
})

test('an item is deleted with a DELETE and a 204 answer', async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
  await expect(deleteItem('c 1', 'l1', 'p2', '7')).resolves.toBeUndefined()
  expect(lastCall()).toMatchObject({ url: `${base}/7`, method: 'DELETE' })
})
