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
import ru from '../../i18n/ru.json'
import { setWide } from '../../test-viewport'
import fieldStyles from '../../ui/Field.module.css'
import { catalogueRowOf } from '../catalogue'
import {
  ITEM_TYPES,
  ItemTypesContext,
  type AnyItemTypeEntry,
  type EditorProps,
} from '../registry'
import { TrueFalseEditor, type TrueFalsePayload } from './Editor'
import styles from './Editor.module.css'

// The true-false Editor over a test registry (web-item-true-false R2): the lesson page with
// the backend answered by `fetch` stubs. The entry is not registered yet, so the tests give the
// page the application's registry plus a true-false entry whose Editor is wrapped in a spy (so
// the emitted payloads can be read), through `ItemTypesContext`.

const fetchMock = vi.fn()

const emitted: TrueFalsePayload[] = []

// The Editor with a spy on `onChange`.
function SpiedEditor(props: EditorProps<TrueFalsePayload>) {
  return (
    <TrueFalseEditor
      {...props}
      onChange={(payload) => {
        emitted.push(payload)
        props.onChange(payload)
      }}
    />
  )
}

const row = catalogueRowOf('true-false')
const trueFalseEntry: AnyItemTypeEntry = {
  code: row.code,
  names: row.names,
  icon: row.icon,
  initialPayload: () => null,
  draftPayload: () => ({
    allowNotStated: false,
    statements: [{ text: '', answer: 'true' }],
  }),
  outlineText: () => '',
  Editor: SpiedEditor,
  project: (payload: unknown) => payload,
  View: () => null,
}
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== row.code),
  trueFalseEntry,
]

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
  emitted.length = 0
})

