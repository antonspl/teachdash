import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App'
import { onCaughtError } from '../../caughtError'
import { setUiLanguage } from '../../i18n'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { reorderEntry } from './entry'

// The lesson preview page over the reorder entry (web-item-reorder R4-S4): the picks are local,
// nothing is sent and no attribute tells the correct order. The page gets a registry that holds
// the entry (it is registered in group 5). The widths against the reading column are computed
// layout, which is in `e2e/itemReorder.spec.ts`.

const fetchMock = vi.fn()
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== reorderEntry.code),
  reorderEntry,
]

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await setUiLanguage('en')
})

const P = 'teacher/courses/c1/lessons/l1/parts'
const item = (
  id: string,
  type: string,
  title: string | null,
  payload: unknown,
) => ({
  id,
  type,
  title,
  payload,
  position: 1,
  version: 1,
  createdAt: '',
  updatedAt: '',
})
const FIRST = 'First, the water boils at one hundred degrees.'
const SECOND = 'Then the steam rises from the pot.'
const THIRD = 'The cook turns the heat down.'
const REORDER = {
  mode: 'sentences',
  entries: [
    { units: [FIRST, SECOND], hint: 'Boiling water' },
    { units: [THIRD, 'Then the soup is ready.'] },
  ],
}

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
    languages: () => Response.json([{ code: 'en', content: false }]),
    'teacher/courses/c1': () =>
      Response.json({
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'ru',
        targetLanguage: 'en',
      }),
    'teacher/courses/c1/lessons': () =>
      Response.json([{ id: 'l1', title: 'Present Simple', position: 1 }]),
    [P]: () =>
      Response.json([
        {
          id: 'p1',
          title: 'Warm-up',
          position: 1,
          createdAt: '',
          updatedAt: '',
        },
      ]),
    [`${P}/p1/items`]: () =>
      Response.json([
        item('i1', 'theory', 'Hello', { text: 'Say **hello**.' }),
        item('i2', 'reorder', 'Cooking', REORDER),
      ]),
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[String(url).replace('/api/', '').split('?')[0]]
    return Promise.resolve(
      handler
        ? handler()
        : new Response(
            JSON.stringify({ status: 401, code: 'UNAUTHENTICATED' }),
            {
              status: 401,
              headers: { 'Content-Type': 'application/problem+json' },
            },
          ),
    )
  })
}

async function open(wide: boolean) {
  backend()
  setWide(wide)
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={['/teacher/courses/c1/lessons/l1/preview']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
    { onCaughtError },
  )
  await screen.findByText('Boiling water')
}

const lines = () => screen.getAllByRole('list', { name: 'Your answer' })
const banks = () =>
  screen.getAllByRole('list', { name: 'Sentences to choose from' })
const texts = (list: HTMLElement) =>
  Array.from(list.querySelectorAll('button')).map((b) => b.textContent)
const press = (list: HTMLElement, name: string) =>
  fireEvent.click(
    Array.from(list.querySelectorAll('button')).find(
      (b) => b.textContent === name,
    )!,
  )
// The item's own box: the nearest ancestor of the View that holds the item's title.
const itemBox = () => {
  let box: HTMLElement | null = lines()[0]
  while (box && !box.querySelector('h3')) box = box.parentElement
  return box!
}

test.each([{ wide: true }, { wide: false }])(
  '[web-item-reorder/R4-S4] The lesson preview page shows the exercises and sends nothing, wide $wide',
  async ({ wide }) => {
    // given a lesson with a reorder item of two entries (sentences) and a theory item, and the
    // preview page
    await open(wide)
    const requests = fetchMock.mock.calls.length

    // then the item shows its title, the instruction line and each exercise with its line,
    // hint, units and "Start again", the units in the order `project` gives them; the page
    // mounts the View for the type, where it showed "This item cannot be shown yet."
    expect(itemBox().querySelector('h3')!.textContent).toBe('Cooking')
    expect(
      screen.getByText(
        'Select the sentences in the correct order. Select a sentence in your answer to take it back.',
      ),
    ).toBeTruthy()
    expect(
      screen.getAllByRole('group').map((g) => g.firstElementChild!.textContent),
    ).toEqual(['Exercise 1', 'Exercise 2'])
    expect(screen.getByText('Boiling water')).toBeTruthy()
    expect(texts(banks()[0]).sort()).toEqual([FIRST, SECOND].sort())
    expect(texts(banks()[0])).not.toEqual([FIRST, SECOND])
    expect(texts(banks()[1]).sort()).toEqual(
      [THIRD, 'Then the soup is ready.'].sort(),
    )
    expect(screen.getAllByRole('button', { name: 'Start again' })).toHaveLength(
      2,
    )
    expect(screen.queryByText('This item cannot be shown yet.')).toBeNull()

    // when a unit is placed in each exercise, one is taken back and "Start again" is pressed
    press(banks()[0], FIRST)
    press(banks()[1], THIRD)
    expect(texts(lines()[0])).toEqual([FIRST])
    expect(texts(lines()[1])).toEqual([THIRD])
    press(lines()[0], FIRST)
    expect(texts(lines()[0])).toEqual([])
    fireEvent.click(screen.getAllByRole('button', { name: 'Start again' })[1])
    expect(texts(lines()[1])).toEqual([])

    // then no request is sent for the presses
    expect(fetchMock.mock.calls).toHaveLength(requests)

    // and nothing but the hidden status is live, the item has no form and no button besides the
    // unit buttons and "Start again", and no data-* attribute tells the order
    const box = itemBox()
    expect(box.querySelectorAll('[aria-live], [role="status"]')).toHaveLength(1)
    expect(box.querySelector('form')).toBeNull()
    for (const button of Array.from(box.querySelectorAll('button'))) {
      expect([
        FIRST,
        SECOND,
        THIRD,
        'Then the soup is ready.',
        'Start again',
      ]).toContain(button.textContent)
    }
    for (const element of Array.from(box.querySelectorAll('*'))) {
      expect(
        element.getAttributeNames().filter((name) => name.startsWith('data-')),
      ).toEqual([])
    }
  },
)
