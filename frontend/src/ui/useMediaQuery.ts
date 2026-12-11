import { useCallback, useSyncExternalStore } from 'react'

// The builder's 80rem split: the lesson tree sits in place from here up, and is a drawer
// from 64rem (the rail split of `useIsWide`) to here.
export const TREE_IN_PLACE_QUERY = '(min-width: 80rem)'

/** True while the query matches; false where `matchMedia` is missing. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () =>
      typeof window.matchMedia === 'function' &&
      window.matchMedia(query).matches,
    () => false,
  )
}
