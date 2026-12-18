import { useLayoutEffect, useRef, useState } from 'react'

// Focus that waits for the render of the state it follows. A slot is set together with the
// state change that renders its target; `run` (called from a passive effect after every
// commit) consumes it only in a commit later than the one it was set in. Without that, the
// passive effect of an earlier commit, which React flushes before it starts the next render,
// would run the slot against the old DOM and lose it.
export function usePendingFocus() {
  const committed = useRef(0)
  const waiting = useRef<{ focus: () => void; after: number }>(undefined)
  useLayoutEffect(() => {
    committed.current += 1
  })
  const [slot] = useState(() => ({
    set(focus: () => void) {
      waiting.current = { focus, after: committed.current }
    },
    run() {
      const wanted = waiting.current
      if (wanted === undefined || committed.current <= wanted.after) return
      waiting.current = undefined
      wanted.focus()
    },
  }))
  return slot
}
