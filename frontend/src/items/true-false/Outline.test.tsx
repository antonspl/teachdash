import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'

// The outline rows of the lesson page over the application's registry, with the `GET` stubbed
// to the states the backend refuses to store (web-item-true-false R1-S4, the stubbed run): a
// blank first statement, a corrupt payload and four texts that look like markup. The wrapped
// rows and the picker against the real backend are in `e2e/itemTrueFalse.spec.ts`.

const fetchMock = vi.fn()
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
  type: 'true-false',
  title: null,
  payload,
  position: 1,
  version: 1,
  createdAt: '',
  updatedAt: '',
})
const withFirst = (text: string) => ({
  allowNotStated: false,
  statements: [{ text, answer: 'true' }],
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
        item('blank', withFirst('')),
        item('corrupt', { statements: 5 }),
        ...MARKUP.map((text, at) => item(`m${at}`, withFirst(text))),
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

test('[web-item-true-false/R1-S4] A blank or corrupt item shows the short name alone, and markup-like texts are shown literally in the outline rows', async () => {
  backend()
  render(
    <ItemTypesContext value={ITEM_TYPES}>
      <MemoryRouter initialEntries={['/teacher/courses/c1/lessons/l1']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
  const list = await screen.findByRole('list', {
    name: 'Items in “Vocabulary”',
  })
  await within(list).findAllByRole('button')
  // the short name alone for the blank and the corrupt item
  expect(within(list).getAllByRole('button', { name: 'T / F' })).toHaveLength(2)
  // the four texts as the characters typed, no element made from them
  for (const text of MARKUP) {
    const row = within(list).getByRole('button', {
      name: `T / F, ${text}`,
    })
    expect(row.textContent).toContain(text)
    expect(row.querySelector('b, strong, a, .katex, em, code')).toBeNull()
  }
  expect(list.querySelector('b, strong, a, .katex')).toBeNull()
})
