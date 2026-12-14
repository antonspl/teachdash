import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'

export const SEARCH_DEBOUNCE_MS = 300

// The pause after the last change before the item editor's "How students see it" box follows
// the draft (web-content-items R8-S30, M16).
export const PREVIEW_DEBOUNCE_MS = 300

// Runs `callback` once, `delay` ms after the last `schedule`, with that call's arguments.
// `flush` runs a pending call at once (Enter); `cancel` drops it (a location change the
// search did not make, a pager press). A pending call is dropped on unmount.
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay = SEARCH_DEBOUNCE_MS,
) {
  const latest = useRef(callback)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<Args | null>(null)

  useLayoutEffect(() => {
    latest.current = callback
  })

  const controls = useMemo(() => {
    function cancel() {
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = null
      pending.current = null
    }
    function flush() {
      const args = pending.current
      cancel()
      if (args !== null) latest.current(...args)
    }
    function schedule(...args: Args) {
      if (timer.current !== null) clearTimeout(timer.current)
      pending.current = args
      timer.current = setTimeout(flush, delay)
    }
    return { schedule, flush, cancel }
  }, [delay])

  useEffect(() => controls.cancel, [controls])

  return controls
}
