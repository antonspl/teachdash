import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useDebouncedCallback } from './useDebouncedCallback'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function setup() {
  const callback = vi.fn<(text: string) => void>()
  const hook = renderHook(() => useDebouncedCallback(callback))
  return { callback, hook }
}

test('one call per pause, with the last arguments, after 300 ms', () => {
  const { callback, hook } = setup()
  act(() => hook.result.current.schedule('a'))
  act(() => vi.advanceTimersByTime(200))
  act(() => hook.result.current.schedule('an'))
  act(() => vi.advanceTimersByTime(200))
  act(() => hook.result.current.schedule('ann'))
  act(() => vi.advanceTimersByTime(299))
  expect(callback).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(1))
  expect(callback).toHaveBeenCalledTimes(1)
  expect(callback).toHaveBeenCalledWith('ann')
  act(() => vi.advanceTimersByTime(1000))
  expect(callback).toHaveBeenCalledTimes(1)
})

test('flush runs the pending call at once and the timer does not run it again', () => {
  const { callback, hook } = setup()
  act(() => hook.result.current.schedule('ann'))
  act(() => hook.result.current.flush())
  expect(callback).toHaveBeenCalledTimes(1)
  expect(callback).toHaveBeenCalledWith('ann')
  act(() => vi.advanceTimersByTime(1000))
  expect(callback).toHaveBeenCalledTimes(1)
  // nothing pending: flush does nothing
  act(() => hook.result.current.flush())
  expect(callback).toHaveBeenCalledTimes(1)
})

test('cancel drops the pending call', () => {
  const { callback, hook } = setup()
  act(() => hook.result.current.schedule('ann'))
  act(() => hook.result.current.cancel())
  act(() => vi.advanceTimersByTime(1000))
  expect(callback).not.toHaveBeenCalled()
})

test('unmount clears the timer and the newest callback is the one called', () => {
  const first = vi.fn<(text: string) => void>()
  const second = vi.fn<(text: string) => void>()
  const hook = renderHook(({ fn }) => useDebouncedCallback(fn), {
    initialProps: { fn: first },
  })
  act(() => hook.result.current.schedule('a'))
  hook.rerender({ fn: second })
  act(() => vi.advanceTimersByTime(300))
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledWith('a')

  act(() => hook.result.current.schedule('b'))
  hook.unmount()
  act(() => vi.advanceTimersByTime(1000))
  expect(second).toHaveBeenCalledTimes(1)
})
