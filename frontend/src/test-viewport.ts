// A `matchMedia` stub for unit tests. It answers only the `(min-width: 64rem)` query,
// narrow by default; any other query reports no match and never changes. With the stub
// `matchMedia` exists, so `Tooltip`'s hover logic runs and sees `(hover: hover)` as false.
const WIDE_QUERY = '(min-width: 64rem)'

let wide = false
const wideChanges = new EventTarget()

function matchMediaStub(query: string): MediaQueryList {
  const isWide = query === WIDE_QUERY
  const events = isWide ? wideChanges : new EventTarget()
  return {
    media: query,
    onchange: null,
    get matches() {
      return isWide && wide
    },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    addListener() {},
    removeListener() {},
  } as MediaQueryList
}

export function installViewportStub() {
  window.matchMedia = matchMediaStub
}

/** Sets the layout and fires the `change` event, as a resize across 64rem does. */
export function setWide(value: boolean) {
  if (wide === value) return
  wide = value
  wideChanges.dispatchEvent(new Event('change'))
}

/** Back to narrow, without an event: for the setup's `afterEach`. */
export function resetViewport() {
  wide = false
}
