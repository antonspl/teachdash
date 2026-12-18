import { act, cleanup, render, screen } from '@testing-library/react'
import { StrictMode, useLayoutEffect } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import '../i18n'
import { ApiError } from '../api/client'
import en from '../i18n/en.json'
import { DeleteImpactLine } from './DeleteImpactLine'
import { useDeleteImpact, type DeleteImpactRead } from './useDeleteImpact'

// The count's timing rules at unit level: one read per mount, aborted on unmount, an answer
// held while a delete runs, a 404 applied as gone only once released, a 401 changing nothing.

afterEach(() => {
  cleanup()
})

type Read = {
  read: DeleteImpactRead
  signals: AbortSignal[]
  answer: (index: number, count: number) => Promise<void>
  fail: (index: number, failure: unknown) => Promise<void>
}

// A reader whose every read waits until the test answers it.
function heldReads(): Read {
  const signals: AbortSignal[] = []
  const settles: Array<{
    resolve: (count: number) => void
    reject: (failure: unknown) => void
  }> = []
  return {
    signals,
    read: (signal) => {
      signals.push(signal)
      return new Promise<number>((resolve, reject) => {
        settles.push({ resolve, reject })
      })
    },
    answer: (index, count) =>
      act(async () => {
        settles[index].resolve(count)
        await Promise.resolve()
      }),
    fail: (index, failure) =>
      act(async () => {
        settles[index].reject(failure)
        await Promise.resolve()
      }),
  }
}

const notFound = () =>
  new ApiError({ message: 'gone', status: 404, code: 'NOT_FOUND' })
const unauthenticated = () =>
  new ApiError({ message: 'session', status: 401, code: 'UNAUTHENTICATED' })
const serverError = () =>
  new ApiError({ message: 'server', status: 500, code: 'INTERNAL_ERROR' })

let controls: { hold: () => void; release: () => void } = {
  hold: () => undefined,
  release: () => undefined,
}

function Probe({
  read,
  onGone,
}: {
  read: DeleteImpactRead
  onGone: () => void
}) {
  const { impact, hold, release } = useDeleteImpact(read, onGone)
  useLayoutEffect(() => {
    controls = { hold, release }
  }, [hold, release])
  return <DeleteImpactLine impact={impact} pluralKey="lessons.delete.impact" />
}

const three =
  '3\u00a0students lose access to this lesson, and the answers in it are deleted.'

function line() {
  return screen.getByRole('status').textContent
}

test('[web-content-structure/R14-S1] An answer held while the delete runs is dropped when the dialog closes', async () => {
  for (const late of ['count', '404', '404-held'] as const) {
    const reads = heldReads()
    const onGone = vi.fn()
    const view = render(<Probe read={reads.read} onGone={onGone} />)
    act(() => controls.hold())
    if (late === '404-held') await reads.fail(0, notFound())
    // the line keeps "Counting students…" while the delete runs
    expect(line()).toBe(en.deleteImpact.loading)
    // the delete succeeded: the owner closes (unmounts) the dialog
    view.unmount()
    if (late === 'count') await reads.answer(0, 3)
    if (late === '404') await reads.fail(0, notFound())
    expect(reads.signals[0].aborted).toBe(true)
    expect(onGone).not.toHaveBeenCalled()
  }
})

test('[web-content-structure/R14-S2] A held answer is shown once the failed delete releases it', async () => {
  // the count answers while the delete runs
  let reads = heldReads()
  render(<Probe read={reads.read} onGone={() => undefined} />)
  act(() => controls.hold())
  await reads.answer(0, 3)
  expect(line()).toBe(en.deleteImpact.loading)
  act(() => controls.release())
  expect(line()).toBe(three)
  cleanup()

  // the count fails while the delete runs
  reads = heldReads()
  render(<Probe read={reads.read} onGone={() => undefined} />)
  act(() => controls.hold())
  await reads.fail(0, serverError())
  expect(line()).toBe(en.deleteImpact.loading)
  act(() => controls.release())
  expect(line()).toBe(en.deleteImpact.failed)
  cleanup()

  // the count answers only after the delete failed
  reads = heldReads()
  render(<Probe read={reads.read} onGone={() => undefined} />)
  act(() => controls.hold())
  act(() => controls.release())
  expect(line()).toBe(en.deleteImpact.loading)
  await reads.answer(0, 3)
  expect(line()).toBe(three)
  expect(reads.signals).toHaveLength(1)
})

test('[web-content-structure/R14-S3] A held 404 runs the gone path once, when released', async () => {
  const reads = heldReads()
  const onGone = vi.fn()
  render(<Probe read={reads.read} onGone={onGone} />)
  act(() => controls.hold())
  await reads.fail(0, notFound())
  expect(onGone).not.toHaveBeenCalled()
  act(() => controls.release())
  expect(onGone).toHaveBeenCalledTimes(1)
  act(() => controls.release())
  expect(onGone).toHaveBeenCalledTimes(1)
})

