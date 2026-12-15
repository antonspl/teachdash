import i18next from 'i18next'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from '../../../src/App'
import '../../../src/i18n'
import {
  ItemTypesContext,
  type AnyItemTypeEntry,
  type EditorProps,
} from '../../../src/items/registry'
import '../../../src/styles/tokens.css'
import '../../../src/styles/base.css'

// The test registry of web-content-items R15 (design.md decision 8): "Stub ready" starts with
// a payload, "Stub draft" (short name "Stub") with none and gives a draft payload for its
// Editor of two controls, "Value" and "Note". Neither is in the application's registry; this
// fixture folder is test-only and deletable as one unit (mountItemDraft.ts serves it).
type Payload = { value: string; note: string }

i18next.addResources('en', 'translation', {
  'test.stubReady.short': 'Ready',
  'test.stubReady.full': 'Stub ready',
  'test.stubReady.description': 'Starts with a payload.',
  'test.stubDraft.short': 'Stub',
  'test.stubDraft.full': 'Stub draft',
  'test.stubDraft.description': 'Starts with no payload.',
})
i18next.addResources('ru', 'translation', {
  'test.stubReady.short': 'Готовый',
  'test.stubReady.full': 'Готовый элемент',
  'test.stubReady.description': 'Начинается с содержимого.',
  'test.stubDraft.short': 'Черновик',
  'test.stubDraft.full': 'Элемент с черновиком',
  'test.stubDraft.description': 'Начинается без содержимого.',
})

function StubEditor({ payload, onChange, errors }: EditorProps<Payload>) {
  return (
    <div>
      <label>
        Value
        <input
          value={payload.value}
          aria-invalid={errors['payload.value'] ? true : undefined}
          onChange={(event) =>
            onChange({ ...payload, value: event.target.value })
          }
        />
      </label>
      <label>
        Note
        <input
          value={payload.note}
          aria-invalid={errors['payload.note'] ? true : undefined}
          onChange={(event) =>
            onChange({ ...payload, note: event.target.value })
          }
        />
      </label>
    </div>
  )
}

function stubEntry(
  code: string,
  key: string,
  starting: Payload | null,
): AnyItemTypeEntry {
  return {
    code,
    names: {
      short: `test.${key}.short`,
      full: `test.${key}.full`,
      description: `test.${key}.description`,
    },
    icon: 'tTheory',
    initialPayload: () => starting,
    ...(starting === null
      ? { draftPayload: () => ({ value: '', note: '' }) }
      : {}),
    outlineText: (payload: Payload) => payload.value,
    Editor: StubEditor,
    project: (payload: Payload) => payload,
    View: ({ content }: { content: Payload }) => (
      <p>{`Shown ${content.value}`}</p>
    ),
  } as AnyItemTypeEntry
}

const registry: readonly AnyItemTypeEntry[] = [
  stubEntry('stub-ready', 'stubReady', { value: 'x', note: '' }),
  stubEntry('stub-draft', 'stubDraft', null),
]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ItemTypesContext value={registry}>
        <App />
      </ItemTypesContext>
    </BrowserRouter>
  </StrictMode>,
)
