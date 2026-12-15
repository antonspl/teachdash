import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ItemBoundary } from './ItemBoundary'

afterEach(cleanup)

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

  // and the boundary itself never wrote the error text
  expect(
    logged.mock.calls.filter((call) => String(call[0]).includes('ItemBoundary'))
      .length,
  ).toBeLessThanOrEqual(1)
  logged.mockRestore()
})
