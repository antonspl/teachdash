import type { ItemTypeEntry, ViewProps } from '../registry'
import { firstLine } from '../text'
import { GapFillEditor, type GapFillPayload } from './Editor'

// The content of a gap-fill item for a student: the text segments and a gap with no answers
// (web-content-items R9-S3; the mirror of item-gap-fill R1-S8 and R1-S9).
export type GapFillContent = {
  segments: ({ type: 'text'; text: string } | { type: 'gap' })[]
}

function segmentsOf(payload: unknown): unknown[] {
  const segments =
    typeof payload === 'object' && payload !== null
      ? (payload as { segments?: unknown }).segments
      : undefined
  return Array.isArray(segments) ? segments : []
}

function typeOf(segment: unknown): unknown {
  return typeof segment === 'object' && segment !== null
    ? (segment as { type?: unknown }).type
    : undefined
}

// The row's text: the segments joined with each gap as `___`, then the first non-blank line;
// a corrupt payload or segment never throws (R11-S6).
function outlineText(payload: GapFillPayload | null): string {
  return firstLine(
    segmentsOf(payload)
      .map((segment) =>
        typeOf(segment) === 'gap'
          ? '___'
          : typeOf(segment) === 'text' &&
              typeof (segment as { text?: unknown }).text === 'string'
            ? (segment as { text: string }).text
            : '',
      )
      .join(''),
  )
}

function project(payload: GapFillPayload | null): GapFillContent {
  const segments: GapFillContent['segments'] = []
  for (const segment of segmentsOf(payload)) {
    if (typeOf(segment) === 'gap') {
      segments.push({ type: 'gap' })
    } else if (
      typeOf(segment) === 'text' &&
      typeof (segment as { text?: unknown }).text === 'string'
    ) {
      segments.push({ type: 'text', text: (segment as { text: string }).text })
    }
  }
  return { segments }
}

// A placeholder until the student preview of #120 task 3.3: the text with each gap as `___`.
function GapFillView({ content }: ViewProps<GapFillContent, unknown>) {
  return (
    <p>
      {content.segments
        .map((segment) => (segment.type === 'gap' ? '___' : segment.text))
        .join('')}
    </p>
  )
}

export const gapFillEntry: ItemTypeEntry<GapFillPayload, GapFillContent> = {
  code: 'gap-fill',
  names: {
    short: 'items.types.gapFill.short',
    full: 'items.types.gapFill.full',
    description: 'items.types.gapFill.description',
  },
  icon: 'tType',
  // No valid payload exists before a gap is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ segments: [] }),
  outlineText,
  Editor: GapFillEditor,
  project,
  View: GapFillView,
}
