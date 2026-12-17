import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { reorderEntry } from './entry'

// The outline rows of the lesson page over a registry that holds the reorder entry (it is
// registered in group 5), with the `GET` stubbed to the states the backend refuses to store
// (web-item-reorder R1-S4, the stubbed run): an entry with no unit, a corrupt payload and four
// texts that look like markup. The wrapped rows and the picker against the real backend are in
// `e2e/itemReorder.spec.ts`.

const fetchMock = vi.fn()
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== reorderEntry.code),
  reorderEntry,
]
const P = 'teacher/courses/c1/lessons/l1/parts'

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  setWide(true)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

const item = (id: string, payload: unknown) => ({
  id,
  type: 'reorder',
  title: null,
  payload,
  position: 1,
  version: 1,
  createdAt: '',
  updatedAt: '',
})
const MARKUP = ['<b>x</b>', '**a**', '$$a$$', '[l](u)']

function backend() {
  const all: Record<string, () => Response> = {
    me: () =>
      Response.json({
        id: '1',
        name: 'Tess Teacher',
        email: 't@example.com',
        role: 'TEACHER',
        timeZone: 'UTC',
        nativeLanguage: 'en',
      }),
    'teacher/courses/c1': () =>
      Response.json({
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'en',
        targetLanguage: null,
      }),
    'teacher/courses/c1/lessons': () =>
      Response.json([{ id: 'l1', title: 'Greetings', position: 1 }]),
    [P]: () =>
      Response.json([
        {
          id: 'p1',
          title: 'Vocabulary',
          position: 1,
          createdAt: '',
          updatedAt: '',
        },
      ]),
    [`${P}/p1/items`]: () =>
      Response.json([
        item('empty', { mode: 'words', entries: [{ units: [] }] }),
        item('corrupt', { entries: 5 }),
        item('markup', { mode: 'words', entries: [{ units: MARKUP }] }),
      ]),
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '').split('?')[0]]
    return Promise.resolve(
      handler
        ? handler()
        : new Response(JSON.stringify({ status: 404, code: 'NOT_FOUND' }), {
            status: 404,
            headers: { 'Content-Type': 'application/problem+json' },
          }),
    )
  })
}

test('[web-item-reorder/R1-S4] An empty or corrupt item shows the short name alone, and markup-like units are shown literally in the outline row', async () => {
  backend()
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={['/teacher/courses/c1/lessons/l1']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
  const list = await screen.findByRole('list', {
    name: 'Items in “Vocabulary”',
  })
  await within(list).findAllByRole('button')

  // the short name alone for the item with no unit and for the corrupt one
  expect(within(list).getAllByRole('button', { name: 'Order' })).toHaveLength(2)

  // the four units as the characters typed, joined by single spaces, no element made from them
  const row = within(list).getByRole('button', {
    name: `Order, ${MARKUP.join(' ')}`,
  })
  expect(row.textContent).toContain(MARKUP.join(' '))
  expect(row.querySelector('b, strong, a, .katex, em, code')).toBeNull()
  expect(list.querySelector('b, strong, a, .katex')).toBeNull()
})
