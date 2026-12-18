import {
  createContext,
  use,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react'

// The unsaved-changes guard (web-content-items R8, design.md decision 6). A page with unsaved
// changes registers `{unsaved, ask}`; the navigation outside it (the rail, the profile menu,
// the lesson tree) asks it before it leaves. `ask` opens the page's "Discard changes?" dialog
// and runs `proceed` (the leave) once "Discard changes" is confirmed; "Keep editing" and Escape
// return focus to `opener`. With nothing unsaved, or no page registered, the guard is idle.

/** Opens the page's "Discard changes?"; `proceed` runs once it is confirmed. */
export type LeaveAsk = (proceed: () => void, opener: HTMLElement | null) => void

type Registration = { unsaved: () => boolean; ask: LeaveAsk }

// The page registered now: one at a time (the lesson page). A ref, not state: registering and
// typing re-render nothing in the frame.
const LeaveGuardContext = createContext<RefObject<
  Registration | undefined
> | null>(null)

/** The guard of the signed-in frame: the page inside registers with it. */
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const registrationRef = useRef<Registration>(undefined)
  return (
    <LeaveGuardContext value={registrationRef}>{children}</LeaveGuardContext>
  )
}

/**
 * A plain click: the main button and no modifier key. A Cmd, Ctrl, Shift or Alt click and the
 * middle button are the browser's (a new tab or window, a download): no dialog and no
 * `preventDefault` (R8-S24, R8-S25).
 */
export function isPlainClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

/** For the controls outside the page that leave it (rail links, menu items, tree links). */
export function useLeaveGuard() {
  const registrationRef = use(LeaveGuardContext)
  return {
    /**
     * In a link's `onClick`, before the link's own navigation: on a plain click while the page
     * has unsaved changes it prevents the default, asks, and returns true; `proceed` is the
     * navigation the link would have made. Any other click passes through (false).
     */
    guardClick(
      event: MouseEvent<HTMLElement>,
      proceed: () => void,
      opener: HTMLElement | null = event.currentTarget,
    ): boolean {
      if (event.defaultPrevented || !isPlainClick(event)) return false
      const page = registrationRef?.current
      if (!page?.unsaved()) return false
      event.preventDefault()
      page.ask(proceed, opener)
      return true
    },
    /**
     * For a leave that is not a link (Log out): asks while the page has unsaved changes, else
     * runs `proceed` at once.
     */
    leave(proceed: () => void, opener: HTMLElement | null) {
      const page = registrationRef?.current
      if (page?.unsaved()) page.ask(proceed, opener)
      else proceed()
    },
  }
}

/**
 * The page's side: registers whether it has unsaved changes and how it asks, and listens to
 * `beforeunload` only while there are unsaved changes, so a tab close or a reload shows the
 * browser's own prompt (R8-S27). Browser Back and Forward are not intercepted (#666).
 */
export function useLeaveGuardRegistration(unsaved: boolean, ask: LeaveAsk) {
  const registrationRef = use(LeaveGuardContext)
  const latestRef = useRef({ unsaved, ask })
  useLayoutEffect(() => {
    latestRef.current = { unsaved, ask }
  })
  useLayoutEffect(() => {
    if (!registrationRef) return
    const registration: Registration = {
      unsaved: () => latestRef.current.unsaved,
      ask: (proceed, opener) => latestRef.current.ask(proceed, opener),
    }
    registrationRef.current = registration
    return () => {
      if (registrationRef.current === registration) {
        registrationRef.current = undefined
      }
    }
  }, [registrationRef])
  // A layout effect: the listener leaves in the commit that saves, so a reload right after
  // the save shows no prompt (a passive cleanup ran later).
  useLayoutEffect(() => {
    if (!unsaved) return
    function onBeforeUnload(event: BeforeUnloadEvent) {
      // MDN: `preventDefault()`, plus `returnValue` for older browsers.
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [unsaved])
}
