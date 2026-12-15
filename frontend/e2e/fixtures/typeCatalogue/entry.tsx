import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from '../../../src/App'
import '../../../src/i18n'
import { CATALOGUE } from '../../../src/items/catalogue'
import {
  ItemTypesContext,
  type AnyItemTypeEntry,
} from '../../../src/items/registry'
import { icons } from '../../../src/ui/icons'
import '../../../src/styles/tokens.css'
import '../../../src/styles/base.css'
import './sheet.css'

// The test registry of web-content-items R13 (design.md decision 8): an entry for each of the
// 19 types of the catalogue, with the catalogue's own names, description and icon and a stub
// editor. It is not the application's registry; this folder is test-only and deletable as one
// unit (mountTypeCatalogue.ts serves it). The marker below is searched for in `frontend/dist`
// after the build (R13-S4): it must never be found there.
export const FIXTURE_MARKER = 'teachdash-fixture-type-catalogue-registry'

function StubEditor() {
  return <div data-fixture={FIXTURE_MARKER} />
}

const registry: readonly AnyItemTypeEntry[] = CATALOGUE.map(
  ({ code, icon, names }) =>
    ({
      code,
      names,
      icon,
      initialPayload: () => ({}),
      outlineText: () => '',
      Editor: StubEditor,
      project: (payload: unknown) => payload,
      View: () => null,
    }) as AnyItemTypeEntry,
)

// The icon sheet (shot S1): the 19 icons at 20 and 80 px, each with its code.
function IconSheet() {
  return (
    <ul className="sheet" data-fixture={FIXTURE_MARKER}>
      {CATALOGUE.map(({ code, icon }) => {
        const Icon = icons[icon]
        return (
          <li key={code} className="cell">
            <span className="name">{`${code} (${icon})`}</span>
            <span>
              <Icon />
            </span>
            <span className="big">
              <Icon />
            </span>
          </li>
        )
      })}
    </ul>
  )
}

const sheet = location.pathname.endsWith('/icons')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {sheet ? (
      <IconSheet />
    ) : (
      <BrowserRouter>
        <ItemTypesContext value={registry}>
          <App />
        </ItemTypesContext>
      </BrowserRouter>
    )}
  </StrictMode>,
)
