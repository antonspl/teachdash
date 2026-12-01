import { useSyncExternalStore } from 'react'

// The 64rem split of the app frame: the rail from here up, the header below.
const WIDE_QUERY = '(min-width: 64rem)'

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia(WIDE_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

function getSnapshot() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia(WIDE_QUERY).matches
  )
}

/** True at 64rem and wider; false where `matchMedia` is missing. */
export function useIsWide() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