afterEach(async () => {
  cleanup()
  vi.useRealTimers()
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
const NBSP = '\u00a0'

// A statement as the payload holds it.
const s = (text: string, answer?: unknown) => ({ text, answer })
type Statement = ReturnType<typeof s>

function itemOf(payload: unknown, version = 1) {
  return {
    id: 't1',
    type: 'true-false',
    title: null,
    payload,
    position: 1,
    version,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

type Route = (init?: RequestInit) => Response | Promise<Response>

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
    const handler = all[key]
    return Promise.resolve(handler ? handler(init) : problem(404, 'NOT_FOUND'))
  })
}

// A Save that succeeds with the payload it was sent.
const savesAs: Route = (init) =>
  json(itemOf(JSON.parse(String(init?.body)).payload, 2))
const patch = `PATCH ${itemsPath}/t1`

const writes = () =>
  (fetchMock.mock.calls as [string, RequestInit | undefined][])
    .map(
      ([url, init]) =>
        `${init?.method ?? 'GET'} ${String(url).replace('/api/', '')}`,
    )
    .filter((call) => !call.startsWith('GET '))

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
const label = () => bundle().items.trueFalse.label
const groupEl = () => within(pane()).getByRole('group', { name: label() })
const tr = (key: string, values?: Record<string, unknown>) =>
  i18next.t(`items.trueFalse.${key}`, values) as string
const blocks = () =>
  Array.from(
    groupEl().querySelectorAll(':scope > div > ol > li'),
  ) as HTMLLIElement[]
// The statement's inner `role="group"` element.
const inner = (number: number) =>
  blocks()[number - 1].querySelector('[role="group"]') as HTMLElement
const area = (number: number) =>
  within(inner(number)).getByRole('textbox', {
    name: tr('statementName', { number }),
  }) as HTMLTextAreaElement
const radios = (number: number) =>
  Array.from(
    inner(number).querySelectorAll('input[type="radio"]'),
  ) as HTMLInputElement[]
const answers = (number: number) => radios(number).map((radio) => radio.checked)
const radio = (number: number, word: string) =>
  within(inner(number)).getByRole('radio', { name: word }) as HTMLInputElement
const button = (name: string | RegExp, scope: HTMLElement = pane()) =>
  within(scope).getByRole('button', { name }) as HTMLButtonElement
const saveButton = () => button(bundle().items.editor.save)
const discardButton = () => button(bundle().items.editor.discard)
const addStatement = () => button(tr('addStatement'), groupEl())
const removeStatement = (number: number) =>
  button(tr('removeStatementFor', { number }))
const up = (number: number) =>
  button(
    i18next.t('items.move.upFor', {
      title: tr('statementHeading', { number }),
    }),
  )
const down = (number: number) =>
  button(
    i18next.t('items.move.downFor', {
      title: tr('statementHeading', { number }),
    }),
  )
const note = () =>
  saveButton().closest('footer')!.lastElementChild as HTMLElement
const title = () =>
  within(pane()).getByRole('textbox', {
    name: bundle().items.editor.titleLabel,
  }) as HTMLInputElement
const counter = () =>
  within(groupEl()).getByText(
    i18next.language === 'ru' ? /^Утверждений: / : /^Statements: /,
  ) as HTMLElement
const setting = () =>
  within(groupEl()).getByRole('checkbox', {
    name: tr('allowNotStated'),
  }) as HTMLInputElement
const typeText = (number: number, value: string) =>
  fireEvent.change(area(number), { target: { value } })
const texts = () => blocks().map((_, at) => area(at + 1).value)
const dialog = () => screen.getByRole('dialog')
const confirmRemove = () =>
  fireEvent.click(
    within(dialog()).getByRole('button', { name: tr('removeDialog.confirm') }),
  )
const cancelEvent = () =>
  fireEvent(dialog(), new Event('cancel', { cancelable: true }))

async function openSaved(
  payload: unknown,
  routes: Record<string, Route> = {},
  targetLanguage: string | null = null,
) {
  backend([itemOf(payload)], routes, targetLanguage)
  open('?item=t1')
  await within(
    await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
  ).findByRole('group', { name: label() })
}

// Presses "Save" with the focus on it, as a click does.
async function press() {
  saveButton().focus()
  fireEvent.click(saveButton())
}

const lettered = (...letters: string[]) =>
  letters.map((letter) => s(letter, 'true'))
const order = () => texts()

const three: Statement[] = [
  s('London is the capital of France.', 'false'),
  s('Water boils at 100 degrees Celsius at sea level.', 'true'),
  s('The guide speaks Italian.', 'not-stated'),
]
const threeRu: Statement[] = [
  s('Москва — столица России.', 'true'),
  s('Ёлка и елка — одно и то же слово.', 'false'),
  s('Гид говорит по-итальянски.', 'not-stated'),
]

test.each([
  {
    ui: 'en' as const,
    target: null,
    statements: three,
    hint: `Add 1 to 25 statements and choose the correct answer for each. A statement is up to 500${NBSP}characters.`,
    names: {
      area: 'Statement 1, text',
      up: 'Up: Statement 1',
      down: 'Down: Statement 1',
      remove: 'Remove statement 1',
      group: 'Correct answer Statement 1',
      words: ['True', 'False', 'Not stated'],
      legend: 'Correct answer',
      heading2: 'Statement 2',
      add: 'Add statement',
      counter: 'Statements: 3 of 25',
      checked: [false, true, false],
    },
  },
  {
    ui: 'ru' as const,
    target: 'ru',
    statements: threeRu,
    hint: `Добавьте от 1 до 25 утверждений и выберите верный ответ для каждого. Длина утверждения до 500${NBSP}символов.`,
    names: {
      area: 'Утверждение 1, текст',
      up: 'Вверх: Утверждение 1',
      down: 'Вниз: Утверждение 1',
      remove: 'Удалить утверждение 1',
      group: 'Верный ответ Утверждение 1',
      words: ['Верно', 'Неверно', 'Не указано'],
      legend: 'Верный ответ',
      heading2: 'Утверждение 2',
      add: 'Добавить утверждение',
      counter: 'Утверждений: 3 из 25',
      checked: [true, false, false],
    },
  },
])(
  '[web-item-true-false/R2-S1] The editor is a labelled group of statement rows with named controls, UI language $ui',
  async ({ ui, target, statements, hint, names }) => {
    await i18next.changeLanguage(ui)
    await openSaved({ allowNotStated: true, statements }, {}, target)

    // the group is named by its legend and described by the hint above the setting and rows
    expect(groupEl().tagName).toBe('FIELDSET')
    const hintElement = document.getElementById(
      groupEl().getAttribute('aria-describedby')!,
    )!
    expect(hintElement.textContent).toBe(hint)
    expect(hintElement.className).toContain(styles.hint)
    const list = groupEl().querySelector('ol')!
    expect(
      hintElement.compareDocumentPosition(setting()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      setting().compareDocumentPosition(list) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // the statements are the items of one ordered list, each `<li>` holding one inner group
    // named by its level-3 heading, no role on the `<li>`
    expect(blocks()).toHaveLength(3)
    blocks().forEach((item, at) => {
      expect(item.hasAttribute('role')).toBe(false)
      expect(item.querySelectorAll(':scope > [role="group"]')).toHaveLength(1)
      const heading = item.querySelector('h3')!
      expect(heading.textContent).toBe(
        i18next.t('items.trueFalse.statementHeading', { number: at + 1 }),
      )
      expect(inner(at + 1).getAttribute('aria-labelledby')).toBe(heading.id)
    })
    expect(inner(2).querySelector('h3')!.textContent).toBe(names.heading2)

    // the text area: named, two rows, the content language, no maxlength, a hidden label
    expect(area(1).value).toBe(statements[0].text)
    expect(area(1).rows).toBe(2)
    expect(area(1).lang).toBe(target ?? 'en')
    expect(area(1).hasAttribute('maxlength')).toBe(false)
    expect(area(1).labels![0].className).toContain(fieldStyles.visuallyHidden)
    expect(within(inner(1)).getByRole('textbox', { name: names.area })).toBe(
      area(1),
    )

    // the word buttons
    expect(button(names.up)).toBeTruthy()
    expect(button(names.down)).toBeTruthy()
    expect(button(names.remove).textContent).toBe(
      i18next.t('items.trueFalse.removeStatement'),
    )
    expect(button(names.remove).className).toContain('muted')
    expect(button(names.up).className).toContain('muted')

    // the fieldset: a visible legend, named from the legend first and the heading second
    const fieldset = inner(1).querySelector('fieldset')!
    const legend = fieldset.querySelector('legend')!
    expect(legend.textContent).toBe(names.legend)
    expect(legend.className).toContain(styles.answerLegend)
    const heading = inner(1).querySelector('h3')!
    expect(fieldset.getAttribute('aria-labelledby')).toBe(
      `${legend.id} ${heading.id}`,
    )
    expect(within(inner(1)).getByRole('group', { name: names.group })).toBe(
      fieldset,
    )

    // the radios: True, False and Not stated, in that order, each in a label as one hit
    // target, with the stored answer checked
    expect(
      radios(1).map((input) => input.closest('label')!.textContent),
    ).toEqual(names.words)
    for (const input of radios(1)) {
      expect(input.closest('label')).not.toBeNull()
      expect(fieldset.contains(input)).toBe(true)
    }
    expect(answers(1)).toEqual(names.checked)
    expect(answers(2)).toEqual(
      ui === 'en' ? [true, false, false] : [false, true, false],
    )
    expect(answers(3)).toEqual([false, false, true])
    expect(radio(1, names.words[1])).toBe(radios(1)[1])

    // under the last statement: "Add statement" with its icon, and the counter
    expect(addStatement().querySelector('svg')).not.toBeNull()
    expect(addStatement().textContent).toBe(names.add)
    expect(counter().textContent).toBe(names.counter)
    expect(
      addStatement().compareDocumentPosition(counter()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(title()).toBeTruthy()
    expect(saveButton()).toBeTruthy()
  },
)

test.each([
  {
    ui: 'en' as const,
    counts: [
      'Statements: 1 of 25',
      'Statements: 25 of 25',
      'Statements: 24 of 25',
    ],
  },
  {
    ui: 'ru' as const,
    counts: [
      'Утверждений: 1 из 25',
      'Утверждений: 25 из 25',
      'Утверждений: 24 из 25',
    ],
  },
])(
  '[web-item-true-false/R2-S3] The counter follows the list, and the limits are native disabled controls, UI language $ui',
  async ({ ui, counts }) => {
    await i18next.changeLanguage(ui)
    await openSaved({ statements: [s('One', 'true')] })

    // state A
    expect(counter().textContent).toBe(counts[0])
    expect(removeStatement(1).disabled).toBe(true)
    expect(up(1).disabled).toBe(true)
    expect(down(1).disabled).toBe(true)

    // state B
    for (let at = 1; at < 25; at += 1) {
      expect(addStatement().disabled).toBe(false)
      fireEvent.click(addStatement())
      expect(up(1).disabled).toBe(true)
      expect(down(at + 1).disabled).toBe(true)
    }
    expect(blocks()).toHaveLength(25)
    expect(addStatement().disabled).toBe(true)
    expect(counter().textContent).toBe(counts[1])
    expect(up(1).disabled).toBe(true)
    expect(down(25).disabled).toBe(true)
    expect(down(24).disabled).toBe(false)
    const adds = emitted.length
    fireEvent.click(addStatement())
    expect(blocks()).toHaveLength(25)
    expect(emitted).toHaveLength(adds)

    // state C
    fireEvent.click(removeStatement(2))
    confirmRemove()
    expect(blocks()).toHaveLength(24)
    expect(addStatement().disabled).toBe(false)
    expect(counter().textContent).toBe(counts[2])

    // the counter is plain tabular text: no live region, no role
    expect(counter().hasAttribute('role')).toBe(false)
    expect(counter().closest('[aria-live]')).toBeNull()
    expect(counter().className).toContain(styles.counter)
    expect(within(groupEl()).queryByRole('status')).toBeNull()
    expect(writes()).toEqual([])
  },
)

test('[web-item-true-false/R2-S4] Typing emits the statements as typed, mounting emits nothing', async () => {
  await openSaved({
    allowNotStated: true,
    statements: [s('First', 'true'), s('Second', 'false')],
  })
  expect(emitted).toEqual([])
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  typeText(1, 'Firsts')
  expect(emitted).toHaveLength(1)
  expect(emitted[0]).toEqual({
    allowNotStated: true,
    statements: [s('Firsts', 'true'), s('Second', 'false')],
  })
  expect(note().textContent).toBe(en.items.editor.note.unsaved)
  typeText(1, 'First')
  expect(emitted).toHaveLength(2)
  expect(emitted[1]).toEqual({
    allowNotStated: true,
    statements: [s('First', 'true'), s('Second', 'false')],
  })
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  // each change calls `onChange` once; the texts are stored as typed
  typeText(1, 'go ')
  typeText(1, 'Line one\nLine two')
  fireEvent.click(radio(2, 'True'))
  expect(emitted).toHaveLength(5)
  expect(emitted.at(-1)).toEqual({
    allowNotStated: true,
    statements: [s('Line one\nLine two', 'true'), s('Second', 'true')],
  })
  expect(emitted[2].statements).toEqual([
    s('go ', 'true'),
    s('Second', 'false'),
  ])
  // the same text in two statements may be typed (R3-S9 marks it at Save)
  typeText(2, 'Line one\nLine two')
  expect(texts()).toEqual(['Line one\nLine two', 'Line one\nLine two'])
  expect(emitted.at(-1)!.statements).toHaveLength(2)
  for (const payload of emitted) {
    expect(typeof payload.allowNotStated).toBe('boolean')
  }
  expect(writes()).toEqual([])
})

test.each([
  { name: 'no allowNotStated key', payload: { statements: [s('a', 'true')] } },
  {
    name: 'allowNotStated null',
    payload: { allowNotStated: null, statements: [s('a', 'true')] },
  },
  {
    name: 'allowNotStated a string',
    payload: { allowNotStated: 'yes', statements: [s('a', 'true')] },
  },
])(
  '[web-item-true-false/R2-S4] A stored payload with $name emits allowNotStated false at the first change and nothing at mount',
  async ({ payload }) => {
    await openSaved(payload)
    expect(emitted).toEqual([])
    expect(note().textContent).toBe(en.items.editor.note.saved)
    expect(setting().checked).toBe(false)
    typeText(1, 'ab')
    expect(emitted).toEqual([
      { allowNotStated: false, statements: [s('ab', 'true')] },
    ])
  },
)

test.each([
  { ui: 'en' as const, statements: three },
  { ui: 'ru' as const, statements: threeRu },
])(
  '[web-item-true-false/R2-S5] An answer is a native radio, one group per row, UI language $ui',
  async ({ ui, statements }) => {
    await i18next.changeLanguage(ui)
    await openSaved({ allowNotStated: true, statements })
    const words = bundle().items.trueFalse.answer
    // statement 1 has "False" (en) or "True" (ru); pick the other one
    const from = ui === 'en' ? words.false : words.true
    const to = ui === 'en' ? words.true : words.false
    expect(radio(1, from).checked).toBe(true)
    fireEvent.click(radio(1, to))
    expect(radio(1, to).checked).toBe(true)
    expect(radio(1, from).checked).toBe(false)
    expect(emitted).toHaveLength(1)
    expect(emitted[0]).toEqual({
      allowNotStated: true,
      statements: [
        s(statements[0].text, ui === 'en' ? 'true' : 'false'),
        statements[1],
        statements[2],
      ],
    })

    // one `name` per row, shared by the radios of the row and by no other row
    const names = [1, 2, 3].map((number) => radios(number).map((r) => r.name))
    for (const group of names) {
      expect(group[0]).not.toBe('')
      expect(new Set(group).size).toBe(1)
      expect(group).toHaveLength(3)
    }
    expect(new Set(names.map((group) => group[0])).size).toBe(3)
    for (const input of radios(1)) expect(input.type).toBe('radio')
    expect(writes()).toEqual([])
  },
)

test('[web-item-true-false/R2-S5] The radio names of two editors on one page differ', () => {
  const props = (
    <TrueFalseEditor
      payload={{ statements: [s('a', 'true')] }}
      onChange={() => {}}
      errors={{}}
      lang="en"
      onBusy={() => {}}
      registerCheck={() => {}}
    />
  )
  render(
    <>
      {props}
      {props}
    </>,
  )
  const names = screen
    .getAllByRole('radio', { name: 'True' })
    .map((input) => (input as HTMLInputElement).name)
  expect(names).toHaveLength(2)
  expect(names[0]).not.toBe('')
  expect(names[0]).not.toBe(names[1])
})

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-true-false/R2-S6] A stored answer outside the set reads as no answer and is never invented, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const odd = [
      { text: 'a', answer: 'maybe' },
      { text: 'b', answer: 'True' },
      { text: 'c' },
      { text: 'd', answer: null },
      { text: 'e', answer: 5 },
      { text: 'f', answer: 'not-stated' },
    ]
    await openSaved({ statements: odd })
    // no radio is checked, no message is shown at mount, the mount emits nothing
    for (let number = 1; number <= 6; number += 1) {
      expect(radios(number)).toHaveLength(2)
      expect(answers(number)).toEqual([false, false])
    }
    expect(groupEl().querySelector('[aria-invalid]')).toBeNull()
    expect(groupEl().querySelector('svg:not(button svg)')).toBeNull()
    expect(emitted).toEqual([])
    fireEvent.change(title(), { target: { value: 'Words' } })
    expect(emitted).toEqual([])

    // the first emission after a typed change holds "" for each of them
    typeText(1, 'a1')
    expect(emitted).toHaveLength(1)
    expect(emitted[0]).toEqual({
      allowNotStated: false,
      statements: [
        s('a1', ''),
        s('b', ''),
        s('c', ''),
        s('d', ''),
        s('e', ''),
        s('f', ''),
      ],
    })
    cleanup()

    // with the setting on, a stored "not-stated" shows "Not stated" checked and stays
    emitted.length = 0
    await openSaved({
      allowNotStated: true,
      statements: [
        { text: 'g', answer: 'not-stated' },
        { text: 'h', answer: 'maybe' },
      ],
    })
    expect(answers(1)).toEqual([false, false, true])
    expect(answers(2)).toEqual([false, false, false])
    expect(emitted).toEqual([])
    typeText(2, 'h1')
    expect(emitted[0]).toEqual({
      allowNotStated: true,
      statements: [s('g', 'not-stated'), s('h1', '')],
    })
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-true-false/R2-S7] "Add statement" appends a row answered True and puts focus on its text area, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    await openSaved({
      allowNotStated: false,
      statements: [s('A', 'false'), s('B', 'true')],
    })
    fireEvent.click(addStatement())
    expect(blocks()).toHaveLength(3)
    expect(inner(3).querySelector('h3')!.textContent).toBe(
      tr('statementHeading', { number: 3 }),
    )
    expect(area(3).value).toBe('')
    expect(radios(3).map((input) => input.checked)).toEqual([true, false])
    expect(emitted).toHaveLength(1)
    expect(emitted[0]).toEqual({
      allowNotStated: false,
      statements: [s('A', 'false'), s('B', 'true'), s('', 'true')],
    })
    expect(counter().textContent).toBe(
      ui === 'ru' ? 'Утверждений: 3 из 25' : 'Statements: 3 of 25',
    )
    expect(document.activeElement).toBe(area(3))
    expect(document.activeElement).not.toBe(document.body)
    // no message, no mark, nothing announced, no request
    expect(groupEl().querySelector('[aria-invalid]')).toBeNull()
    expect(within(groupEl()).queryByRole('alert')).toBeNull()
    expect(inner(3).querySelector('svg')).toBeNull()
    expect(writes()).toEqual([])
  },
)

test.each([
  {
    ui: 'en' as const,
    title: 'Remove statement 2?',
    body: 'Statement 2 and its answer are removed from the editor. The item changes when you save.',
    keep: 'Keep statement',
    remove: 'Remove statement',
    close: 'Close dialog',
  },
  {
    ui: 'ru' as const,
    title: 'Удалить утверждение 2?',
    body: 'Утверждение 2 и его ответ удаляются из редактора. Задание изменится, когда вы сохраните.',
    keep: 'Оставить утверждение',
    remove: 'Удалить утверждение',
    close: ru.ui.closeDialog,
  },
])(
  '[web-item-true-false/R2-S8] "Remove statement" asks first, and each way out of the dialog puts focus on a named control, UI language $ui',
  async ({ ui, title: dialogTitle, body, keep, remove, close }) => {
    await i18next.changeLanguage(ui)
    await openSaved({ statements: lettered('A', 'B', 'C', 'D') })
    const emittedBefore = emitted.length

    const opener = removeStatement(2)
    opener.focus()
    fireEvent.click(opener)
    expect(dialog().getAttribute('aria-labelledby')).not.toBeNull()
    expect(
      within(dialog()).getByRole('heading', { name: dialogTitle }),
    ).toBeTruthy()
    expect(within(dialog()).getByText(body)).toBeTruthy()
    const names = within(dialog())
      .getAllByRole('button')
      .map((each) => each.textContent || each.getAttribute('aria-label'))
    expect(names.indexOf(keep)).toBeGreaterThanOrEqual(0)
    expect(names.indexOf(keep)).toBeLessThan(names.indexOf(remove))
    expect(document.activeElement).toBe(button(keep, dialog()))
    expect(button(keep, dialog()).className).toContain('secondary')
    expect(button(remove, dialog()).className).toContain('danger')
    expect(button(close, dialog())).toBeTruthy()
    // nothing removed, nothing emitted, nothing sent
    expect(blocks()).toHaveLength(4)
    expect(emitted).toHaveLength(emittedBefore)
    expect(writes()).toEqual([])

    // "Keep statement": back on the opener, the statement unchanged
    fireEvent.click(button(keep, dialog()))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeStatement(2))
    expect(order()).toEqual(['A', 'B', 'C', 'D'])
    expect(answers(2)).toEqual([true, false])

    // Escape (the dialog's own cancel event)
    fireEvent.click(removeStatement(2))
    cancelEvent()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeStatement(2))

    // the close button
    fireEvent.click(removeStatement(2))
    fireEvent.click(button(close, dialog()))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeStatement(2))
    expect(order()).toEqual(['A', 'B', 'C', 'D'])
    expect(emitted).toHaveLength(emittedBefore)

    // the row's own button is a muted word at every width, never `<body>`
    expect(removeStatement(2).className).toContain('muted')
    expect(removeStatement(2).className).not.toContain('danger')
    expect(document.activeElement).not.toBe(document.body)
    expect(writes()).toEqual([])
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-true-false/R2-S9] A confirmed removal puts focus on the text area that took its place, per case, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const four = () => openSaved({ statements: lettered('A', 'B', 'C', 'D') })

    // the first statement
    await four()
    fireEvent.click(removeStatement(1))
    confirmRemove()
    expect(emitted).toHaveLength(1)
    expect(emitted[0].statements).toEqual(lettered('B', 'C', 'D'))
    expect(order()).toEqual(['B', 'C', 'D'])
    expect(document.activeElement).toBe(area(1))
    expect(area(1).value).toBe('B')
    cleanup()

    // a middle one
    emitted.length = 0
    await four()
    fireEvent.click(removeStatement(2))
    confirmRemove()
    expect(emitted).toHaveLength(1)
    expect(emitted[0].statements).toEqual(lettered('A', 'C', 'D'))
    expect(document.activeElement).toBe(area(2))
    expect(area(2).value).toBe('C')
    expect(counter().textContent).toBe(
      ui === 'ru' ? 'Утверждений: 3 из 25' : 'Statements: 3 of 25',
    )
    cleanup()

    // the last one: the statement before it
    emitted.length = 0
    await four()
    fireEvent.click(removeStatement(4))
    confirmRemove()
    expect(emitted[0].statements).toEqual(lettered('A', 'B', 'C'))
    expect(document.activeElement).toBe(area(3))
    expect(area(3).value).toBe('C')
    cleanup()

    // down to one: the button is disabled and a press opens nothing
    await four()
    for (let left = 4; left > 1; left -= 1) {
      fireEvent.click(removeStatement(1))
      confirmRemove()
    }
    expect(blocks()).toHaveLength(1)
    expect(area(1).value).toBe('D')
    expect(removeStatement(1).disabled).toBe(true)
    fireEvent.click(removeStatement(1))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(area(1))
    expect(document.activeElement).not.toBe(document.body)
    expect(writes()).toEqual([])
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-true-false/R2-S10] "Up" and "Down" move a statement and focus follows it, per case, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const abc = [s('A', 'true'), s('B', 'false'), s('C', 'true')]
    await openSaved({ statements: abc })
    const groupNameOfB = radios(2)[0].name

    fireEvent.click(down(1))
    expect(order()).toEqual(['B', 'A', 'C'])
    expect(emitted).toHaveLength(1)
    expect(document.activeElement).toBe(down(2))
    expect(up(1).disabled).toBe(true)
    expect(down(3).disabled).toBe(true)
    // the radios of a moved statement keep their group, answers and texts move with it
    expect(radios(1)[0].name).toBe(groupNameOfB)
    expect(answers(1)).toEqual([false, true])
    expect(answers(2)).toEqual([true, false])

    // to the last position: its Up
    fireEvent.click(down(2))
    expect(order()).toEqual(['B', 'C', 'A'])
    expect(document.activeElement).toBe(up(3))
    expect(down(3).disabled).toBe(true)

    // any other move keeps the same button of the moved statement
    fireEvent.click(up(3))
    expect(order()).toEqual(['B', 'A', 'C'])
    expect(document.activeElement).toBe(up(2))
    expect(emitted).toHaveLength(3)
    expect(emitted.at(-1)!.statements).toEqual([
      s('B', 'false'),
      s('A', 'true'),
      s('C', 'true'),
    ])
    cleanup()

    // a fresh list: Up twice, the second brings the statement to the first position
    emitted.length = 0
    await openSaved({ statements: abc })
    fireEvent.click(up(3))
    expect(order()).toEqual(['A', 'C', 'B'])
    expect(document.activeElement).toBe(up(2))
    fireEvent.click(up(2))
    expect(order()).toEqual(['C', 'A', 'B'])
    expect(document.activeElement).toBe(down(1))
    expect(up(1).disabled).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
    expect(writes()).toEqual([])
  },
)