test('[web-content-structure/R14-S4] A count 404 runs nothing once the delete 404 closed the dialog', async () => {
  for (const order of ['after', 'while-held'] as const) {
    const reads = heldReads()
    const onGone = vi.fn()
    const view = render(<Probe read={reads.read} onGone={onGone} />)
    act(() => controls.hold())
    if (order === 'while-held') await reads.fail(0, notFound())
    // the delete answered 404: its own gone path closes the dialog
    view.unmount()
    if (order === 'after') await reads.fail(0, notFound())
    expect(onGone).not.toHaveBeenCalled()
  }
})

test('[web-content-structure/R14-S5] Closing the dialog aborts the read and a late answer changes nothing', async () => {
  for (const late of ['count', '404'] as const) {
    const reads = heldReads()
    const onGone = vi.fn()
    const errors = vi.spyOn(console, 'error')
    const view = render(<Probe read={reads.read} onGone={onGone} />)
    expect(reads.signals[0].aborted).toBe(false)
    view.unmount()
    expect(reads.signals[0].aborted).toBe(true)
    if (late === 'count') await reads.answer(0, 3)
    else await reads.fail(0, notFound())
    expect(onGone).not.toHaveBeenCalled()
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  }
})

test('[web-content-structure/R14-S6] An answer for a closed dialog never shows in the next one', async () => {
  for (const first of ['count', '404'] as const) {
    const reads = heldReads()
    const onGone = vi.fn()
    const view = render(<Probe key="first" read={reads.read} onGone={onGone} />)
    view.rerender(<Probe key="second" read={reads.read} onGone={onGone} />)
    expect(reads.signals).toHaveLength(2)
    expect(reads.signals[0].aborted).toBe(true)
    if (first === 'count') await reads.answer(0, 3)
    else await reads.fail(0, notFound())
    expect(line()).toBe(en.deleteImpact.loading)
    expect(onGone).not.toHaveBeenCalled()
    await reads.answer(1, 1)
    expect(line()).toBe(
      '1\u00a0student loses access to this lesson, and the answers in it are deleted.',
    )
    cleanup()
  }
})

test('[web-content-structure/R14-S7] Every mount reads again and keeps nothing from the last one', async () => {
  // the first read answered 3; the reopened dialog reads again and shows only its own answer
  let reads = heldReads()
  let view = render(
    <Probe key="1" read={reads.read} onGone={() => undefined} />,
  )
  await reads.answer(0, 3)
  expect(line()).toBe(three)
  view.rerender(<Probe key="2" read={reads.read} onGone={() => undefined} />)
  expect(reads.signals).toHaveLength(2)
  expect(line()).toBe(en.deleteImpact.loading)
  await reads.answer(1, 0)
  expect(line()).toBe('')
  expect(screen.getByRole('status').childNodes).toHaveLength(0)
  cleanup()

  // the first read is still held when the dialog is reopened, and answers while the second waits
  reads = heldReads()
  view = render(<Probe key="1" read={reads.read} onGone={() => undefined} />)
  view.rerender(<Probe key="2" read={reads.read} onGone={() => undefined} />)
  await reads.answer(0, 3)
  expect(line()).toBe(en.deleteImpact.loading)
  await reads.answer(1, 0)
  expect(line()).toBe('')
})

test('[web-content-structure/R15-S5] A 401 leaves the line on "Counting students…" and runs no gone path', async () => {
  for (const heldAtAnswer of [false, true]) {
    const reads = heldReads()
    const onGone = vi.fn()
    render(<Probe read={reads.read} onGone={onGone} />)
    if (heldAtAnswer) act(() => controls.hold())
    await reads.fail(0, unauthenticated())
    if (heldAtAnswer) act(() => controls.release())
    expect(line()).toBe(en.deleteImpact.loading)
    expect(onGone).not.toHaveBeenCalled()
    cleanup()
  }
})

test('[web-content-structure/R13-S6] A network failure or another status is the failed line', async () => {
  for (const failure of [new TypeError('Failed to fetch'), serverError()]) {
    const reads = heldReads()
    render(<Probe read={reads.read} onGone={() => undefined} />)
    await reads.fail(0, failure)
    expect(line()).toBe(en.deleteImpact.failed)
    expect(reads.signals).toHaveLength(1)
    cleanup()
  }
})

test('StrictMode: the first read is aborted, its answer never applies, and the region is set once', async () => {
  const reads = heldReads()
  const onGone = vi.fn()
  render(
    <StrictMode>
      <Probe read={reads.read} onGone={onGone} />
    </StrictMode>,
  )
  expect(reads.signals).toHaveLength(2)
  expect(reads.signals[0].aborted).toBe(true)
  expect(reads.signals[1].aborted).toBe(false)
  const region = screen.getByRole('status')
  const texts: string[] = []
  const observer = new MutationObserver(() => texts.push(region.textContent))
  observer.observe(region, {
    childList: true,
    subtree: true,
    characterData: true,
  })

  // the aborted first read answers late: nothing changes
  await reads.fail(0, notFound())
  expect(onGone).not.toHaveBeenCalled()
  expect(line()).toBe(en.deleteImpact.loading)

  await reads.answer(1, 3)
  await act(async () => {
    await Promise.resolve()
  })
  observer.disconnect()
  expect(screen.getAllByRole('status')).toHaveLength(1)
  expect(screen.getByRole('status')).toBe(region)
  expect(texts).toEqual([three])
})
