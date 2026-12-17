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
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
} from '../registry'

// The preview of a free-text item in the editor (web-item-free-text R4-S1 and R4-S2), over the
// application's registry through `ItemTypesContext` (it holds the entry), with the backend
// answered by `fetch` stubs.

const fetchMock = vi.fn()
const registry: readonly AnyItemTypeEntry[] = ITEM_TYPES
const NBSP = ' '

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
const itemOf = (id: string, payload: unknown, position = 1) => ({
  id,
  type: 'free-text',
  title: null,
  payload,
  position,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})
const ROOM = 'Describe your room.'
const SAVED = { prompt: ROOM, minLength: 50, maxLength: 500 }

function backend(items: unknown[], extra: Record<string, () => Response> = {}) {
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
        targetLanguage: null,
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

const tr = (key: string) => i18next.t(`items.freeText.${key}`)
const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const field = (name: string) =>
  within(pane()).getByRole('textbox', { name }) as
    HTMLTextAreaElement | HTMLInputElement
const taskField = () => field(tr('promptLabel'))
const answer = () => field(tr('view.answerLabel')) as HTMLTextAreaElement
const type = (target: HTMLElement, value: string) =>
  fireEvent.change(target, { target: { value } })
const counter = () =>
  document.getElementById(answer().getAttribute('aria-describedby')!)!
    .textContent
const button = (name: string | RegExp) =>
  within(pane()).getByRole('button', { name }) as HTMLButtonElement

async function open(items: unknown[], first: string, extra = {}) {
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
  ).findByRole('textbox', { name: tr('promptLabel') })
}

test('[web-item-free-text/R4-S1] The preview follows the typed prompt and limits and keeps the typed answer', async () => {
  // given a saved item with the limits 50 and 500 and "Hello" typed in the preview
  await open([itemOf('f1', SAVED)], 'f1')
  type(answer(), 'Hello')
  expect(counter()).toBe('5 of 500, at least 50')

  // when " Be brief." is typed at the end of the prompt
  type(taskField(), `${ROOM} Be brief.`)

  // then after the preview delay the preview shows the prompt and the counter, Hello stays
  await waitFor(() =>
    expect(within(pane()).getByText(`${ROOM} Be brief.`)).toBeTruthy(),
  )
  expect(counter()).toBe('5 of 500, at least 50')
  expect(answer().value).toBe('Hello')

  // and with the minimum 5 the counter follows
  type(field(tr('minLabel')), '5')
  await waitFor(() => expect(counter()).toBe('5 of 500, at least 5'))
  expect(answer().value).toBe('Hello')

  // and "abc" in the maximum is ignored by the preview, as is the cleared maximum
  type(field(tr('maxLabel')), 'abc')
  await waitFor(() => expect(counter()).toBe(`5${NBSP}characters, at least 5`))
  type(field(tr('maxLabel')), '')
  await waitFor(() => expect(counter()).toBe(`5${NBSP}characters, at least 5`))
  expect(answer().value).toBe('Hello')

  // and the preview shows no error or result and nothing was sent
  expect(answer().getAttribute('aria-invalid')).toBeNull()
  expect(writes()).toEqual([])
})

test('[web-item-free-text/R4-S1] A minimum above the maximum is ignored by the preview and announces nothing', async () => {
  // given the saved limits 50 and 500 and "Hello" typed
  await open([itemOf('f1', SAVED)], 'f1')
  type(answer(), 'Hello')
  const said = () =>
    within(pane())
      .getAllByRole('status')
      .map((s) => s.textContent)
  const before = said()

  // when 600 is typed into the minimum
  type(field(tr('minLabel')), '600')

  // then the counter reads "5 of 500" with no "at least", Hello stays, nothing is announced
  await waitFor(() => expect(counter()).toBe('5 of 500'))
  expect(answer().value).toBe('Hello')
  expect(said()).toEqual(before)
  expect(said().join('')).not.toContain(en.items.freeText.status.short)
})

test('[web-item-free-text/R4-S4] The row of an item whose prompt is not a string shows the short name alone', async () => {
  // given a stored item {"prompt": 5}, as no backend writes but a stale or edited one might
  await open([itemOf('f1', { prompt: 5 })], 'f1')

  // then the page renders and the row's name is "Text" with no ", " and no text after it
  const rows = screen.getAllByRole('button', { name: /^Text/ })
  expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Text'])
})

test('[web-item-free-text/R4-S2] An item whose prompt is cleared shows the muted line and no text area', async () => {
  // given a saved item
  await open([itemOf('f1', SAVED)], 'f1')

  // when the prompt is cleared
  type(taskField(), '')

  // then the box shows the muted line and the View's text area is gone
  await waitFor(() =>
    expect(
      within(pane()).getByText(en.items.editor.preview.empty),
    ).toBeTruthy(),
  )
  expect(
    within(pane()).queryByRole('textbox', { name: tr('view.answerLabel') }),
  ).toBeNull()
})

test('[web-item-free-text/R4-S2] A confirmed Discard clears the text typed in the preview', async () => {
  // given "Hello" typed and the prompt edited
  await open([itemOf('f1', SAVED)], 'f1')
  type(answer(), 'Hello')
  type(taskField(), 'Other prompt.')
  await waitFor(() =>
    expect(within(pane()).getByText('Other prompt.')).toBeTruthy(),
  )

  // when the teacher discards the changes and confirms
  fireEvent.click(button(en.items.editor.discard))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: en.items.discard.confirm,
    }),
  )

  // then the saved prompt shows and the typed text is gone
  await waitFor(() => expect(taskField().value).toBe(ROOM))
  await waitFor(() => expect(answer().value).toBe(''))
})

test('[web-item-free-text/R4-S2] "Load saved version" clears the text typed in the preview', async () => {
  // given an item whose Save answers 409, with "Hello" typed and the prompt edited
  await open([itemOf('f1', SAVED)], 'f1', {
    [`PATCH ${itemsPath}/f1`]: () => problem(409, 'VERSION_CONFLICT'),
  })
  type(answer(), 'Hello')
  type(taskField(), 'Other prompt.')
  await waitFor(() =>
    expect(within(pane()).getByText('Other prompt.')).toBeTruthy(),
  )

  // when the teacher saves, gets the conflict and loads the saved version
  fireEvent.click(button(en.items.editor.save))
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )

  // then the saved prompt shows and the typed text is gone
  await waitFor(() => expect(taskField().value).toBe(ROOM))
  await waitFor(() => expect(answer().value).toBe(''))
})

test('[web-item-free-text/R4-S2] Another item, another free-text item too, shows no typed text', async () => {
  // given two free-text items with "Hello" typed in the first
  await open(
    [itemOf('f1', SAVED), itemOf('f2', { prompt: 'Say hello.' }, 2)],
    'f1',
  )
  type(answer(), 'Hello')

  // when the other item is opened
  const rows = within(
    screen.getByRole('list', { name: 'Items in “Vocabulary”' }),
  ).getAllByRole('button')
  fireEvent.click(rows[1])
  await waitFor(() => expect(taskField().value).toBe('Say hello.'))

  // then it shows no typed text, and the first shows none either when it is opened again
  expect(answer().value).toBe('')
  type(answer(), 'x')
  fireEvent.click(rows[0])
  await waitFor(() => expect(taskField().value).toBe(ROOM))
  expect(answer().value).toBe('')
})
