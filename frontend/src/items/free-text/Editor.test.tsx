import {
  act,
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
import ru from '../../i18n/ru.json'
import { setWide } from '../../test-viewport'
import { catalogueRowOf } from '../catalogue'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
  type EditorProps,
  type PayloadErrors,
} from '../registry'
import { FreeTextEditor, type FreeTextPayload } from './Editor'
import styles from './Editor.module.css'

// The Written answer Editor over a test registry (web-item-free-text R1 and R2): the lesson
// page with the backend answered by `fetch` stubs. The tests give the page the free-text entry
// with its Editor wrapped in a spy (so the payload and the registered check can be read),
// through `ItemTypesContext`; the application's own entry is registered in a later group.

const fetchMock = vi.fn()

const emitted: FreeTextPayload[] = []
const checks: (PayloadErrors | null | undefined)[] = []

function SpiedEditor(props: EditorProps<FreeTextPayload>) {
  return (
    <FreeTextEditor
      {...props}
      onChange={(payload) => {
        emitted.push(payload)
        props.onChange(payload)
      }}
      registerCheck={(check) =>
        props.registerCheck(
          check
            ? () => {
                const found = check()
                checks.push(found)
                return found
              }
            : null,
        )
      }
    />
  )
}

const row = catalogueRowOf('free-text')
const freeTextEntry: AnyItemTypeEntry = {
  code: row.code,
  names: row.names,
  icon: row.icon,
  initialPayload: () => ({ prompt: 'Write the task for students here.' }),
  outlineText: () => '',
  Editor: SpiedEditor,
  project: (payload: unknown) => payload,
  View: () => null,
}
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== row.code),
  freeTextEntry,
]

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
  emitted.length = 0
  checks.length = 0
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
const invalid = (errors: { field: string; code: string }[]) =>
  new Response(
    JSON.stringify({ status: 400, code: 'VALIDATION_FAILED', errors }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )

const itemsPath = 'teacher/courses/c1/lessons/l1/parts/p1/items'
const NBSP = '\u00a0'

function itemOf(payload: unknown, version = 1) {
  return {
    id: 'f1',
    type: 'free-text',
    title: null,
    payload,
    position: 1,
    version,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

type Route = (init?: RequestInit) => Response | Promise<Response>
const bodies: unknown[] = []

function backend(
  items: unknown[],
  routes: Record<string, Route> = {},
  targetLanguage: string | null = null,
) {
  const all: Record<string, Route> = {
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
    ...routes,
  }
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`
    if (init?.method && init.method !== 'GET' && init.body) {
      bodies.push(JSON.parse(String(init.body)))
    }
    const handler = all[key]
    return Promise.resolve(handler ? handler(init) : problem(404, 'NOT_FOUND'))
  })
  bodies.length = 0
}

// A Save that succeeds with the payload it was sent.
const savesAs: Route = (init) =>
  json(itemOf(JSON.parse(String(init?.body)).payload, 2))
const patch = `PATCH ${itemsPath}/f1`

const writes = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][])
    .map(
      ([url, init]) =>
        `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`,
    )
    .filter((call) => !call.startsWith('GET '))
const sentPayload = (at = 0) => (bodies[at] as { payload: unknown }).payload

function open(query: string) {
  return render(
    <ItemTypesContext value={registry}>
      <MemoryRouter initialEntries={[`/teacher/courses/c1/lessons/l1${query}`]}>
        <App />
      </MemoryRouter>
    </ItemTypesContext>,
  )
}

const pane = () => screen.getByRole('region', { name: /^(Item|Элемент)$/ })
const bundle = () => (i18next.language === 'ru' ? ru : en)
const tr = (key: string, values?: Record<string, unknown>) =>
  i18next.t(`items.freeText.${key}`, values) as string
const field = (name: string) =>
  within(pane()).getByRole('textbox', { name }) as
    HTMLInputElement | HTMLTextAreaElement
const prompt = () => field(tr('promptLabel')) as HTMLTextAreaElement
const minimum = () => field(tr('minLabel')) as HTMLInputElement
const maximum = () => field(tr('maxLabel')) as HTMLInputElement
const button = (name: string) =>
  within(pane()).getByRole('button', { name }) as HTMLButtonElement
const saveButton = () => button(bundle().items.editor.save)
const discardButton = () => button(bundle().items.editor.discard)
const note = () =>
  saveButton().closest('footer')!.lastElementChild as HTMLElement
const title = () =>
  within(pane()).getByRole('textbox', {
    name: bundle().items.editor.titleLabel,
  }) as HTMLInputElement
const touch = () => fireEvent.change(title(), { target: { value: 'Words' } })
const type = (target: HTMLElement, value: string) =>
  fireEvent.change(target, { target: { value } })
const leave = (target: HTMLElement) => act(() => target.blur())
const sent = (at = -1) => emitted.at(at) as Record<string, unknown>
const banner = () => within(pane()).queryByRole('alert')

async function press() {
  saveButton().focus()
  fireEvent.click(saveButton())
}

// The message under a field: the described-by element that carries the alert icon.
const messageOf = (target: HTMLElement) => {
  const ids = (target.getAttribute('aria-describedby') ?? '').split(' ')
  const found = ids
    .map((id) => document.getElementById(id))
    .find((element) => element?.querySelector('svg'))
  return found ? found.textContent : null
}
const hintOf = (target: HTMLElement) => {
  const ids = (target.getAttribute('aria-describedby') ?? '').split(' ')
  return ids
    .map((id) => document.getElementById(id))
    .find((element) => element && !element.querySelector('svg'))?.textContent
}
// The fields marked invalid, by name, in document order.
const marked = () =>
  (
    [
      ['prompt', prompt()],
      ['minLength', minimum()],
      ['maxLength', maximum()],
    ] as const
  )
    .filter(([, element]) => element.getAttribute('aria-invalid') === 'true')
    .map(([name]) => name)

async function openSaved(
  payload: unknown,
  routes: Record<string, Route> = {},
  targetLanguage: string | null = null,
) {
  backend([itemOf(payload)], routes, targetLanguage)
  open('?item=f1')
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('textbox', { name: tr('promptLabel') })
}

const day = 'Describe your day in 3 to 5 sentences.'
const dayRu = 'Опишите свой день в 3-5 предложениях.'
const room = 'Describe your room.'

// ---- R1: the fields -------------------------------------------------------------------

test.each([
  { ui: 'en' as const, text: day, targetLanguage: 'en' },
  { ui: 'ru' as const, text: dayRu, targetLanguage: 'ru' },
])(
  '[web-item-free-text/R1-S2] The editor is a task text area and two limit inputs with named controls, UI language $ui',
  async ({ ui, text, targetLanguage }) => {
    await i18next.changeLanguage(ui)
    await openSaved(
      { prompt: text, minLength: 50, maxLength: 500 },
      {},
      targetLanguage,
    )
    const area = prompt()
    expect(area.tagName).toBe('TEXTAREA')
    expect(area.value).toBe(text)
    expect(area.rows).toBe(6)
    expect(area.getAttribute('lang')).toBe(targetLanguage)
    for (const name of ['maxlength', 'required', 'placeholder']) {
      expect(area.hasAttribute(name), name).toBe(false)
    }
    expect(area.getAttribute('aria-describedby')).toBeNull()
    expect(tr('promptLabel')).toBe(ui === 'ru' ? 'Задание' : 'Task')

    const min = minimum()
    const max = maximum()
    expect(min.value).toBe('50')
    expect(max.value).toBe('500')
    expect(tr('minLabel')).toBe(
      ui === 'ru'
        ? 'Минимальная длина (необязательно)'
        : 'Minimum length (optional)',
    )
    expect(tr('maxLabel')).toBe(
      ui === 'ru'
        ? 'Максимальная длина (необязательно)'
        : 'Maximum length (optional)',
    )
    for (const input of [min, max]) {
      expect(input.getAttribute('type')).toBe('text')
      expect(input.getAttribute('inputmode')).toBe('numeric')
      expect(input.getAttribute('autocomplete')).toBe('off')
      expect(input.getAttribute('autocorrect')).toBe('off')
      expect(input.getAttribute('autocapitalize')).toBe('off')
      expect(input.getAttribute('spellcheck')).toBe('false')
      for (const name of ['maxlength', 'placeholder']) {
        expect(input.hasAttribute(name), name).toBe(false)
      }
    }
    const number = ui === 'ru' ? `10${NBSP}000` : '10,000'
    const unit = ui === 'ru' ? 'символов' : 'characters'
    expect(hintOf(min)).toBe(
      ui === 'ru'
        ? `От 1 до ${number}${NBSP}${unit}. Если поле пустое, минимума нет.`
        : `1 to ${number}${NBSP}${unit}. Leave empty for no minimum.`,
    )
    expect(hintOf(max)).toBe(
      ui === 'ru'
        ? `От 1 до ${number}${NBSP}${unit}. Если поле пустое, допустимо до ${number}.`
        : `1 to ${number}${NBSP}${unit}. Leave empty to allow up to ${number}.`,
    )
    // a paste is not prevented
    for (const target of [area, min, max]) {
      expect(fireEvent.paste(target)).toBe(true)
    }
    // the order is Task, minimum, maximum
    const order = within(pane()).getAllByRole('textbox')
    expect(order.indexOf(area)).toBeLessThan(order.indexOf(min))
    expect(order.indexOf(min)).toBeLessThan(order.indexOf(max))
    expect(emitted).toEqual([])
  },
)

test('[web-item-free-text/R1-S2] An item with no limit keys shows both limit inputs empty', async () => {
  await openSaved({ prompt: room })
  expect(prompt().value).toBe(room)
  expect(minimum().value).toBe('')
  expect(maximum().value).toBe('')
  expect(emitted).toEqual([])
})

test('[web-item-free-text/R1-S4] Typing emits the prompt as typed and the limits as numbers when they are digits, mounting emits nothing', async () => {
  await openSaved({ prompt: room, minLength: 50, maxLength: 500 })
  expect(emitted).toEqual([])
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  type(prompt(), `${room}x`)
  expect(emitted).toHaveLength(1)
  expect(sent()).toEqual({ prompt: `${room}x`, minLength: 50, maxLength: 500 })
  expect(note().textContent).toBe(en.items.editor.note.unsaved)
  type(prompt(), room)
  expect(emitted).toHaveLength(2)
  expect(sent()).toEqual({ prompt: room, minLength: 50, maxLength: 500 })
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  // a line break and a second line, nothing trimmed
  type(prompt(), `${room}\nSecond line `)
  expect(sent().prompt).toBe(`${room}\nSecond line `)

  // a cleared minimum leaves no key (never null, never an empty string)
  type(minimum(), '')
  expect(sent()).toEqual({
    prompt: `${room}\nSecond line `,
    maxLength: 500,
  })
  expect('minLength' in sent()).toBe(false)

  // `007` is the number 7, shown as typed
  type(minimum(), '007')
  expect(sent().minLength).toBe(7)
  expect(minimum().value).toBe('007')

  // outer whitespace is trimmed in the payload at once and in the field on blur
  maximum().focus()
  type(maximum(), ' 12 ')
  expect(sent().maxLength).toBe(12)
  expect(maximum().value).toBe(' 12 ')
  const count = emitted.length
  leave(maximum())
  expect(maximum().value).toBe('12')
  // the blur changed no payload: nothing was emitted by it
  expect(emitted).toHaveLength(count)

  // text that is not all digits goes out as the raw string, never dropped
  type(minimum(), 'abc')
  expect(sent().minLength).toBe('abc')
  type(maximum(), '1e3')
  expect(sent().maxLength).toBe('1e3')
  expect(minimum().value).toBe('abc')
  expect(maximum().value).toBe('1e3')
  expect(writes()).toEqual([])
})

function Resync({
  payload,
  onChange,
}: {
  payload: FreeTextPayload
  onChange: (payload: FreeTextPayload) => void
}) {
  return (
    <FreeTextEditor
      payload={payload}
      onChange={onChange}
      errors={{}}
      lang="en"
      onBusy={() => {}}
      registerCheck={() => {}}
    />
  )
}

test('[web-item-free-text/R1-S5] A payload that equals the fields by their emitted form keeps them as typed, one that differs is shown', async () => {
  const onChange = vi.fn()
  const view = render(
    <Resync payload={{ prompt: room, minLength: 7 }} onChange={onChange} />,
  )
  const min = screen.getByRole('textbox', {
    name: en.items.freeText.minLabel,
  }) as HTMLInputElement
  const area = screen.getByRole('textbox', {
    name: en.items.freeText.promptLabel,
  }) as HTMLTextAreaElement
  type(min, '007')
  expect(onChange).toHaveBeenLastCalledWith({ prompt: room, minLength: 7 })
  // the payload as it was sent: `007` and 7 are the same, so the field keeps what was typed
  view.rerender(
    <Resync payload={{ prompt: room, minLength: 7 }} onChange={onChange} />,
  )
  expect(min.value).toBe('007')
  // another prompt: the fields are rewritten, the inputs stay mounted
  view.rerender(
    <Resync
      payload={{ prompt: 'Other', minLength: 9, maxLength: 'x' }}
      onChange={onChange}
    />,
  )
  expect(
    screen.getByRole('textbox', { name: en.items.freeText.minLabel }),
  ).toBe(min)
  expect(area.value).toBe('Other')
  expect(min.value).toBe('9')
  expect(
    (
      screen.getByRole('textbox', {
        name: en.items.freeText.maxLabel,
      }) as HTMLInputElement
    ).value,
  ).toBe('x')
  // a payload of another shape settles on empty fields and does not loop
  view.rerender(
    <Resync
      payload={{ prompt: 5, minLength: null, maxLength: {} }}
      onChange={onChange}
    />,
  )
  expect(area.value).toBe('')
  expect(min.value).toBe('')
  expect(
    (
      screen.getByRole('textbox', {
        name: en.items.freeText.maxLabel,
      }) as HTMLInputElement
    ).value,
  ).toBe('')
  expect(onChange).toHaveBeenCalledTimes(1)
})

test('[web-item-free-text/R1-S5] Typing and a Save keep the texts, the caret and the focus, Discard shows the saved payload', async () => {
  await openSaved({ prompt: room, minLength: 50 }, { [patch]: savesAs })
  const area = prompt()
  type(minimum(), '007')
  area.focus()
  type(area, `${room}!`)
  area.setSelectionRange(3, 3)
  expect(minimum().value).toBe('007')
  expect(document.activeElement).toBe(area)
  expect(prompt()).toBe(area)
  expect(area.selectionStart).toBe(3)

  await press()
  await waitFor(() =>
    expect(note().textContent).toBe(en.items.editor.note.saved),
  )
  expect(writes()).toEqual([patch])
  expect(sentPayload()).toEqual({ prompt: `${room}!`, minLength: 7 })
  expect(minimum().value).toBe('007')
  expect(prompt()).toBe(area)
  expect(area.value).toBe(`${room}!`)
  cleanup()

  // Discard: the saved limits as numbers, a missing limit as an empty field, messages gone
  await openSaved({ prompt: room, minLength: 50 })
  type(prompt(), '')
  type(maximum(), 'abc')
  await press()
  await waitFor(() => expect(marked()).toEqual(['prompt', 'maxLength']))
  fireEvent.click(discardButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(prompt().value).toBe(room))
  expect(minimum().value).toBe('50')
  expect(maximum().value).toBe('')
  expect(marked()).toEqual([])
})

test('[web-item-free-text/R1-S5] "Load saved version" shows the saved payload', async () => {
  await openSaved(
    { prompt: 'Mine' },
    {
      [patch]: () => problem(409, 'VERSION_CONFLICT'),
      [`GET ${itemsPath}`]: () =>
        json([itemOf({ prompt: 'Saved elsewhere', maxLength: 9 }, 4)]),
    },
  )
  type(prompt(), 'Mine too')
  await press()
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(prompt().value).toBe('Saved elsewhere'))
  expect(maximum().value).toBe('9')
})

// ---- R2: the check and the messages ------------------------------------------------------

const m = {
  en: {
    prompt: 'Enter the task.',
    range: 'Enter a whole number from 1 to 10,000.',
    order: 'Enter a maximum of 500 or more.',
    long: `The task is longer than 20,000${NBSP}characters. Shorten it.`,
  },
  ru: {
    prompt: 'Введите задание.',
    range: `Введите целое число от 1 до 10${NBSP}000.`,
    order: 'Введите максимум не меньше 500.',
    long: `Задание длиннее 20${NBSP}000${NBSP}символов. Сократите его.`,
  },
}
const generic = (code: string) => i18next.t(`fieldErrors.${code}`) as string

test.each([
  { run: 'cleared', value: '', ui: 'en' as const },
  { run: 'spaces and line breaks', value: ' \n\r\n  ', ui: 'en' as const },
  { run: 'cleared in Russian', value: '', ui: 'ru' as const },
])(
  '[web-item-free-text/R2-S1] A blank prompt stops the Save with a message under the text area ($run)',
  async ({ value, ui }) => {
    await i18next.changeLanguage(ui)
    await openSaved({ prompt: room })
    type(prompt(), value)
    await press()
    await waitFor(() => expect(marked()).toEqual(['prompt']))
    expect(checks.at(-1)).toEqual({ 'payload.prompt': ['REQUIRED'] })
    expect(writes()).toEqual([])
    expect(messageOf(prompt())).toBe(m[ui].prompt)
    expect(prompt().getAttribute('aria-invalid')).toBe('true')
    expect(within(pane()).queryByRole('alert')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(prompt()))
    expect(saveButton().textContent).toBe(bundle().items.editor.save)
    expect(note().textContent).toBe(bundle().items.editor.note.unsaved)
  },
)

test('[web-item-free-text/R2-S1] A prompt that is U+00A0 alone is accepted as the backend accepts it', async () => {
  await openSaved({ prompt: room }, { [patch]: savesAs })
  type(prompt(), NBSP)
  await press()
  await waitFor(() => expect(writes()).toEqual([patch]))
  expect(checks.at(-1)).toBeNull()
  expect(marked()).toEqual([])
  expect(sentPayload()).toEqual({ prompt: NBSP })
})

const refused = [
  ['0', 'INVALID_FORMAT'],
  ['000', 'INVALID_FORMAT'],
  ['10001', 'INVALID_FORMAT'],
  ['99999999999', 'INVALID_FORMAT'],
  ['-3', 'INVALID_TYPE'],
  ['5.0', 'INVALID_TYPE'],
  ['1e3', 'INVALID_TYPE'],
  ['+5', 'INVALID_TYPE'],
  ['1,5', 'INVALID_TYPE'],
  ['1 000', 'INVALID_TYPE'],
  ['٣', 'INVALID_TYPE'],
  ['５', 'INVALID_TYPE'],
  ['abc', 'INVALID_TYPE'],
]

test.each(
  refused.flatMap(([value, code]) =>
    (['minLength', 'maxLength'] as const).map((which) => ({
      value,
      code,
      which,
    })),
  ),
)(
  '[web-item-free-text/R2-S2] The limit $which "$value" stops the Save with $code and a message under its hint',
  async ({ value, code, which }) => {
    await openSaved({ prompt: room })
    type(which === 'minLength' ? minimum() : maximum(), value)
    await press()
    await waitFor(() => expect(marked()).toEqual([which]))
    expect(checks.at(-1)).toEqual({ [`payload.${which}`]: [code] })
    expect(writes()).toEqual([])
    const input = which === 'minLength' ? minimum() : maximum()
    expect(messageOf(input)).toBe(m.en.range)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    // described by its hint first, then its message
    const ids = input.getAttribute('aria-describedby')!.split(' ')
    expect(ids).toHaveLength(2)
    expect(document.getElementById(ids[0])!.querySelector('svg')).toBeNull()
    expect(banner()).toBeNull()
  },
)

test.each([{ value: '0' }, { value: 'abc' }])(
  '[web-item-free-text/R2-S2] The limit "$value" in Russian shows the Russian message',
  async ({ value }) => {
    await i18next.changeLanguage('ru')
    await openSaved({ prompt: room })
    type(minimum(), value)
    await press()
    await waitFor(() => expect(marked()).toEqual(['minLength']))
    expect(messageOf(minimum())).toBe(m.ru.range)
  },
)

test.each([
  { value: '1', sent: 1 },
  { value: '10000', sent: 10000 },
  { value: '007', sent: 7 },
  { value: ' 12 ', sent: 12 },
  { value: '', sent: undefined },
])(
  '[web-item-free-text/R2-S2] The limit "$value" is accepted and sent as $sent',
  async ({ value, sent: expected }) => {
    await openSaved({ prompt: room }, { [patch]: savesAs })
    type(maximum(), value)
    touch()
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(checks.at(-1)).toBeNull()
    expect(marked()).toEqual([])
    const payload = sentPayload() as Record<string, unknown>
    expect(payload.maxLength).toBe(expected)
    expect('maxLength' in payload).toBe(expected !== undefined)
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-free-text/R2-S3] A minimum above the maximum is refused at the maximum, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    await openSaved({ prompt: room })
    type(minimum(), '500')
    type(maximum(), '50')
    await press()
    await waitFor(() => expect(marked()).toEqual(['maxLength']))
    expect(checks.at(-1)).toEqual({ 'payload.maxLength': ['INVALID_FORMAT'] })
    expect(messageOf(maximum())).toBe(m[ui].order)
    expect(minimum().hasAttribute('aria-invalid')).toBe(false)
    expect(messageOf(minimum())).toBeNull()
    expect(writes()).toEqual([])
  },
)

test.each([
  { min: '50', max: '50' },
  { min: '10', max: '' },
  { min: '', max: '5' },
])(
  '[web-item-free-text/R2-S3] The pair "$min" and "$max" is accepted',
  async ({ min, max }) => {
    await openSaved({ prompt: room }, { [patch]: savesAs })
    type(minimum(), min)
    type(maximum(), max)
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    expect(checks.at(-1)).toBeNull()
    expect(marked()).toEqual([])
  },
)

test.each([
  { min: '50', max: 'abc', which: 'maxLength' },
  { min: '0', max: '5', which: 'minLength' },
])(
  '[web-item-free-text/R2-S3] The order is checked only when both limits are valid ("$min", "$max")',
  async ({ min, max, which }) => {
    await openSaved({ prompt: room })
    type(minimum(), min)
    type(maximum(), max)
    await press()
    await waitFor(() => expect(marked()).toEqual([which]))
    const input = which === 'minLength' ? minimum() : maximum()
    expect(messageOf(input)).toBe(m.en.range)
  },
)

test('[web-item-free-text/R2-S4] Everything the check finds is shown at once, focus goes once to the first marked field', async () => {
  await openSaved({ prompt: room })
  type(prompt(), '')
  type(minimum(), '0')
  type(maximum(), '10001')
  await press()
  await waitFor(() =>
    expect(marked()).toEqual(['prompt', 'minLength', 'maxLength']),
  )
  expect(checks.at(-1)).toEqual({
    'payload.prompt': ['REQUIRED'],
    'payload.minLength': ['INVALID_FORMAT'],
    'payload.maxLength': ['INVALID_FORMAT'],
  })
  expect(messageOf(prompt())).toBe(m.en.prompt)
  expect(messageOf(minimum())).toBe(m.en.range)
  expect(messageOf(maximum())).toBe(m.en.range)
  expect(writes()).toEqual([])
  await waitFor(() => expect(document.activeElement).toBe(prompt()))
  expect(banner()).toBeNull()
  // typing does not take the focus again
  minimum().focus()
  type(minimum(), '00')
  expect(document.activeElement).toBe(minimum())

  type(prompt(), 'Hello')
  await press()
  await waitFor(() => expect(marked()).toEqual(['minLength', 'maxLength']))
  expect(messageOf(prompt())).toBeNull()
  await waitFor(() => expect(document.activeElement).toBe(minimum()))
  cleanup()

  // Enter in the minimum submits the form through the same check
  await openSaved({ prompt: room })
  type(minimum(), '0')
  type(maximum(), '10001')
  minimum().focus()
  fireEvent.submit(minimum().form!)
  await waitFor(() => expect(marked()).toEqual(['minLength', 'maxLength']))
  expect(writes()).toEqual([])
  await waitFor(() => expect(document.activeElement).toBe(minimum()))
})

const cases = [
  { path: 'prompt', code: 'REQUIRED', where: 'prompt', text: 'prompt' },
  { path: 'prompt', code: 'TOO_LONG', where: 'prompt', text: 'long' },
  {
    path: 'minLength',
    code: 'INVALID_FORMAT',
    where: 'minLength',
    text: 'range',
  },
  {
    path: 'minLength',
    code: 'INVALID_TYPE',
    where: 'minLength',
    text: 'range',
  },
  {
    path: 'maxLength',
    code: 'INVALID_FORMAT',
    where: 'maxLength',
    text: 'range',
  },
  {
    path: 'maxLength',
    code: 'INVALID_TYPE',
    where: 'maxLength',
    text: 'range',
  },
] as const

test.each(
  cases.flatMap((each) =>
    (['en', 'ru'] as const).map((ui) => ({ ...each, ui })),
  ),
)(
  '[web-item-free-text/R2-S5] A 400 with $code at $path is mapped to its field, UI language $ui',
  async ({ path, code, where, text, ui }) => {
    await i18next.changeLanguage(ui)
    await openSaved(
      { prompt: room, minLength: 10, maxLength: 20 },
      {
        [patch]: () => invalid([{ field: `payload.${path}`, code }]),
      },
    )
    touch()
    type(prompt(), 'Typed text')
    await press()
    await waitFor(() => expect(marked()).toEqual([where]))
    const target = {
      prompt: prompt(),
      minLength: minimum(),
      maxLength: maximum(),
    }[where]
    expect(messageOf(target)).toBe(m[ui][text])
    expect(prompt().value).toBe('Typed text')
    expect(banner()).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(target))
  },
)

test.each([
  { path: 'prompt', code: 'INVALID_FORMAT' },
  { path: 'prompt', code: 'INVALID_TYPE' },
  { path: 'minLength', code: 'REQUIRED' },
  { path: 'minLength', code: 'TOO_SHORT' },
  { path: 'maxLength', code: 'TOO_LONG' },
])(
  '[web-item-free-text/R2-S5] $code at $path shows the generic message of its key',
  async ({ path, code }) => {
    await openSaved(
      { prompt: room, minLength: 10, maxLength: 20 },
      { [patch]: () => invalid([{ field: `payload.${path}`, code }]) },
    )
    touch()
    await press()
    await waitFor(() => expect(marked()).toHaveLength(1))
    const target = {
      prompt: prompt(),
      minLength: minimum(),
      maxLength: maximum(),
    }[path as 'prompt' | 'minLength' | 'maxLength']
    expect(messageOf(target)).toBe(generic(code))
  },
)

test.each([
  { run: 'the bare payload', field: 'payload', code: 'INVALID_FORMAT' },
  { run: 'an unknown field', field: 'payload.extra', code: 'UNKNOWN_FIELD' },
])(
  '[web-item-free-text/R2-S5] An error the Editor cannot place ($run) marks no control and the banner shows it',
  async ({ field: path, code }) => {
    await openSaved(
      { prompt: room },
      { [patch]: () => invalid([{ field: path, code }]) },
    )
    touch()
    await press()
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(banner()!.textContent).toBe(en.errors.VALIDATION_FAILED)
    expect(marked()).toEqual([])
  },
)

test('[web-item-free-text/R2-S6] The check and a 400 read the same, the order message comes from the Save-press snapshot', async () => {
  await openSaved({ prompt: room, minLength: 500, maxLength: 50 })
  touch()
  await press()
  await waitFor(() => expect(marked()).toEqual(['maxLength']))
  expect(checks.at(-1)).toEqual({ 'payload.maxLength': ['INVALID_FORMAT'] })
  expect(messageOf(maximum())).toBe(m.en.order)
  // typing a valid maximum leaves the message: it is built once, not a live check
  type(maximum(), '600')
  expect(messageOf(maximum())).toBe(m.en.order)
  cleanup()

  // the same keys given through the `errors` prop, as a 400 delivers them, over the same values
  const onChange = vi.fn()
  const props = (payload: FreeTextPayload) => (
    <FreeTextEditor
      payload={payload}
      onChange={onChange}
      errors={{ 'payload.maxLength': ['INVALID_FORMAT'] }}
      lang="en"
      onBusy={() => {}}
      registerCheck={() => {}}
    />
  )
  const view = render(props({ prompt: room, minLength: 500, maxLength: 50 }))
  const max = () =>
    screen.getByRole('textbox', { name: en.items.freeText.maxLabel })
  // no Save press yet: the snapshot is the values the Editor holds when the errors arrive
  expect(messageOf(max())).toBe(m.en.order)
  view.unmount()

  // a maximum that was itself out of range at the Save press gives the range message
  await openSaved({ prompt: room, minLength: 10, maxLength: 0 })
  touch()
  await press()
  await waitFor(() => expect(marked()).toEqual(['maxLength']))
  expect(messageOf(maximum())).toBe(m.en.range)
})

test('[web-item-free-text/R2-S6] A 400 answered after the teacher typed reads the snapshot of its own Save press', async () => {
  // given a held PATCH sent with minimum 10 and maximum 20
  let answer: (response: Response) => void = () => {}
  await openSaved(
    { prompt: room, minLength: 10, maxLength: 20 },
    {
      [patch]: () =>
        new Promise<Response>((resolve) => {
          answer = resolve
        }),
    },
  )
  touch()
  await press()
  await waitFor(() => expect(writes()).toEqual([patch]))

  // when the minimum becomes 50 while the request is in flight, and then the 400 for the
  // maximum arrives
  type(minimum(), '50')
  answer(invalid([{ field: 'payload.maxLength', code: 'INVALID_FORMAT' }]))
  await waitFor(() => expect(marked()).toEqual(['maxLength']))

  // then the message is the range one of the pressed values, not the order one of the live values
  expect(messageOf(maximum())).toBe(m.en.range)
  expect(messageOf(maximum())).not.toBe(m.en.order)
})

test('[web-item-free-text/R2-S5] A code with no key at a limit path marks no field and the banner shows it', async () => {
  // given a 400 whose code has no text under fieldErrors
  await openSaved(
    { prompt: room, minLength: 10, maxLength: 20 },
    {
      [patch]: () => invalid([{ field: 'payload.minLength', code: 'NO_SUCH' }]),
    },
  )
  touch()
  await press()

  // then no field is marked, none shows a message, and the footer banner shows the failure
  await waitFor(() => expect(banner()).not.toBeNull())
  expect(banner()!.textContent).toBe(en.errors.VALIDATION_FAILED)
  expect(marked()).toEqual([])
  for (const target of [prompt(), minimum(), maximum()]) {
    expect(messageOf(target)).toBeNull()
  }
})

test('[web-item-free-text/R2-S2] A limit of U+001F alone is refused at Save with the range message and nothing is sent', async () => {
  // given a minimum that JS trim keeps and the backend reads as blank
  await openSaved({ prompt: room }, { [patch]: savesAs })
  touch()
  type(minimum(), '\u001F')
  await press()

  // then the client check finds it, the range message shows and no request is made
  await waitFor(() => expect(marked()).toEqual(['minLength']))
  expect(messageOf(minimum())).toBe(m.en.range)
  expect(writes()).toEqual([])
})

test('[web-item-free-text/R2-S8] A message stays while the teacher types and is gone at the next Save', async () => {
  await openSaved({ prompt: room, minLength: 'abc' }, { [patch]: savesAs })
  type(prompt(), '')
  await press()
  await waitFor(() => expect(marked()).toEqual(['prompt', 'minLength']))
  expect(checks.at(-1)).toEqual({
    'payload.prompt': ['REQUIRED'],
    'payload.minLength': ['INVALID_TYPE'],
  })

  const editor = prompt().closest(`.${styles.editor}`)!
  expect(editor.querySelector('[role="alert"], [aria-live]')).toBeNull()
  type(prompt(), 'x')
  type(minimum(), '5')
  expect(marked()).toEqual(['prompt', 'minLength'])
  expect(messageOf(prompt())).toBe(m.en.prompt)
  expect(messageOf(minimum())).toBe(m.en.range)

  fireEvent.click(saveButton())
  await waitFor(() => expect(writes()).toEqual([patch]))
  await waitFor(() => expect(marked()).toEqual([]))
  expect(checks.at(-1)).toBeNull()
  expect(messageOf(prompt())).toBeNull()
  expect(messageOf(minimum())).toBeNull()
  for (const target of [prompt(), minimum(), maximum()]) {
    expect(target.hasAttribute('aria-invalid')).toBe(false)
  }
  expect(editor.querySelector('[role="alert"], [aria-live]')).toBeNull()
})

test('The limit fields sit in a container with a grid inside, the container query is not on the grid itself', () => {
  // the layout either side of 30rem is measured in a real browser; here the structure the
  // query needs: a container element holding the grid that holds the two fields
  const view = render(<Resync payload={{ prompt: room }} onChange={() => {}} />)
  const area = screen.getByRole('textbox', {
    name: en.items.freeText.promptLabel,
  })
  const min = screen.getByRole('textbox', { name: en.items.freeText.minLabel })
  const max = screen.getByRole('textbox', { name: en.items.freeText.maxLabel })
  const grid = min.closest(`.${styles.grid}`) as HTMLElement
  expect(grid).not.toBeNull()
  expect(grid.parentElement!.classList.contains(styles.fields)).toBe(true)
  expect(grid.contains(max)).toBe(true)
  expect(grid.contains(area)).toBe(false)
  expect(grid.children).toHaveLength(2)
  view.unmount()
})
