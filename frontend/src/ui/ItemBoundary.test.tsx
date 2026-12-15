import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { onCaughtError } from '../caughtError'
import { ItemBoundary } from './ItemBoundary'

afterEach(cleanup)

// A plain object is shown with JSON.stringify (String gives `[object Object]`); a value
// JSON cannot serialise (a cycle) falls back to String.
function stringify(value: object) {
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function Thrower({ fail }: { fail: boolean }) {
  if (fail) throw new Error('broken')
  return <p>shown</p>
}

test('[web-student-content/R3-S4] A boundary shows its fallback for a throwing child, resets on a new key and logs nothing of its own', () => {
  // given a child that throws
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  const view = render(
    <ItemBoundary resetKeys={['a', 1]} fallback={<p>fallback</p>}>
      <Thrower fail />
    </ItemBoundary>,
    { onCaughtError },
  )

  // then the fallback shows
  expect(screen.getByText('fallback')).toBeTruthy()

  // when the same key comes again with a child that works, the fallback stays
  view.rerender(
    <ItemBoundary resetKeys={['a', 1]} fallback={<p>fallback</p>}>
      <Thrower fail={false} />
    </ItemBoundary>,
  )
  expect(screen.getByText('fallback')).toBeTruthy()

  // when the item id or the content changes, the child is tried again
  view.rerender(
    <ItemBoundary resetKeys={['a', 2]} fallback={<p>fallback</p>}>
      <Thrower fail={false} />
    </ItemBoundary>,
  )
  expect(screen.getByText('shown')).toBeTruthy()
  expect(screen.queryByText('fallback')).toBeNull()

  // and neither the boundary nor React wrote the error text, message or stack
  const text = logged.mock.calls
    .flat()
    .map((arg) =>
      arg instanceof Error
        ? `${arg}${arg.message}${arg.stack}`
        : typeof arg === 'object' && arg !== null
          ? stringify(arg)
          : String(arg),
    )
    .join('\n')
  expect(text).not.toContain('broken')
  logged.mockRestore()
})
