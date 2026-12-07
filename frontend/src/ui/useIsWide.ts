import { useCallback, useSyncExternalStore } from 'react'

// The 64rem split of the app frame: the rail from here up, the tab bar below.
const WIDE_QUERY = '(min-width: 64rem)'

function getSnapshot() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia(WIDE_QUERY).matches
  )
}

/** True at 64rem and wider; false where `matchMedia` is missing. */
export function useIsWide(beforeChange?: () => void) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const query = window.matchMedia(WIDE_QUERY)
      function handleChange() {
        beforeChange?.()
        onChange()
      }
      query.addEventListener('change', handleChange)
      return () => query.removeEventListener('change', handleChange)
    },
    [beforeChange],
  )
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
