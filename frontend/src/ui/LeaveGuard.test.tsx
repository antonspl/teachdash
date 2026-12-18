import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useLayoutEffect, type MouseEvent } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  LeaveGuardProvider,
  useLeaveGuard,
  useLeaveGuardRegistration,
  type LeaveAsk,
} from './LeaveGuard'

afterEach(cleanup)

// The unsaved-changes guard of web-content-items R8 (design.md decision 6) on its own: a page
// registers `{unsaved, ask}`, a link outside it asks through `guardClick`.

function Page({ unsaved, ask }: { unsaved: boolean; ask: LeaveAsk }) {
  useLeaveGuardRegistration(unsaved, ask)
  return null
}

function Link({ proceed }: { proceed: () => void }) {
  const guard = useLeaveGuard()
  return (
    <a
      href="/teacher/courses"
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (!guard.guardClick(event, proceed)) {
          // the link's own navigation, as a router link does when nothing prevented it
          event.preventDefault()
          proceed()
        }
      }}
    >
      Courses
    </a>
  )
}

function LogOut({ proceed }: { proceed: () => void }) {
  const guard = useLeaveGuard()
  return (
    <button
      type="button"
      onClick={(event) => guard.leave(proceed, event.currentTarget)}
    >
      Log out
    </button>
  )
}

function frame(unsaved: boolean, ask: LeaveAsk, proceed: () => void) {
  return (
    <StrictMode>
      <LeaveGuardProvider>
        <Page unsaved={unsaved} ask={ask} />
        <Link proceed={proceed} />
        <LogOut proceed={proceed} />
      </LeaveGuardProvider>
    </StrictMode>
  )
}

// A click on the link with the given buttons and keys; true when its default was prevented.
function click(init: MouseEventInit = {}) {
  return !fireEvent.click(screen.getByRole('link'), init)
}

test('[web-content-items/R8-S24] A plain click on a guarded link with unsaved changes is prevented and asks with the link as the opener; a Cmd, Ctrl, Shift, Alt or middle click passes through to the browser', () => {
  // given a page with unsaved changes
  const ask = vi.fn<LeaveAsk>()
  const proceed = vi.fn()
  render(frame(true, ask, proceed))

  // when the teacher clicks the link with a modifier key or the middle button
  for (const init of [
    { metaKey: true },
    { ctrlKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ]) {
    // then nothing asks and the guard leaves the default to the link
    click(init)
    expect(ask, JSON.stringify(init)).not.toHaveBeenCalled()
  }
  expect(proceed).toHaveBeenCalledTimes(5)
  proceed.mockClear()

  // when the teacher clicks it plainly
  const prevented = click()

  // then its default is prevented, the page asks with the link as the opener, and the leave
  // waits for the answer
  expect(prevented).toBe(true)
  expect(ask).toHaveBeenCalledTimes(1)
  expect(ask.mock.calls[0][1]).toBe(screen.getByRole('link'))
  expect(proceed).not.toHaveBeenCalled()
  // and "Discard changes" runs the leave the link would have made
  ask.mock.calls[0][0]()
  expect(proceed).toHaveBeenCalledTimes(1)

  // and a leave that is not a link (Log out) asks the same way, with its button as the opener
  ask.mockClear()
  proceed.mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
  expect(ask).toHaveBeenCalledTimes(1)
  expect(ask.mock.calls[0][1]).toBe(
    screen.getByRole('button', { name: 'Log out' }),
  )
  expect(proceed).not.toHaveBeenCalled()
})

test('[web-content-items/R8-S24] With no unsaved changes, with no page registered or outside the frame the guard is idle', () => {
  const ask = vi.fn<LeaveAsk>()
  const proceed = vi.fn()

  // a page with nothing unsaved
  const view = render(frame(false, ask, proceed))
  click()
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
  expect(ask).not.toHaveBeenCalled()
  expect(proceed).toHaveBeenCalledTimes(2)

  // the page left (unregistered) after its changes were unsaved
  view.rerender(
    <StrictMode>
      <LeaveGuardProvider>
        <Link proceed={proceed} />
      </LeaveGuardProvider>
    </StrictMode>,
  )
  click()
  expect(ask).not.toHaveBeenCalled()
  expect(proceed).toHaveBeenCalledTimes(3)
  cleanup()

  // a link with no frame around it
  render(<Link proceed={proceed} />)
  click()
  expect(proceed).toHaveBeenCalledTimes(4)
})

test('[web-content-items/R8-S27] beforeunload is cancelled only while the page has unsaved changes, and not after it is gone', () => {
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }
  const ask = vi.fn<LeaveAsk>()
  const proceed = vi.fn()

  // with no unsaved changes nothing is asked
  const view = render(frame(false, ask, proceed))
  expect(unload()).toBe(false)

  // after typing the page cancels the event, so the browser shows its own prompt
  view.rerender(frame(true, ask, proceed))
  expect(unload()).toBe(true)

  // after a successful Save or a Discard nothing is asked again
  view.rerender(frame(false, ask, proceed))
  expect(unload()).toBe(false)

  // and a page that leaves with unsaved changes takes its listener with it
  view.rerender(frame(true, ask, proceed))
  expect(unload()).toBe(true)
  view.unmount()
  expect(unload()).toBe(false)
  // the page's own dialog is never asked for it
  expect(ask).not.toHaveBeenCalled()
})

test('[web-content-items/R8-S27] the beforeunload listener is gone in the commit that saves, before any layout effect after it', () => {
  // a passive effect would remove it only after the commit, and a reload in that gap showed
  // the prompt for a page that had just been saved
  const seen: boolean[] = []
  function Probe() {
    useLayoutEffect(() => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      seen.push(event.defaultPrevented)
    })
    return null
  }
  const ask = vi.fn<LeaveAsk>()
  function Both({ unsaved }: { unsaved: boolean }) {
    return (
      <>
        <Page unsaved={unsaved} ask={ask} />
        <Probe />
      </>
    )
  }
  const view = render(<Both unsaved={true} />)
  expect(seen).toEqual([true])
  view.rerender(<Both unsaved={false} />)
  expect(seen).toEqual([true, false])
  view.rerender(<Both unsaved={true} />)
  expect(seen).toEqual([true, false, true])
})
