// Brings the current lesson's link into view inside the tree's own scroll container (the
// pane or the drawer) and nowhere else: the page itself never scrolls, and there is no
// smooth scrolling, so reduced motion needs no case of its own.
export function scrollCurrentIntoView(link: HTMLElement | null) {
  const box = link?.closest<HTMLElement>('nav, dialog')
  if (!link || !box) return
  const inner = link.getBoundingClientRect()
  const outer = box.getBoundingClientRect()
  if (outer.height === 0) return
  if (inner.top < outer.top) {
    box.scrollTop -= Math.ceil(outer.top - inner.top)
  } else if (inner.bottom > outer.bottom) {
    box.scrollTop += Math.ceil(inner.bottom - outer.bottom)
  }
}
