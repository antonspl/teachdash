import { act, cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import '../i18n'
import { DeleteDialog } from './LessonDialogs'

// The shared delete dialog on its own. With no `impact` it is the plain confirmation: no count
// read, no status region and no count line (design.md decision 5).

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('Without impact the delete dialog reads no count and has no status region or count line', async () => {
  const fetch = vi.fn(() => Promise.reject(new Error('no request expected')))
  vi.stubGlobal('fetch', fetch)
  const send = vi.fn(() => Promise.resolve())
  const onGone = vi.fn()
  const opener = document.createElement('button')
  document.body.append(opener)
  render(
    <DeleteDialog
      heading="Delete “Greetings”?"
      body="The lesson and everything in it are deleted."
      keepLabel="Keep lesson"
      confirmLabel="Delete lesson"
      busyLabel="Deleting…"
      opener={opener}
      send={send}
      onCancel={() => undefined}
      onGone={onGone}
    />,
  )
  await act(async () => {
    await Promise.resolve()
  })

  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('status')).toBeNull()
  expect(
    Array.from(dialog.querySelectorAll('p')).map((p) => p.textContent),
  ).toEqual(['The lesson and everything in it are deleted.'])
  expect(fetch).not.toHaveBeenCalled()

  // the delete itself is unchanged
  await act(async () => {
    within(dialog).getByRole('button', { name: 'Delete lesson' }).click()
    await Promise.resolve()
  })
  expect(send).toHaveBeenCalledTimes(1)
  expect(fetch).not.toHaveBeenCalled()
  expect(onGone).not.toHaveBeenCalled()
})
