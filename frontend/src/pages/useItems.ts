import { useEffect, useRef, useState } from 'react'
import { listItems, type Item } from '../api/items'
import type { Part } from '../api/parts'

export type PartItems =
  | { status: 'loading' }
  | { status: 'failed'; retrying?: boolean }
  | { status: 'ready'; items: Item[] }

// The items of every part of the lesson. Each part has its own request, state and sequence
// number: a part's answer never touches another part's state, a newer request of the same
// part drops an older answer, and no answer lands after unmount. A 401 is handled by the API
// client (the session-ended flow), so a failure here only marks the part as failed.
//
// `partBusy` tells whether a part action holds the page; the hook's own guard (`hold`) is the
// one in-flight guard of every item request of any part, and it excludes part actions in the
// other direction through `busy`.
export function useItems(
  courseId: string,
  lessonId: string,
  parts: Part[] | undefined,
  partBusy: () => boolean,
) {
  const [state, setState] = useState<Readonly<Record<string, PartItems>>>({})
  const mounted = useRef(false)
  // Parts whose items were requested or placed (a part created later is placed empty).
  const known = useRef(new Set<string>())
  const seq = useRef(new Map<string, number>())
  const held = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function request(partId: string): Promise<boolean> {
    const mine = (seq.current.get(partId) ?? 0) + 1
    seq.current.set(partId, mine)
    let next: PartItems
    try {
      next = {
        status: 'ready',
        items: await listItems(courseId, lessonId, partId),
      }
    } catch {
      next = { status: 'failed' }
    }
    if (!mounted.current || seq.current.get(partId) !== mine) return false
    setState((current) => ({ ...current, [partId]: next }))
    return next.status === 'ready'
  }

  // Every part that has no state yet loads once, all in parallel.
  useEffect(() => {
    if (parts === undefined) return
    const fresh = parts.filter((part) => !known.current.has(part.id))
    if (fresh.length === 0) return
    for (const part of fresh) known.current.add(part.id)
    setState((current) => ({
      ...current,
      ...Object.fromEntries(
        fresh.map((part) => [part.id, { status: 'loading' } as PartItems]),
      ),
    }))
    for (const part of fresh) void request(part.id)
    // The requests read the course and lesson of this mount; the page is keyed by them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts])

  // The one in-flight guard: the release function, or undefined when an item request or a
  // part action already holds the page.
  function hold(): (() => void) | undefined {
    if (held.current || partBusy()) return undefined
    held.current = true
    return () => {
      held.current = false
    }
  }

  // "Try again" of a failed part. Resolves true when the items came back.
  async function retry(partId: string): Promise<boolean> {
    const release = hold()
    if (!release) return false
    // The failure and its button stay on screen while the request runs.
    setState((current) => ({
      ...current,
      [partId]: { status: 'failed', retrying: true },
    }))
    try {
      return await request(partId)
    } finally {
      release()
    }
  }

  // A part created after the page loaded has no items: it is ready and empty, with no request.
  function placeEmpty(partId: string) {
    known.current.add(partId)
    seq.current.set(partId, (seq.current.get(partId) ?? 0) + 1)
    setState((current) => ({
      ...current,
      [partId]: { status: 'ready', items: [] },
    }))
  }

  function of(partId: string): PartItems | undefined {
    return state[partId]
  }

  // The part that holds the item, among the parts whose items have loaded.
  function partOfItem(itemId: string): string | undefined {
    return Object.entries(state).find(
      ([, entry]) =>
        entry.status === 'ready' &&
        entry.items.some((item) => item.id === itemId),
    )?.[0]
  }

  return {
    of,
    retry,
    placeEmpty,
    partOfItem,
    hold,
    busy: () => held.current,
  }
}
