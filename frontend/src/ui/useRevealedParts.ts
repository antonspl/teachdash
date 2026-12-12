import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
} from 'react'

// `PartHead` marks its item with `data-part-id`: that tells which part an element is in.
function partOf(element: EventTarget | null): string | undefined {
  if (!(element instanceof Element)) return undefined
  return (
    element.closest('[data-part-id]')?.getAttribute('data-part-id') ?? undefined
  )
}

// The sources that are state of their own: F, the part holding keyboard focus, and A, the
// part of the last action. S, the part of the selected item, is derived by the caller. Every
// change of F or A goes through `change`, the one place a layout effect can measure around.
// `press` is no source: it keeps the head of a pointer press rendered until its click.
type Sources = { focus?: string; action?: string; press?: string }

// Which part heads show their action lines (R9-S16 to R9-S29). From 64rem a head shows them
// when its part is in a source (S, F or A: at most three parts) or when the caller says it
// is always shown (its items are none, loading or failed); below 64rem every head shows them.
// A hidden head is not rendered, so its buttons leave the tab order.
export function useRevealedParts({
  wide,
  selectedPartId,
}: {
  wide: boolean
  selectedPartId: string | undefined
}) {
  const [sources, setSources] = useState<Sources>({})

  // Scroll compensation (R9-S30 to R9-S32, R9-S37, R9-S38). Before a change that may add or
  // remove action lines above an element, its top is measured; in a layout effect (after
  // layout, before paint) the window scrolls by what the element moved. At the ends of the
  // document the browser clamps the scroll and the element moves by the shortfall.
  const anchor = useRef<{ element: Element; top: number; at: number }>(null)

  const holdPosition = useCallback((element: Element | null) => {
    if (!element?.closest('[data-part-id]')) return
    anchor.current = {
      element,
      top: element.getBoundingClientRect().top,
      at: performance.now(),
    }
  }, [])

  const signature = `${sources.focus}|${sources.action}|${selectedPartId}|${wide}`
  useLayoutEffect(() => {
    const held = anchor.current
    if (!held) return
    // Older than the press that set it (a change that never came): nothing to follow.
    if (performance.now() - held.at > 500) {
      anchor.current = null
      return
    }
    if (!held.element.isConnected) return
    const shift = held.element.getBoundingClientRect().top - held.top
    if (shift === 0) return
    anchor.current = null
    window.scrollBy({ top: shift, behavior: 'instant' })
  }, [signature])

  const change = useCallback(
    (patch: Sources, held: Element | null = document.activeElement) => {
      holdPosition(held)
      setSources((current) =>
        Object.entries(patch).every(
          ([key, value]) => current[key as keyof Sources] === value,
        )
          ? current
          : { ...current, ...patch },
      )
    },
    [holdPosition],
  )

  // A is the part of an item added, moved or deleted, a part renamed or moved, and also of
  // a part whose "Rename" or "Delete" dialog opens or whose "Up" or "Down" is pressed.
  const markAction = useCallback(
    (partId: string) => change({ action: partId }),
    [change],
  )

  // Focus entering a part: F is that part only when the browser shows a focus ring on the
  // target (`:focus-visible`), so a mouse down never reveals a head (R9-S28).
  function onFocus(event: FocusEvent) {
    const partId = partOf(event.target)
    if (partId === undefined) return
    change(
      { focus: event.target.matches(':focus-visible') ? partId : undefined },
      event.target instanceof Element ? event.target : null,
    )
  }

  // A pointer press on the buttons of a head keeps that head rendered until its click has
  // landed: the press may drop F (the button takes focus with no ring, or, in Safari, none
  // at all), and the head must stay under the pointer (R9-S40). The press changes no source,
  // so no other head goes before the click (R9-S41); the click's own action marks A, and a
  // press that the page ignores changes nothing (R3-S26).
  function onPointerDown(event: PointerEvent) {
    if (!(event.target instanceof Element)) return
    if (!event.target.closest('[data-head-actions]')) return
    const partId = partOf(event.target)
    if (partId === undefined) return
    setSources((current) => ({ ...current, press: partId }))
    // After the click (its handlers have run) or a cancelled press.
    const release = () => {
      window.removeEventListener('click', release)
      window.removeEventListener('pointercancel', release)
      setSources((current) =>
        current.press === partId ? { ...current, press: undefined } : current,
      )
    }
    window.addEventListener('click', release)
    window.addEventListener('pointercancel', release)
  }

  // Focus leaving the parts clears F; focus moving into a part (also another one) is
  // settled by its own focus event, so the buttons about to take focus stay rendered.
  function onBlur(event: FocusEvent) {
    if (partOf(event.relatedTarget) !== undefined) return
    change({ focus: undefined })
  }

  function isRevealed(partId: string, always: boolean) {
    if (!wide || always) return true
    return (
      partId === sources.focus ||
      partId === sources.action ||
      partId === sources.press ||
      partId === selectedPartId
    )
  }

  return {
    isRevealed,
    markAction,
    holdPosition,
    listProps: { onFocus, onBlur, onPointerDown },
  }
}
