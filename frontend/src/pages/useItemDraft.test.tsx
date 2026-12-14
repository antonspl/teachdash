import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Item } from '../api/items'
import { jsonEqual, normaliseTitle, useItemDraft } from './useItemDraft'

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 'i1',
    type: 'theory',
    title: 'Greetings',
    payload: { text: 'Hello' },
    position: 1,
    version: 3,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  }
}

function setup(initial: { id: string | undefined; listed: Item | undefined }) {
  return renderHook(
    ({ id, listed }: { id: string | undefined; listed: Item | undefined }) =>
      useItemDraft(id, listed),
    { initialProps: initial },
  )
}

test('A draft starts from the listed item with no unsaved changes', () => {
  const { result } = setup({ id: 'i1', listed: item({ title: null }) })
  expect(result.current).toMatchObject({
    itemId: 'i1',
    base: { title: null, payload: { text: 'Hello' }, version: 3 },
    title: '',
    payload: { text: 'Hello' },
    unsaved: false,
  })
})

test('No selection and an unresolved selection have no draft', () => {
  expect(setup({ id: undefined, listed: undefined }).result.current).toBe(
    undefined,
  )
  expect(setup({ id: 'i1', listed: undefined }).result.current).toBe(undefined)
  // an item that is not the selected one is not drafted
  expect(setup({ id: 'i2', listed: item() }).result.current).toBe(undefined)
})

test('Unsaved compares the normalised title and the payload as JSON', () => {
  const { result } = setup({
    id: 'i1',
    listed: item({ title: null, payload: { a: 1, b: [1, { c: 2 }] } }),
  })
  act(() => result.current!.setTitle('a'))
  expect(result.current!.unsaved).toBe(true)
  act(() => result.current!.setTitle(''))
  expect(result.current!.unsaved).toBe(false)
  // spaces are not trimmed: the backend normalises the title
  act(() => result.current!.setTitle(' '))
  expect(result.current!.unsaved).toBe(true)
  act(() => result.current!.setTitle(''))
  // the same JSON in another key order is no change
  act(() => result.current!.setPayload({ b: [1, { c: 2 }], a: 1 }))
  expect(result.current!.unsaved).toBe(false)
  act(() => result.current!.setPayload({ a: 1, b: [1, { c: 3 }] }))
  expect(result.current!.unsaved).toBe(true)
})

test('A reload keeps an unsaved draft and its base, and a saved draft follows the listed item', () => {
  const { result, rerender } = setup({ id: 'i1', listed: item() })
  act(() => result.current!.setPayload({ text: 'Hello!' }))
  // the item is reloaded with a newer version (another tab saved it meanwhile)
  rerender({
    id: 'i1',
    listed: item({ version: 4, payload: { text: 'Other' } }),
  })
  expect(result.current).toMatchObject({
    base: { version: 3, payload: { text: 'Hello' } },
    payload: { text: 'Hello!' },
    unsaved: true,
  })
  // while the item is unresolved (its part reloading) the draft stays
  rerender({ id: 'i1', listed: undefined })
  expect(result.current).toBe(undefined)
  rerender({ id: 'i1', listed: item({ version: 4 }) })
  expect(result.current!.payload).toEqual({ text: 'Hello!' })
  // with the changes undone the draft follows the listed item and its version
  act(() => result.current!.setPayload({ text: 'Hello' }))
  rerender({ id: 'i1', listed: item({ version: 5, title: 'New' }) })
  expect(result.current).toMatchObject({
    base: { version: 5, title: 'New' },
    title: 'New',
    unsaved: false,
  })
})

test('Another selection drops the draft, and a setter made for another item changes nothing', () => {
  const { result, rerender } = setup({ id: 'i1', listed: item() })
  const forFirst = result.current!
  act(() => forFirst.setPayload({ text: 'Typed' }))
  rerender({ id: 'i2', listed: item({ id: 'i2', title: null }) })
  expect(result.current).toMatchObject({ itemId: 'i2', unsaved: false })
  act(() => forFirst.setPayload({ text: 'Late' }))
  expect(result.current!.payload).toEqual({ text: 'Hello' })
  // back on the first item, its saved state shows
  rerender({ id: 'i1', listed: item() })
  expect(result.current).toMatchObject({
    payload: { text: 'Hello' },
    unsaved: false,
  })
})

test('Discard returns the draft to the saved state', () => {
  const { result } = setup({ id: 'i1', listed: item() })
  act(() => {
    result.current!.setTitle('Hi')
    result.current!.setPayload({ text: 'Hello!' })
  })
  expect(result.current!.unsaved).toBe(true)
  act(() => result.current!.discard())
  expect(result.current).toMatchObject({
    title: 'Greetings',
    payload: { text: 'Hello' },
    unsaved: false,
  })
})

test('normaliseTitle and jsonEqual', () => {
  expect(normaliseTitle('')).toBe(null)
  expect(normaliseTitle(' a ')).toBe(' a ')
  expect(jsonEqual({ a: [1, 2] }, { a: [1, 2] })).toBe(true)
  expect(jsonEqual({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
  expect(jsonEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false)
  expect(jsonEqual([1], { 0: 1 })).toBe(false)
  expect(jsonEqual(null, {})).toBe(false)
  expect(jsonEqual('a', 'a')).toBe(true)
})
