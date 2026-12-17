import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App'
import { onCaughtError } from '../../caughtError'
import { setUiLanguage } from '../../i18n'
import { setWide } from '../../test-viewport'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
} from '../registry'
import { freeTextEntry } from './entry'

// The lesson preview page over the free-text entry (web-item-free-text R4-S5): the typed text
// is local, nothing is sent and the counter follows. The widths against the reading column
// are computed layout, which is in `e2e/itemFreeText.spec.ts`.

const fetchMock = vi.fn()
const registry: readonly AnyItemTypeEntry[] = [...ITEM_TYPES, freeTextEntry]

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
const FREE = {
  prompt: '## Write\n\nDescribe your room.',
  minLength: 20,
  maxLength: 100,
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
        item('i2', 'free-text', 'Your room', FREE),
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

test.each([{ wide: true }, { wide: false }])(
  '[web-item-free-text/R4-S5] The lesson preview page shows the prompt and the text area and sends nothing, wide $wide',
  async ({ wide }) => {
    // given a lesson with a free-text item and a theory item, and the preview page
    backend()
    setWide(wide)
    render(
      <ItemTypesContext value={registry}>
        <MemoryRouter
          initialEntries={['/teacher/courses/c1/lessons/l1/preview']}
        >
          <App />
        </MemoryRouter>
      </ItemTypesContext>,
      { onCaughtError },
    )
    const field = (await screen.findByRole('textbox', {
      name: 'Your answer',
    })) as HTMLTextAreaElement
    const requests = fetchMock.mock.calls.length
    const item =
      field.closest('li') ?? field.closest('section') ?? document.body

    expect(item).not.toBe(document.body)

    // then the item shows its title, the prompt as Markdown and the counter
    expect(screen.getByText('Your room')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Write' }).tagName).toBe('H4')
    const counter = () =>
      document.getElementById(field.getAttribute('aria-describedby')!)!
        .textContent
    expect(counter()).toBe('0 of 100, at least 20')

    // when a text is typed and changed
    fireEvent.change(field, { target: { value: 'My room is small.' } })
    fireEvent.change(field, {
      target: { value: 'My room is small and bright.' },
    })

    // then the typed text stays and the counter follows it
    expect(field.value).toBe('My room is small and bright.')
    expect(counter()).toBe('28 of 100, at least 20')

    // and no request is sent for it
    expect(fetchMock.mock.calls).toHaveLength(requests)

    // and the item has no form and no button, and no `data-*` attribute tells an answer
    expect(item.querySelector('form')).toBeNull()
    expect(item.querySelector('button')).toBeNull()
    for (const element of Array.from(item.querySelectorAll('*'))) {
      expect(
        element.getAttributeNames().filter((name) => name.startsWith('data-')),
      ).toEqual([])
    }
  },
)
