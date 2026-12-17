import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App'
import { onCaughtError } from '../../caughtError'
import { setUiLanguage } from '../../i18n'
import { setWide } from '../../test-viewport'
import { ITEM_TYPES, ItemTypesContext } from '../registry'
import { trueFalseEntry } from './entry'

// The lesson preview page over the true-false entry (web-item-true-false R4-S3 and R4-S9): the
// picks are local, nothing is sent and the radio groups never merge. The entry is registered
// in a later step, so the page gets the application's registry plus it. The widths against the
// reading column are computed layout, which is in `e2e/itemTrueFalse.spec.ts`.

const fetchMock = vi.fn()
const registry = [...ITEM_TYPES, trueFalseEntry]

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
const FIRST = {
  allowNotStated: true,
  statements: [
    { text: 'London is the capital of France.', answer: 'false' },
    { text: 'The guide speaks Italian.', answer: 'not-stated' },
  ],
}
const SECOND = {
  allowNotStated: false,
  statements: [
    { text: 'Water boils at 100 degrees Celsius.', answer: 'true' },
    { text: 'The Earth is flat.', answer: 'false' },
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
        item('i2', 'true-false', 'Facts', FIRST),
        item('i3', 'true-false', null, SECOND),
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
  await screen.findByText('London is the capital of France.')
}

const sets = () =>
  Array.from(document.querySelectorAll('fieldset')) as HTMLFieldSetElement[]
const inputsOf = (set: HTMLElement) =>
  Array.from(set.querySelectorAll('input')) as HTMLInputElement[]
const checked = (set: HTMLElement) =>
  inputsOf(set)
    .filter((input) => input.checked)
    .map((input) => input.closest('label')!.textContent)
// The item's own box: the View's wrapper, then the lesson item.
const itemOf = (set: HTMLElement) => set.parentElement!.parentElement!
const press = (set: HTMLElement, word: string) =>
  fireEvent.click(
    Array.from(set.querySelectorAll('label span')).find(
      (span) => span.textContent === word,
    )!,
  )

test.each([{ wide: true }, { wide: false }])(
  '[web-item-true-false/R4-S9] The lesson preview page shows the statements and sends nothing, wide $wide',
  async ({ wide }) => {
    // given a lesson with true-false items and a theory item, and the preview page
    await open(wide)
    const requests = fetchMock.mock.calls.length
    expect(itemOf(sets()[0]).querySelector('h3')!.textContent).toBe('Facts')

    // then the item shows its title, each statement as a fieldset with its legend and the
    // option boxes in the stored order, with nothing checked; the page mounts the View for the
    // type, where it showed "This item cannot be shown yet."
    expect(screen.getByText('Facts')).toBeTruthy()
    expect(sets().map((s) => s.querySelector('legend')!.textContent)).toEqual([
      'London is the capital of France.',
      'The guide speaks Italian.',
      'Water boils at 100 degrees Celsius.',
      'The Earth is flat.',
    ])
    expect(
      Array.from(sets()[0].querySelectorAll('label')).map((l) => l.textContent),
    ).toEqual(['True', 'False', 'Not stated'])
    expect(
      Array.from(sets()[2].querySelectorAll('label')).map((l) => l.textContent),
    ).toEqual(['True', 'False'])
    expect(sets().flatMap(checked)).toEqual([])
    expect(screen.queryByText('This item cannot be shown yet.')).toBeNull()

    // when an answer is picked in each statement of the first item and the pick is changed
    press(sets()[0], 'False')
    press(sets()[1], 'Not stated')
    press(sets()[0], 'True')

    // then the picks are checked radios
    expect(checked(sets()[0])).toEqual(['True'])
    expect(checked(sets()[1])).toEqual(['Not stated'])

    // and no request is sent for them
    expect(fetchMock.mock.calls).toHaveLength(requests)

    // and the item has no form, no button and no live region, and no `data-*` attribute tells
    // an answer
    for (const set of sets()) {
      const item = itemOf(set)
      expect(item.querySelector('form')).toBeNull()
      expect(item.querySelector('button')).toBeNull()
      expect(item.querySelector('[aria-live], [role="status"]')).toBeNull()
      for (const element of Array.from(item.querySelectorAll('*'))) {
        expect(
          element
            .getAttributeNames()
            .filter((name) => name.startsWith('data-')),
        ).toEqual([])
      }
    }
  },
)

test('[web-item-true-false/R4-S3] Radio groups never merge, in one View or between Views on a page', async () => {
  // given two true-false items on the lesson preview page, each with two statements
  await open(true)
  const names = sets().map((set) => inputsOf(set)[0].name)

  // then each of the four groups has its own `name`, every radio of a group shares it, and
  // the names say nothing of an answer
  expect(new Set(names).size).toBe(4)
  sets().forEach((set, at) => {
    for (const input of inputsOf(set)) expect(input.name).toBe(names[at])
  })
  for (const name of names)
    expect(name).not.toMatch(/true|false|answer|correct/i)

  // when "True" is picked in statement 1 of the first item, "False" in statement 1 of the
  // second and "False" in statement 2 of the first
  press(sets()[0], 'True')
  press(sets()[2], 'False')
  press(sets()[1], 'False')

  // then every pick stays checked in its own group and no pick unchecks another group's radio
  expect(checked(sets()[0])).toEqual(['True'])
  expect(checked(sets()[1])).toEqual(['False'])
  expect(checked(sets()[2])).toEqual(['False'])
  expect(checked(sets()[3])).toEqual([])

  // and a re-render does not change the names
  press(sets()[3], 'True')
  expect(sets().map((set) => inputsOf(set)[0].name)).toEqual(names)
})
