import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { App } from '../../App'
import en from '../../i18n/en.json'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { trueFalseEntry } from './entry'

// The preview of a true-false item in the editor (web-item-true-false R4-S7 and R4-S8) over
// the application's registry plus the true-false entry (it is registered in a later step), with
// the backend answered by `fetch` stubs.

const fetchMock = vi.fn()
const registry = [...ITEM_TYPES, trueFalseEntry]

// jsdom has no layout: the menu's placement would find its opener off screen.
vi.mock('../../ui/overlayPosition', async (importActual) => ({
  ...(await importActual<typeof import('../../ui/overlayPosition')>()),
  watchOverlayPosition: () => () => {},
}))

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

const itemsPath = 'teacher/courses/c1/lessons/l1/parts/p1/items'
const s = (text: string, answer: string) => ({ text, answer })
const itemOf = (id: string, statements: unknown, position = 1) => ({
  id,
  type: 'true-false',
  title: null,
  payload: { allowNotStated: true, statements },
  position,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})
const A = 'London is the capital of France.'
const B = 'Water boils at 100 degrees Celsius at sea level.'
const C = 'The guide speaks Italian.'
const R2S1 = [s(A, 'false'), s(B, 'true'), s(C, 'not-stated')]

function backend(
  items: unknown[],
  extra: Record<string, () => Response> = {},
  targetLanguage: string | null = null,
) {
  const all: Record<string, () => Response> = {
    'GET me': () =>
      json({
        id: '1',
        name: 'Anna Smith',
        email: 'anna@example.com',
        role: 'TEACHER',
        timeZone: 'UTC',
      }),
    'GET teacher/courses/c1': () =>
      json({
        id: 'c1',
        title: 'English B1',
        instructionLanguage: 'en',
        targetLanguage,
      }),
    'GET teacher/courses/c1/lessons': () =>
      json([{ id: 'l1', title: 'Greetings', position: 1 }]),
    'GET teacher/courses/c1/lessons/l1/parts': () =>
      json([{ id: 'p1', title: 'Vocabulary', position: 1 }]),
    [`GET ${itemsPath}`]: () => json(items),
    ...extra,
  }
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`
    const handler = all[key]
    return Promise.resolve(handler ? handler() : problem(404, 'NOT_FOUND'))
  })
}

const writes = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][]).filter(
    ([, init]) => init?.method && init.method !== 'GET',
  )

const tf = en.items.trueFalse
const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const groupEl = () => within(pane()).getByRole('group', { name: tf.label })
const areaOf = (number: number) =>
  within(groupEl()).getByRole('textbox', {
    name: tf.statementName.replace('{{number}}', String(number)),
  }) as HTMLTextAreaElement
const type = (field: HTMLElement, value: string) =>
  fireEvent.change(field, { target: { value } })
const button = (name: string | RegExp, scope: HTMLElement = pane()) =>
  within(scope).getByRole('button', { name }) as HTMLButtonElement
const setting = () =>
  within(pane()).getByRole('checkbox', {
    name: tf.allowNotStated,
  }) as HTMLInputElement

// The View's fieldsets in the preview box (the editor's rows hold fieldsets too).
const previewBox = () =>
  within(pane()).getByRole('heading', { name: en.items.editor.preview.heading })
    .parentElement!.parentElement as HTMLElement
const sets = () =>
  Array.from(previewBox().querySelectorAll('fieldset')) as HTMLElement[]
const legends = () =>
  sets().map((set) => set.querySelector('legend')!.textContent)
const words = (set: HTMLElement) =>
  Array.from(set.querySelectorAll('label')).map((l) => l.textContent)
const checked = (set: HTMLElement) =>
  (Array.from(set.querySelectorAll('input')) as HTMLInputElement[])
    .filter((input) => input.checked)
    .map((input) => input.closest('label')!.textContent)
const pick = (set: HTMLElement, word: string) =>
  fireEvent.click(
    Array.from(set.querySelectorAll('label span')).find(
      (span) => span.textContent === word,
    )!,
  )

async function open(
  items: unknown[],
  first: string,
  extra: Record<string, () => Response> = {},
) {
  backend(items, extra)
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter
        initialEntries={[`/teacher/courses/c1/lessons/l1?item=${first}`]}
      >
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('group', { name: tf.label })
}

// The item of R2-S1 with "True" picked in statement 1 and "Not stated" in statement 3.
async function openWithPicks() {
  await open([itemOf('t1', R2S1)], 't1')
  expect(legends()).toEqual([A, B, C])
  pick(sets()[0], 'True')
  pick(sets()[2], 'Not stated')
  expect(checked(sets()[0])).toEqual(['True'])
  expect(checked(sets()[2])).toEqual(['Not stated'])
}

test('[web-item-true-false/R4-S7] Typing in a statement drops its own pick and keeps the others', async () => {
  // given the statements of R2-S1 with "True" picked in statement 1 and "Not stated" in 3
  await openWithPicks()

  // when the teacher types "s" at the end of the text of statement 1
  type(areaOf(1), `${A}s`)

  // then the preview reads "...s", its pick is dropped and the pick of statement 3 stays
  await waitFor(() => expect(legends()[0]).toBe(`${A}s`))
  expect(checked(sets()[0])).toEqual([])
  expect(checked(sets()[2])).toEqual(['Not stated'])
  expect(legends()).toEqual([`${A}s`, B, C])
  expect(writes()).toEqual([])
})

test('[web-item-true-false/R4-S7] A changed text of statement 2 and a new statement keep the picks, the new one unpicked', async () => {
  // given the picks of R2-S1
  await openWithPicks()

  // when the text of statement 2 changes
  type(areaOf(2), 'Water boils at 90 degrees.')

  // then the preview shows it and the picks stay
  await waitFor(() => expect(legends()[1]).toBe('Water boils at 90 degrees.'))
  expect(checked(sets()[0])).toEqual(['True'])
  expect(checked(sets()[2])).toEqual(['Not stated'])

  // and when a statement is added and filled it appears unpicked and the picks stay
  fireEvent.click(button(tf.addStatement, groupEl()))
  type(areaOf(4), 'The tour starts at nine.')
  await waitFor(() => expect(sets()).toHaveLength(4))
  expect(legends()[3]).toBe('The tour starts at nine.')
  expect(checked(sets()[3])).toEqual([])
  expect(checked(sets()[0])).toEqual(['True'])
  expect(checked(sets()[2])).toEqual(['Not stated'])
})

test('[web-item-true-false/R4-S7] After "Down: Statement 1" a pick follows its index and its text', async () => {
  // given the picks of R2-S1
  await openWithPicks()

  // when statement 1 is moved down
  fireEvent.click(
    button(
      i18next.t('items.move.downFor', {
        title: tf.statementHeading.replace('{{number}}', '1'),
      }),
    ),
  )

  // then the order is B, A, C: the pick of index 0 is dropped (another text now stands
  // there), the pick of statement 3 stays (the same text at index 2), and the order is stored
  await waitFor(() => expect(legends()).toEqual([B, A, C]))
  expect(checked(sets()[0])).toEqual([])
  expect(checked(sets()[1])).toEqual([])
  expect(checked(sets()[2])).toEqual(['Not stated'])
  expect(writes()).toEqual([])
})

test('[web-item-true-false/R4-S7] The preview shows True and False only while the setting is off, and a dropped pick does not come back', async () => {
  // given the picks of R2-S1
  await openWithPicks()

  // when the setting is unchecked
  fireEvent.click(setting())

  // then the preview shows "True" and "False" only and the pick "Not stated" is dropped
  await waitFor(() => expect(words(sets()[2])).toEqual(['True', 'False']))
  expect(checked(sets()[2])).toEqual([])
  expect(checked(sets()[0])).toEqual(['True'])

  // and when the setting is checked again "Not stated" returns, unchecked
  fireEvent.click(setting())
  await waitFor(() =>
    expect(words(sets()[2])).toEqual(['True', 'False', 'Not stated']),
  )
  expect(checked(sets()[2])).toEqual([])
  expect(checked(sets()[0])).toEqual(['True'])
})

test('[web-item-true-false/R4-S7] A statement with a cleared text is left out and the picks follow their index and text', async () => {
  // given the picks of R2-S1
  await openWithPicks()

  // when the text of statement 2 is cleared
  type(areaOf(2), '')

  // then the preview shows A and C, statement 1 keeps its pick, and the pick of statement 3
  // (index 2, where no statement stands now) is dropped, so C, now at index 1, is unchecked
  await waitFor(() => expect(legends()).toEqual([A, C]))
  expect(checked(sets()[0])).toEqual(['True'])
  expect(checked(sets()[1])).toEqual([])
})

test('[web-item-true-false/R4-S7] The preview shows the statements in the stored order and no answer of the item', async () => {
  // given the item of R2-S1
  await open([itemOf('t1', R2S1)], 't1')

  // when the preview is shown, then the statements stand in the stored order with nothing
  // checked, whatever the editor holds
  expect(legends()).toEqual([A, B, C])
  for (const set of sets()) expect(checked(set)).toEqual([])
  expect(words(sets()[0])).toEqual(['True', 'False', 'Not stated'])
})

test('[web-item-true-false/R4-S8] An item whose texts are cleared shows the muted line, an incomplete item shows its complete statement only', async () => {
  // given a saved item, whose texts the teacher clears
  await open([itemOf('t1', [s(A, 'true'), s(B, 'false')])], 't1')
  type(areaOf(1), '')
  type(areaOf(2), '')

  // when the preview delay passes, then the box holds the muted line and no fieldset
  await waitFor(() =>
    expect(
      within(previewBox()).getByText(en.items.editor.preview.empty),
    ).toBeTruthy(),
  )
  expect(sets()).toHaveLength(0)

  // and in a second run one complete statement and one with a blank text show the complete one
  cleanup()
  await open([itemOf('t1', [s(A, 'true'), s('', 'true')])], 't1')
  expect(legends()).toEqual([A])
  expect(
    within(previewBox()).queryByText(en.items.editor.preview.empty),
  ).toBeNull()
})

test('[web-item-true-false/R4-S8] The preview of a draft shows the muted line of R15-S2 and no box, whatever is typed', async () => {
  // given a new draft of the true-false type
  backend([])
  render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={['/teacher/courses/c1/lessons/l1']}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
  fireEvent.click(await screen.findByRole('button', { name: en.items.add }))
  fireEvent.click(
    within(screen.getByRole('list', { name: en.items.picker.label })).getByRole(
      'button',
      { name: new RegExp(en.items.types.trueFalse.full) },
    ),
  )
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('group', { name: tf.label })

  // when a statement is typed and the preview delay passes
  type(areaOf(1), A)
  await new Promise((resolve) => setTimeout(resolve, 400))

  // then the draft line shows, with no fieldset
  expect(within(pane()).getByText(en.items.draft.preview)).toBeTruthy()
  expect(sets()).toHaveLength(0)
})

test('[web-item-true-false/R4-S8] A confirmed Discard clears the picks made in the preview', async () => {
  // given the item with picks made and a text edited
  await openWithPicks()
  type(areaOf(2), `${B}s`)
  await waitFor(() => expect(legends()[1]).toBe(`${B}s`))

  // when the teacher discards the changes and confirms
  fireEvent.click(button(en.items.editor.discard))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.items.discard.confirm,
    }),
  )

  // then the saved text shows and the picks are gone
  await waitFor(() => expect(areaOf(2).value).toBe(B))
  await waitFor(() => expect(legends()[1]).toBe(B))
  for (const set of sets()) expect(checked(set)).toEqual([])
})

test('[web-item-true-false/R4-S8] "Load saved version" clears the picks made in the preview', async () => {
  // given an item whose Save answers 409, with a pick made and a text edited
  await open([itemOf('t1', R2S1)], 't1', {
    [`PATCH ${itemsPath}/t1`]: () => problem(409, 'VERSION_CONFLICT'),
  })
  pick(sets()[2], 'Not stated')
  type(areaOf(2), `${B}s`)
  await waitFor(() => expect(legends()[1]).toBe(`${B}s`))

  // when the teacher saves, gets the conflict and loads the saved version
  fireEvent.click(button(en.items.editor.save))
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )

  // then the saved text shows and the pick is gone
  await waitFor(() => expect(areaOf(2).value).toBe(B))
  await waitFor(() => expect(checked(sets()[2])).toEqual([]))
})

test('[web-item-true-false/R4-S8] Another item, another true-false item too, shows no pick', async () => {
  // given two true-false items with a pick made in the first
  await open(
    [
      itemOf('t1', R2S1),
      itemOf('t2', [s('The tour starts at nine.', 'true')], 2),
    ],
    't1',
  )
  pick(sets()[0], 'True')

  // when another item is opened and the first again
  const rows = within(
    screen.getByRole('list', { name: 'Items in “Vocabulary”' }),
  ).getAllByRole('button')
  fireEvent.click(rows[1])
  await waitFor(() => expect(areaOf(1).value).toBe('The tour starts at nine.'))

  // then the other item shows no pick, and the first shows none either
  expect(checked(sets()[0])).toEqual([])
  pick(sets()[0], 'False')
  fireEvent.click(rows[0])
  await waitFor(() => expect(areaOf(1).value).toBe(A))
  expect(checked(sets()[0])).toEqual([])
})
