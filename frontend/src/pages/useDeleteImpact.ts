import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'

// Reads the affected-student count of the content a delete dialog would delete.
export type DeleteImpactRead = (signal: AbortSignal) => Promise<number>

// What the dialog's count line shows: a count of 0 shows no line.
export type DeleteImpactState =
  { kind: 'loading' } | { kind: 'counted'; count: number } | { kind: 'failed' }

type Answer =
  { kind: 'counted'; count: number } | { kind: 'failed' } | { kind: 'gone' }

// Reads the count once per mount of a delete dialog and aborts the read on unmount; nothing is
// kept beyond the mount, so every open reads again and a late answer touches nothing. While a
// delete runs (`hold()` until `release()`), an answer is stored, not applied: the dialog closes
// on a delete's success or 404 and drops it, and releases it when the delete failed. A 404 is
// the content gone and calls `onGone` when it is applied; a 401 changes nothing (the session-ended
// flow of `apiRequest` takes over); any other failure, a malformed body included, is `failed`.
// Nothing in it knows the kind of content: the dialog passes its reader. With no reader (a
// dialog without a count) it reads nothing and nothing ever changes.
export function useDeleteImpact(
  read: DeleteImpactRead | undefined,
  onGone: () => void,
): {
  impact: DeleteImpactState
  hold: () => void
  release: () => void
} {
  const [impact, setImpact] = useState<DeleteImpactState>({ kind: 'loading' })
  const readRef = useRef(read)
  const onGoneRef = useRef(onGone)
  const mounted = useRef(false)
  const held = useRef(false)
  const pending = useRef<Answer | undefined>(undefined)

  useEffect(() => {
    readRef.current = read
    onGoneRef.current = onGone
  })

  const apply = useCallback((answer: Answer) => {
    if (!mounted.current) {
      return
    }
    if (answer.kind === 'gone') {
      onGoneRef.current()
    } else {
      setImpact(answer)
    }
  }, [])

  useEffect(() => {
    const reader = readRef.current
    if (reader === undefined) {
      return
    }
    mounted.current = true
    const controller = new AbortController()
    const settle = (answer: Answer | undefined) => {
      // An answer to an aborted read (the dialog closed, or StrictMode remounted it) is dropped.
      if (controller.signal.aborted || answer === undefined) {
        return
      }
      if (held.current) {
        pending.current = answer
      } else {
        apply(answer)
      }
    }
    reader(controller.signal).then(
      (count) => settle({ kind: 'counted', count }),
      (failure: unknown) => {
        if (failure instanceof ApiError && failure.status === 401) {
          settle(undefined)
        } else if (failure instanceof ApiError && failure.status === 404) {
          settle({ kind: 'gone' })
        } else {
          settle({ kind: 'failed' })
        }
      },
    )
    return () => {
      mounted.current = false
      held.current = false
      pending.current = undefined
      controller.abort()
    }
  }, [apply])

  const hold = useCallback(() => {
    held.current = true
  }, [])

  const release = useCallback(() => {
    held.current = false
    const answer = pending.current
    pending.current = undefined
    if (answer !== undefined) {
      apply(answer)
    }
  }, [apply])

  return { impact, hold, release }
}