test('[web-item-true-false/R2-S11] The rows keep the typed text, the caret and the focus while typing and after a Save', async () => {
  await openSaved(
    {
      allowNotStated: true,
      statements: [s('First', 'true'), s('Second', 'false')],
    },
    { [patch]: savesAs },
  )
  typeText(1, 'Firsts')
  const field = area(1)
  field.focus()
  typeText(1, 'Fixrsts')
  field.setSelectionRange(2, 2)
  expect(area(1)).toBe(field)
  expect(document.activeElement).toBe(field)
  // a render of the Editor over a new payload does not rewrite the input
  const second = radios(2)[2]
  fireEvent.click(second)
  expect(area(1)).toBe(field)
  expect(document.activeElement).toBe(field)
  expect(field.selectionStart).toBe(2)
  expect(radios(2)[2]).toBe(second)
  expect(second.checked).toBe(true)

  await press()
  await waitFor(() =>
    expect(note().textContent).toBe(en.items.editor.note.saved),
  )
  expect(writes()).toEqual([patch])
  expect(area(1)).toBe(field)
  expect(field.value).toBe('Fixrsts')
  expect(field.selectionStart).toBe(2)
  expect(radios(2)[2].checked).toBe(true)
})

test('[web-item-true-false/R2-S11] A payload that lacks `allowNotStated` or holds an answer read as "" matches its own rows, and one of the same shape keeps every input mounted', () => {
  const props = (payload: TrueFalsePayload, onChange = () => {}) => (
    <TrueFalseEditor
      payload={payload}
      onChange={onChange}
      errors={{}}
      lang="en"
      onBusy={() => {}}
      registerCheck={() => {}}
    />
  )
  const onChange = vi.fn()
  const view = render(
    props(
      { statements: [s('a', 'maybe'), s('b', 'not-stated'), s('c', 'true')] },
      onChange,
    ),
  )
  expect(onChange).not.toHaveBeenCalled()
  const field = screen.getByRole('textbox', {
    name: 'Statement 2, text',
  }) as HTMLTextAreaElement
  field.focus()

  // another tab saved other texts: the same shape with the key written out
  view.rerender(
    props(
      {
        allowNotStated: false,
        statements: [s('a2', ''), s('b2', ''), s('c2', 'false')],
      },
      onChange,
    ),
  )
  expect(
    (
      screen.getByRole('textbox', {
        name: 'Statement 1, text',
      }) as HTMLTextAreaElement
    ).value,
  ).toBe('a2')
  expect(screen.getByRole('textbox', { name: 'Statement 2, text' })).toBe(field)
  expect(field.value).toBe('b2')
  expect(document.activeElement).toBe(field)
  expect(onChange).not.toHaveBeenCalled()
})

