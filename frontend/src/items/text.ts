// The `text` of an item's payload when the payload has one, as stored; anything else is
// undefined. Theory keeps its Markdown there, and an item of a type with no registry entry
// ("Other") shows its first line when it has one.
export function payloadText(payload: unknown): string | undefined {
  const text =
    typeof payload === 'object' && payload !== null && 'text' in payload
      ? (payload as { text: unknown }).text
      : undefined
  return typeof text === 'string' ? text : undefined
}

// The first line of a text that is not blank, trimmed and as written (no Markdown); empty
// when there is no such line.
export function firstLine(text: string | undefined): string {
  return (
    text
      ?.split(/\r\n|\r|\n/)
      .find((line) => line.trim() !== '')
      ?.trim() ?? ''
  )
}
