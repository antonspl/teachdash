// The text a View's polite status takes next. A text equal to the current one would change
// nothing in the region and stay silent: the repeat takes one trailing no-break space, which the
// region reads as a change, so a screen reader says the text again (web-item-reorder R3-S9). The
// text with the space is not the text: the next equal text drops it again.
export function nextStatus(before: string, message: string): string {
  return before === message ? `${message}\u00a0` : message
}