test('[web-item-true-false/R2-S11] "Discard changes" shows the saved statements and drops the unsaved edits', async () => {
  await openSaved({
    allowNotStated: true,
    statements: [s('First', 'true'), s('Second', 'false')],
  })
  typeText(1, 'Changed')
  fireEvent.click(radios(2)[2])
  fireEvent.click(addStatement())
  fireEvent.click(setting())
  expect(blocks()).toHaveLength(3)
  fireEvent.click(discardButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(texts()).toEqual(['First', 'Second']))
  expect(answers(1)).toEqual([true, false, false])
  expect(answers(2)).toEqual([false, true, false])
  expect(setting().checked).toBe(true)
  expect(note().textContent).toBe(en.items.editor.note.saved)
})

test('[web-item-true-false/R2-S11] "Load saved version" shows the saved statements', async () => {
  await openSaved(
    { statements: [s('Mine', 'true')] },
    {
      [patch]: () => problem(409, 'VERSION_CONFLICT'),
      [`GET ${itemsPath}`]: () =>
        json([
          itemOf(
            {
              allowNotStated: true,
              statements: [s('Saved elsewhere', 'not-stated')],
            },
            4,
          ),
        ]),
    },
  )
  typeText(1, 'Mine too')
  await press()
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(area(1).value).toBe('Saved elsewhere'))
  expect(answers(1)).toEqual([false, false, true])
  expect(setting().checked).toBe(true)
})
