import { useCallback, useState, type FocusEvent } from 'react'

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
type Sources = { focus?: string; action?: string }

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

  const change = useCallback((patch: Sources) => {
    setSources((current) =>
      Object.entries(patch).every(
        ([key, value]) => current[key as keyof Sources] === value,
      )
        ? current
        : { ...current, ...patch },
    )
  }, [])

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
    change({
      focus: event.target.matches(':focus-visible') ? partId : undefined,
    })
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
      partId === selectedPartId
    )
  }

  return { isRevealed, markAction, listProps: { onFocus, onBlur } }
}
