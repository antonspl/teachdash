// React's own report of an error an error boundary caught. The default writes the error
// itself to the console, and the message of an item's error can hold the student's answer
// (constitution section 5: no answers in logs). Only the kind of error is written.
export function onCaughtError(error: unknown) {
  console.error(
    'A component error was caught by a boundary:',
    error instanceof Error ? error.name : typeof error,
  )
}
