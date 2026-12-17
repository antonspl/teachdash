import { readFileSync } from 'node:fs'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { useCallback } from 'react'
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
import { ReorderEditor, type ReorderPayload } from './Editor'
import styles from './Editor.module.css'

// The reorder Editor over a test registry (web-item-reorder R2): the lesson page with the
// backend answered by `fetch` stubs. The entry is not registered yet, so the tests give the page
// the application's registry plus a reorder entry whose Editor is wrapped in a spy (so the
// emitted payloads can be read), through `ItemTypesContext`.

const fetchMock = vi.fn()
const css = readFileSync(`${import.meta.dirname}/Editor.module.css`, 'utf8')

type Emitted = {
  mode: string
  entries: { units: string[]; hint?: string }[]
}
const emitted: Emitted[] = []

// What the registered check returned at each Save press (`null` for no error), and a switch that
// lets a Save through whatever the check found (a stubbed 400 for a state the check never lets
// through, R2-S29 and R2-S30).
const checks: unknown[] = []
let passCheck = false

function SpiedEditor(props: EditorProps<ReorderPayload>) {
  const { registerCheck } = props
  const spied = useCallback(
    (check: Parameters<typeof registerCheck>[0]) =>
      registerCheck(
        check === null
          ? null
          : () => {
              const found = check()
              checks.push(found ?? null)
              return passCheck ? null : found
            },
      ),
    [registerCheck],
  )
  return (
    <ReorderEditor
      {...props}
      registerCheck={spied}
      onChange={(payload) => {
        emitted.push(payload as Emitted)
        props.onChange(payload)
      }}
    />
  )
}

const row = catalogueRowOf('reorder')
const reorderEntry: AnyItemTypeEntry = {
  code: row.code,
  names: row.names,
  icon: row.icon,
  initialPayload: () => null,
  draftPayload: () => ({ mode: 'words', entries: [{ units: [] }] }),
  outlineText: () => '',
  Editor: SpiedEditor,
  project: (payload: unknown) => payload,
  View: () => null,
}
const registry = [
  ...ITEM_TYPES.filter((type) => type.code !== row.code),
  reorderEntry,
]

beforeEach(async () => {
  await i18next.changeLanguage('en')
  vi.stubGlobal('fetch', fetchMock)
  Element.prototype.scrollIntoView = vi.fn()
  window.scrollTo = vi.fn()
  setWide(true)
  emitted.length = 0
  checks.length = 0
  passCheck = false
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
const NBSP = ' '

type Entry = { units: unknown; hint?: unknown }
const e = (units: string[], hint?: string): Entry =>
  hint === undefined ? { units } : { units, hint }
const payloadOf = (mode: string, ...entries: Entry[]) => ({ mode, entries })

function itemOf(payload: unknown, version = 1) {
  return {
    id: 't1',
    type: 'reorder',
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
const label = () => bundle().items.reorder.label
const groupEl = () => within(pane()).getByRole('group', { name: label() })
const tr = (key: string, values?: Record<string, unknown>) =>
  i18next.t(`items.reorder.${key}`, values) as string
const blocks = () =>
  Array.from(
    groupEl().querySelectorAll(':scope > div > ol > li'),
  ) as HTMLLIElement[]
const inner = (number: number) =>
  blocks()[number - 1].querySelector('[role="group"]') as HTMLElement
const area = (number: number) =>
  within(inner(number)).getByRole('textbox', {
    name: tr('textName', { number }),
  }) as HTMLTextAreaElement
const hintInput = (number: number) =>
  within(inner(number)).getByRole('textbox', {
    name: tr('hintLabel'),
  }) as HTMLInputElement
const chipsList = (number: number) =>
  within(inner(number)).queryByRole('list', {
    name: tr('chipsName', { number }),
  })
const chips = (number: number) =>
  Array.from(chipsList(number)?.querySelectorAll('li') ?? []).map(
    (chip) => chip.textContent,
  )
const countOf = (number: number) =>
  inner(number).querySelector(`.${styles.count}`) as HTMLElement
const button = (name: string | RegExp, scope: HTMLElement = pane()) =>
  within(scope).getByRole('button', { name }) as HTMLButtonElement
const saveButton = () => button(bundle().items.editor.save)
const discardButton = () => button(bundle().items.editor.discard)
const addEntry = () => button(tr('addEntry'), groupEl())
const removeEntry = (number: number) => button(tr('removeEntryFor', { number }))
const up = (number: number) =>
  button(
    i18next.t('items.move.upFor', { title: tr('entryHeading', { number }) }),
  )
const down = (number: number) =>
  button(
    i18next.t('items.move.downFor', { title: tr('entryHeading', { number }) }),
  )
const note = () =>
  saveButton().closest('footer')!.lastElementChild as HTMLElement
const entryCounter = () =>
  within(groupEl()).getByText(
    i18next.language === 'ru' ? /^Заданий: / : /^Entries: /,
  ) as HTMLElement
const totalCounter = () =>
  within(groupEl()).getByText(
    i18next.language === 'ru' ? /^Элементов во всех/ : /^Units in all/,
  ) as HTMLElement
const modeRadio = (name: string) =>
  within(groupEl()).getByRole('radio', { name }) as HTMLInputElement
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
const lastEmitted = () => emitted[emitted.length - 1]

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

async function press() {
  saveButton().focus()
  fireEvent.click(saveButton())
}

const lettered = (...letters: string[]) =>
  payloadOf('words', ...letters.map((letter) => e([letter, `${letter}2`])))
const order = () => texts().map((text) => text.split(' ')[0])

const MODES = {
  en: ['Words', 'Sentences', 'Letters (unscramble a word)'],
  ru: ['Слова', 'Предложения', 'Буквы (собрать слово)'],
}

test.each([
  {
    ui: 'en' as const,
    target: null,
    first: ['I', 'like', 'green', 'apples'],
    second: ['She', 'reads', 'books'],
    hint: 'Say what Anna likes',
    group: 'Each entry is one exercise.',
    instruction: `Type the words in the correct order, separated by spaces. Punctuation stays with its word. A word is up to 100${NBSP}characters.`,
    names: {
      heading: 'Entry 1',
      area: 'Entry 1, text',
      up: 'Up: Entry 1',
      down: 'Down: Entry 1',
      remove: 'Remove entry 1',
      chips: 'Entry 1, units in the correct order',
      count: `4 of 25${NBSP}units`,
      hintLabel: 'Hint (optional)',
      note: `Students see it under the answer line. Up to 100${NBSP}characters.`,
      add: 'Add entry',
      counters: ['Entries: 2 of 25', 'Units in all entries: 7 of 200'],
      legend: 'Mode',
    },
  },
  {
    ui: 'ru' as const,
    target: 'ru',
    first: ['Я', 'люблю', 'зелёные', 'яблоки'],
    second: ['Она', 'читает', 'книги'],
    hint: 'Скажи, что любит Анна',
    group: 'Каждое задание становится отдельным упражнением.',
    instruction: `Введите слова в правильном порядке через пробел. Знаки препинания остаются при своём слове. Длина слова: до 100${NBSP}символов.`,
    names: {
      heading: 'Задание 1',
      area: 'Задание 1, текст',
      up: 'Вверх: Задание 1',
      down: 'Вниз: Задание 1',
      remove: 'Удалить задание 1',
      chips: 'Задание 1, элементы в правильном порядке',
      count: `4 из 25${NBSP}элементов`,
      hintLabel: 'Подсказка (необязательно)',
      note: `Ученик видит её под строкой ответа. До 100${NBSP}символов.`,
      add: 'Добавить задание',
      counters: ['Заданий: 2 из 25', 'Элементов во всех заданиях: 7 из 200'],
      legend: 'Режим',
    },
  },
])(
  '[web-item-reorder/R2-S1] The editor is a labelled group with a mode group and entry rows with named controls, UI language $ui',
  async ({ ui, target, first, second, hint, group, instruction, names }) => {
    await i18next.changeLanguage(ui)
    await openSaved(payloadOf('words', e(first, hint), e(second)), {}, target)

    // the group is named by its legend, described by the hint above the mode group
    expect(groupEl().tagName).toBe('FIELDSET')
    const hintElement = document.getElementById(
      groupEl().getAttribute('aria-describedby')!,
    )!
    expect(hintElement.textContent).toBe(group)
    expect(hintElement.className).toContain(styles.hint)

    // the mode fieldset: a visible legend, three radios in order, the first checked, and the
    // instruction of the checked mode as its description
    const fieldset = within(groupEl())
      .getAllByRole('group')
      .find((each) => each.tagName === 'FIELDSET' && each !== groupEl())!
    expect(fieldset.querySelector('legend')!.textContent).toBe(names.legend)
    const radios = Array.from(
      fieldset.querySelectorAll('input[type="radio"]'),
    ) as HTMLInputElement[]
    expect(radios.map((input) => input.closest('label')!.textContent)).toEqual(
      MODES[ui],
    )
    expect(radios.map((input) => input.checked)).toEqual([true, false, false])
    for (const input of radios) expect(input.closest('label')).not.toBeNull()
    const instructionElement = document.getElementById(
      fieldset.getAttribute('aria-describedby')!,
    )!
    expect(instructionElement.textContent).toBe(instruction)
    expect(instructionElement.className).toContain(styles.hint)
    expect(
      hintElement.compareDocumentPosition(fieldset) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      instructionElement.compareDocumentPosition(
        groupEl().querySelector('ol')!,
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // the entries: items of one ordered list, each holding one inner group named by its h3
    expect(blocks()).toHaveLength(2)
    blocks().forEach((item, at) => {
      expect(item.hasAttribute('role')).toBe(false)
      expect(item.querySelectorAll(':scope > [role="group"]')).toHaveLength(1)
      const heading = item.querySelector('h3')!
      expect(heading.textContent).toBe(tr('entryHeading', { number: at + 1 }))
      expect(inner(at + 1).getAttribute('aria-labelledby')).toBe(heading.id)
    })
    expect(inner(1).querySelector('h3')!.textContent).toBe(names.heading)

    // the text area: named, three rows, the content language, no maxlength, hidden label
    expect(area(1).value).toBe(first.join(' '))
    expect(area(1).rows).toBe(3)
    expect(area(1).lang).toBe(target ?? 'en')
    expect(area(1).hasAttribute('maxlength')).toBe(false)
    expect(area(1).labels![0].className).toContain(fieldStyles.visuallyHidden)
    expect(within(inner(1)).getByRole('textbox', { name: names.area })).toBe(
      area(1),
    )

    // the word buttons, muted
    expect(button(names.up).className).toContain('muted')
    expect(button(names.down).className).toContain('muted')
    expect(button(names.remove).textContent).toBe(tr('removeEntry'))
    expect(button(names.remove).className).toContain('muted')
    expect(up(1).disabled).toBe(true)

    // the chips: a named ordered list of four items in order, none focusable or a control
    const list = within(inner(1)).getByRole('list', { name: names.chips })
    expect(list.tagName).toBe('OL')
    expect(list.lang).toBe(target ?? 'en')
    expect(chips(1)).toEqual(first)
    expect(list.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(
      0,
    )
    expect(
      area(1).compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // the count: muted, tabular, no live region; the no-break space before the noun by code
    expect(countOf(1).textContent).toBe(names.count)
    expect(countOf(1).hasAttribute('role')).toBe(false)
    expect(countOf(1).closest('[aria-live]')).toBeNull()
    const space = countOf(1).textContent!
    expect(space.split(NBSP)).toHaveLength(2)

    // the hint input: labelled, holding the stored hint, described by the note
    expect(hintInput(1).value).toBe(hint)
    expect(hintInput(2).value).toBe('')
    const described = document.getElementById(
      hintInput(1).getAttribute('aria-describedby')!,
    )!
    expect(described.textContent).toBe(names.note)

    // under the last entry: "Add entry" with its icon and the two counters
    expect(addEntry().querySelector('svg')).not.toBeNull()
    expect(addEntry().textContent).toBe(names.add)
    expect(entryCounter().textContent).toBe(names.counters[0])
    expect(totalCounter().textContent).toBe(names.counters[1])
    expect(
      addEntry().compareDocumentPosition(entryCounter()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(emitted).toEqual([])
    expect(saveButton()).toBeTruthy()
  },
)

test('[web-item-reorder/R2-S2] The entry is one stacked block with no container query and no width media query, and the radios are one column', async () => {
  await openSaved(
    payloadOf(
      'words',
      e(['a'.repeat(100), 'b']),
      e('one two three'.split(' ')),
    ),
  )
  expect(css).not.toMatch(/@container/)
  expect(css).not.toMatch(/@media\s*\([^)]*(min|max)-(width|inline-size)/)
  expect(css).not.toMatch(/@media[^{]*width/)
  const block = inner(1)
  expect(block.className).toContain(styles.block)
  // the head, the text area, the chips and the count, the hint input: in this order
  const parts = [
    block.querySelector(`.${styles.head}`)!,
    area(1),
    chipsList(1)!,
    countOf(1),
    hintInput(1),
  ]
  parts.forEach((part, at) => {
    if (at === 0) return
    expect(
      parts[at - 1].compareDocumentPosition(part) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
  expect(block.querySelector(`.${styles.head}`)!.contains(up(1))).toBe(true)
  expect(block.querySelector(`.${styles.head}`)!.contains(removeEntry(1))).toBe(
    true,
  )
  // the chips are one wrapping list; the long word's chip holds its own text
  expect(chipsList(1)!.className).toContain(styles.chips)
  expect(chips(1)[0]).toBe('a'.repeat(100))
  expect(css).toMatch(/\.chips\s*{[^}]*flex-wrap: wrap/)
  expect(css).toMatch(/\.chips\s*{[^}]*gap: var\(--space-inline\)/)
  expect(css).toMatch(/\.chip\s*{[^}]*max-inline-size: 100%/)
  // one column of radios in a container of their own
  const radios = within(groupEl()).getAllByRole('radio')
  expect(radios).toHaveLength(3)
  const column = radios[0].closest(`.${styles.radios}`)!
  for (const radio of radios) expect(column.contains(radio)).toBe(true)
  expect(css).toMatch(/\.radios\s*{[^}]*flex-direction: column/)
  // the entries are divided by a divider with `--space-section` of padding
  expect(css).toMatch(
    /\.entry \+ \.entry\s*{[^}]*padding-block-start: var\(--space-section\)/,
  )
  expect(css).toMatch(/\.entry \+ \.entry\s*{[^}]*var\(--color-divider\)/)
  expect(css).toMatch(/\.actions\s*{[^}]*var\(--space-button-gap\)/)
})

test.each([
  {
    ui: 'en' as const,
    counts: ['Entries: 1 of 25', 'Entries: 25 of 25', 'Entries: 24 of 25'],
    totals: [
      'Units in all entries: 0 of 200',
      'Units in all entries: 201 of 200',
      'Units in all entries: 192 of 200',
    ],
  },
  {
    ui: 'ru' as const,
    counts: ['Заданий: 1 из 25', 'Заданий: 25 из 25', 'Заданий: 24 из 25'],
    totals: [
      'Элементов во всех заданиях: 0 из 200',
      'Элементов во всех заданиях: 201 из 200',
      'Элементов во всех заданиях: 192 из 200',
    ],
  },
])(
  '[web-item-reorder/R2-S3] The counters follow the lists, and the limits are native disabled controls, UI language $ui',
  async ({ ui, counts, totals }) => {
    await i18next.changeLanguage(ui)
    await openSaved(payloadOf('words', e([])))

    // The same controls as the role queries find, by their name, without the role walk of the
    // 25-entry tree: a getByRole per step took about 5 s on a CI runner.
    const group = groupEl()
    const items = () =>
      Array.from(
        group.querySelectorAll(':scope > div > ol > li'),
      ) as HTMLLIElement[]
    const named = (name: string) =>
      Array.from(group.querySelectorAll('button')).find(
        (each) =>
          (each.getAttribute('aria-label') ?? each.textContent) === name,
      ) as HTMLButtonElement
    const fastAdd = () => named(tr('addEntry'))
    const fastUp = (number: number) =>
      named(
        i18next.t('items.move.upFor', {
          title: tr('entryHeading', { number }),
        }),
      )
    const fastDown = (number: number) =>
      named(
        i18next.t('items.move.downFor', {
          title: tr('entryHeading', { number }),
        }),
      )
    const fastRemove = (number: number) =>
      named(tr('removeEntryFor', { number }))
    const fastType = (number: number, value: string) =>
      fireEvent.change(items()[number - 1].querySelector('textarea')!, {
        target: { value },
      })

    // state A
    expect(entryCounter().textContent).toBe(counts[0])
    expect(totalCounter().textContent).toBe(totals[0])
    expect(fastRemove(1).disabled).toBe(true)
    expect(fastUp(1).disabled).toBe(true)
    expect(fastDown(1).disabled).toBe(true)

    // state B
    for (let at = 1; at < 25; at += 1) {
      expect(fastAdd().disabled).toBe(false)
      fireEvent.click(fastAdd())
      expect(fastUp(1).disabled).toBe(true)
      expect(fastDown(at + 1).disabled).toBe(true)
    }
    expect(items()).toHaveLength(25)
    expect(fastAdd().disabled).toBe(true)
    expect(entryCounter().textContent).toBe(counts[1])
    expect(fastDown(24).disabled).toBe(false)
    const adds = emitted.length
    fireEvent.click(fastAdd())
    expect(items()).toHaveLength(25)
    expect(emitted).toHaveLength(adds)

    // state C
    for (let at = 1; at <= 25; at += 1) {
      fastType(
        at,
        Array.from({ length: at === 25 ? 9 : 8 }, () => 'w').join(' '),
      )
    }
    expect(totalCounter().textContent).toBe(totals[1])
    expect(totalCounter().className).toContain(styles.over)
    expect(totalCounter().querySelector('svg')).not.toBeNull()
    expect(fastAdd().disabled).toBe(true)
    expect(writes()).toEqual([])

    // state D
    fireEvent.click(fastRemove(25))
    confirmRemove()
    expect(totalCounter().textContent).toBe(totals[2])
    expect(totalCounter().className).not.toContain(styles.over)
    expect(totalCounter().querySelector('svg')).toBeNull()
    expect(fastAdd().disabled).toBe(false)
    expect(entryCounter().textContent).toBe(counts[2])

    // plain tabular text: no live region, no role
    for (const counter of [entryCounter(), totalCounter()]) {
      expect(counter.hasAttribute('role')).toBe(false)
      expect(counter.closest('[aria-live]')).toBeNull()
      expect(counter.className).toContain(styles.counter)
    }
    expect(css).toMatch(/\.counter\s*{[^}]*tabular-nums/)
    expect(writes()).toEqual([])
  },
)

test('[web-item-reorder/R2-S4] Typing emits the units as typed, mounting emits nothing, and a blank hint is never sent', async () => {
  await openSaved(
    payloadOf(
      'words',
      e(['I', 'like', 'green', 'apples'], 'Say what Anna likes'),
      e(['She', 'reads', 'books']),
    ),
  )
  expect(emitted).toEqual([])
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  typeText(2, 'She reads bookss')
  expect(emitted).toHaveLength(1)
  expect(emitted[0]).toEqual({
    mode: 'words',
    entries: [
      { units: ['I', 'like', 'green', 'apples'], hint: 'Say what Anna likes' },
      { units: ['She', 'reads', 'bookss'] },
    ],
  })
  expect(note().textContent).toBe(en.items.editor.note.unsaved)
  typeText(2, 'She reads books')
  expect(emitted).toHaveLength(2)
  expect(note().textContent).toBe(en.items.editor.note.saved)
  expect(discardButton().disabled).toBe(true)

  fireEvent.change(hintInput(2), { target: { value: 'Order!' } })
  expect(lastEmitted().entries[1]).toEqual({
    units: ['She', 'reads', 'books'],
    hint: 'Order!',
  })
  fireEvent.change(hintInput(2), { target: { value: '' } })
  expect(lastEmitted().entries[1]).toEqual({ units: ['She', 'reads', 'books'] })
  expect('hint' in lastEmitted().entries[1]).toBe(false)
  fireEvent.change(hintInput(2), { target: { value: '   ' } })
  expect('hint' in lastEmitted().entries[1]).toBe(false)
  expect(hintInput(2).value).toBe('   ')
  fireEvent.change(hintInput(2), { target: { value: ' Order! ' } })
  expect(lastEmitted().entries[1].hint).toBe(' Order! ')

  // the text area keeps what was typed, the other entry is unchanged, an empty entry is
  // `{units: []}`
  typeText(2, '  She   reads\n books ')
  expect(area(2).value).toBe('  She   reads\n books ')
  expect(lastEmitted().entries[0]).toEqual({
    units: ['I', 'like', 'green', 'apples'],
    hint: 'Say what Anna likes',
  })
  typeText(1, '')
  expect(lastEmitted().entries[0]).toEqual({
    units: [],
    hint: 'Say what Anna likes',
  })
  expect(writes()).toEqual([])
})

test.each([
  { ui: 'en' as const, text: 'I like green apples', units: 4 },
  { ui: 'ru' as const, text: 'Привет, мир ёлка', units: 3 },
])(
  '[web-item-reorder/R2-S5] Typing in words mode gives the units, the chips and the count, UI language $ui',
  async ({ ui, text, units }) => {
    await i18next.changeLanguage(ui)
    await openSaved(payloadOf('words', e([])))
    typeText(1, `  ${text}  `)
    expect(lastEmitted().entries[0].units).toEqual(text.split(' '))
    expect(chips(1)).toEqual(text.split(' '))
    expect(countOf(1).textContent).toBe(
      tr('unitCount', { count: units, max: 25 }),
    )
    expect(area(1).value).toBe(`  ${text}  `)
    typeText(1, '   ')
    expect(lastEmitted().entries[0].units).toEqual([])
    expect(chipsList(1)).toBeNull()
    expect(countOf(1).textContent).toBe(tr('unitCount', { count: 0, max: 25 }))
  },
)

test('[web-item-reorder/R2-S6] Typing in sentences mode gives one unit per line', async () => {
  await openSaved(payloadOf('sentences', e([])))
  typeText(1, 'First, wash the rice.\n\n   \nThen boil it.\n')
  expect(lastEmitted().entries[0].units).toEqual([
    'First, wash the rice.',
    'Then boil it.',
  ])
  expect(chips(1)).toEqual(['First, wash the rice.', 'Then boil it.'])
  typeText(1, `${'a'.repeat(500)}\n${'b'.repeat(501)}`)
  const items = Array.from(chipsList(1)!.querySelectorAll('li'))
  expect(items[0].className).not.toContain(styles.chipOver)
  expect(items[1].className).toContain(styles.chipOver)
})

test('[web-item-reorder/R2-S7] Typing in letters mode without a space gives the characters, and a count over 25 is danger text', async () => {
  await openSaved(payloadOf('letters', e([])))
  typeText(1, 'éa')
  expect(lastEmitted().entries[0].units).toEqual(['é', 'a'])
  typeText(1, '\u{1F469}‍\u{1F3EB}a')
  expect(chips(1)).toEqual(['\u{1F469}‍\u{1F3EB}, too long', 'a'])
  typeText(1, 'abcdefghijklmnopqrstuvwxyz')
  expect(lastEmitted().entries[0].units).toHaveLength(26)
  expect(countOf(1).textContent).toBe(`26 of 25${NBSP}units`)
  expect(countOf(1).className).toContain(styles.over)
  expect(countOf(1).querySelector('svg')).not.toBeNull()
  typeText(1, 'abcdefghijklmnopqrstuvwxy')
  expect(countOf(1).className).not.toContain(styles.over)
})

test('[web-item-reorder/R2-S8] Typing in letters mode with spaces gives the groups, and a trailing space keeps the cut', async () => {
  await openSaved(payloadOf('letters', e([])))
  typeText(1, 'cat')
  expect(chips(1)).toEqual(['c', 'a', 't'])
  typeText(1, 'cat ')
  expect(chips(1)).toEqual(['c', 'a', 't'])
  typeText(1, 'ch a t')
  expect(lastEmitted().entries[0].units).toEqual(['ch', 'a', 't'])
  typeText(1, 'abcde f')
  expect(chips(1)).toEqual(['abcde, too long', 'f'])
  expect(area(1).value).toBe('abcde f')
})

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-reorder/R2-S9] The chips show the units in order, duplicates stay, and a unit over its limit has its own look, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    await openSaved(payloadOf('words', e([])))
    typeText(1, 'go went go')
    expect(chips(1)).toEqual(['go', 'went', 'go'])
    expect(countOf(1).textContent).toBe(tr('unitCount', { count: 3, max: 25 }))
    expect(inner(1).querySelector('[aria-invalid]')).toBeNull()

    fireEvent.click(modeRadio(MODES[ui][2]))
    typeText(1, 'abcde f')
    const too = ui === 'en' ? ', too long' : ', слишком длинный'
    expect(chips(1)).toEqual([`abcde${too}`, 'f'])
    const [over, normal] = Array.from(chipsList(1)!.querySelectorAll('li'))
    expect(over.className).toContain(styles.chipOver)
    expect(over.querySelector('svg')).not.toBeNull()
    expect(over.querySelector(`.${styles.hidden}`)!.textContent).toBe(too)
    expect(normal.className).not.toContain(styles.chipOver)
    expect(normal.querySelector('svg')).toBeNull()
    expect(css).toMatch(/\.chipOver\s*{[^}]*--color-danger-background/)
    expect(css).toMatch(/\.chipOver\s*{[^}]*--color-danger-text/)
    expect(css).toMatch(/\.chip\s*{[^}]*--color-surface-sunken/)
    expect(css).not.toMatch(/\.chip\s*{[^}]*--color-control-border/)
    expect(inner(1).querySelector('[aria-invalid]')).toBeNull()

    fireEvent.click(modeRadio(MODES[ui][1]))
    typeText(1, `${'x'.repeat(501)}\nFine.`)
    const [long, fine] = Array.from(chipsList(1)!.querySelectorAll('li'))
    expect(long.className).toContain(styles.chipOver)
    expect(fine.className).not.toContain(styles.chipOver)

    // markup and formulas stay characters
    fireEvent.click(modeRadio(MODES[ui][0]))
    typeText(1, '<b>x</b> **a** $$a$$ [l](u)')
    fireEvent.change(hintInput(1), { target: { value: '<b>h</b> **x**' } })
    expect(chips(1)).toEqual(['<b>x</b>', '**a**', '$$a$$', '[l](u)'])
    expect(
      chipsList(1)!.querySelectorAll('b, strong, a, math, .katex'),
    ).toHaveLength(0)
    expect(chipsList(1)!.lang).toBe('en')
    expect(hintInput(1).value).toBe('<b>h</b> **x**')
    expect(chipsList(1)!.querySelector('button')).toBeNull()
  },
)

test('[web-item-reorder/R2-S10] A saved entry is shown joined by the mode rule', async () => {
  const cases: [string, string[], string][] = [
    ['words', ['I', 'like', 'tea'], 'I like tea'],
    [
      'sentences',
      ['First, wash the rice.', 'Then boil it.'],
      'First, wash the rice.\nThen boil it.',
    ],
    ['letters', ['c', 'a', 't'], 'cat'],
    ['letters', ['ch', 'a', 't'], 'ch a t'],
    ['letters', ['é', 'a'], 'éa'],
    ['letters', ['é', 'a'], 'éa'],
  ]
  for (const [mode, units, text] of cases) {
    await openSaved(payloadOf(mode, e(units)))
    expect(area(1).value).toBe(text)
    expect(chips(1)).toEqual(units)
    expect(emitted).toEqual([])
    cleanup()
  }
})

test.each([{ run: 'mode' }, { run: 'typing' }])(
  '[web-item-reorder/R2-S10] Units the splitter cannot reproduce stay until the entry is edited, run $run',
  async ({ run }) => {
    await openSaved(
      payloadOf('words', e(['Go home', 'now']), e(['She', 'reads'])),
    )
    expect(emitted).toEqual([])
    expect(chips(1)).toEqual(['Go home', 'now'])
    expect(area(1).value).toBe('Go home now')
    expect(note().textContent).toBe(en.items.editor.note.saved)
    if (run === 'mode') {
      fireEvent.click(modeRadio(MODES.en[2]))
      expect(lastEmitted()).toEqual({
        mode: 'letters',
        entries: [
          { units: ['Go', 'home', 'now'] },
          { units: ['She', 'reads'] },
        ],
      })
      return
    }
    typeText(2, 'She readss')
    expect(lastEmitted().entries).toEqual([
      { units: ['Go home', 'now'] },
      { units: ['She', 'readss'] },
    ])
    typeText(1, 'Go home nows')
    expect(lastEmitted().entries[0]).toEqual({ units: ['Go', 'home', 'nows'] })
    expect(chips(1)).toEqual(['Go', 'home', 'nows'])
  },
)

test('[web-item-reorder/R2-S10] A stored unit with spaces at its ends is shown by its chip as stored, and a mount changes nothing', async () => {
  await openSaved(payloadOf('words', e([' Go ', 'now'])))
  expect(chips(1)).toEqual([' Go ', 'now'])
  expect(emitted).toEqual([])
})

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-reorder/R2-S19] "Add entry" appends an empty entry and puts focus on its text area, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    await openSaved(payloadOf('words', e(['A', 'B']), e(['C', 'D'])))
    fireEvent.click(addEntry())
    expect(blocks()).toHaveLength(3)
    expect(inner(3).querySelector('h3')!.textContent).toBe(
      tr('entryHeading', { number: 3 }),
    )
    expect(area(3).value).toBe('')
    expect(chipsList(3)).toBeNull()
    expect(countOf(3).textContent).toBe(tr('unitCount', { count: 0, max: 25 }))
    expect(hintInput(3).value).toBe('')
    expect(emitted).toHaveLength(1)
    expect(emitted[0]).toEqual({
      mode: 'words',
      entries: [{ units: ['A', 'B'] }, { units: ['C', 'D'] }, { units: [] }],
    })
    expect(entryCounter().textContent).toBe(
      ui === 'ru' ? 'Заданий: 3 из 25' : 'Entries: 3 of 25',
    )
    expect(totalCounter().textContent).toBe(
      ui === 'ru'
        ? 'Элементов во всех заданиях: 4 из 200'
        : 'Units in all entries: 4 of 200',
    )
    await waitFor(() => expect(document.activeElement).toBe(area(3)))
    expect(document.activeElement).not.toBe(document.body)
    expect(groupEl().querySelector('[aria-invalid]')).toBeNull()
    expect(within(groupEl()).queryByRole('alert')).toBeNull()
    expect(writes()).toEqual([])
  },
)

test('[web-item-reorder/R2-S19] The 25th entry takes the focus and "Add entry" is disabled', async () => {
  await openSaved(
    payloadOf('words', ...Array.from({ length: 24 }, () => e(['a', 'b']))),
  )
  fireEvent.click(addEntry())
  expect(blocks()).toHaveLength(25)
  expect(addEntry().disabled).toBe(true)
  await waitFor(() => expect(document.activeElement).toBe(area(25)))
})

test.each([
  {
    ui: 'en' as const,
    title: 'Remove entry 2?',
    body: 'Entry 2 and its units are removed from the editor. The item changes when you save.',
    keep: 'Keep entry',
    remove: 'Remove entry',
    close: 'Close dialog',
  },
  {
    ui: 'ru' as const,
    title: 'Удалить задание 2?',
    body: 'Задание 2 и его элементы удаляются из редактора. Упражнение изменится, когда вы сохраните.',
    keep: 'Оставить задание',
    remove: 'Удалить задание',
    close: ru.ui.closeDialog,
  },
])(
  '[web-item-reorder/R2-S20] "Remove entry" asks first, and each way out of the dialog puts focus on a named control, UI language $ui',
  async ({ ui, title: dialogTitle, body, keep, remove, close }) => {
    await i18next.changeLanguage(ui)
    await openSaved(lettered('A', 'B', 'C', 'D'))
    const emittedBefore = emitted.length

    const opener = removeEntry(2)
    opener.focus()
    fireEvent.click(opener)
    expect(
      within(dialog()).getByRole('heading', { name: dialogTitle }),
    ).toBeTruthy()
    expect(within(dialog()).getByText(body)).toBeTruthy()
    expect(
      within(dialog()).queryByText(/cannot be undone|нельзя отменить/i),
    ).toBeNull()
    const names = within(dialog())
      .getAllByRole('button')
      .map((each) => each.textContent || each.getAttribute('aria-label'))
    expect(names.indexOf(keep)).toBeGreaterThanOrEqual(0)
    expect(names.indexOf(keep)).toBeLessThan(names.indexOf(remove))
    expect(document.activeElement).toBe(button(keep, dialog()))
    expect(button(keep, dialog()).className).toContain('secondary')
    expect(button(remove, dialog()).className).toContain('danger')
    expect(button(close, dialog())).toBeTruthy()
    expect(blocks()).toHaveLength(4)
    expect(emitted).toHaveLength(emittedBefore)
    expect(writes()).toEqual([])

    fireEvent.click(button(keep, dialog()))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeEntry(2))
    expect(order()).toEqual(['A', 'B', 'C', 'D'])

    fireEvent.click(removeEntry(2))
    cancelEvent()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeEntry(2))

    fireEvent.click(removeEntry(2))
    fireEvent.click(button(close, dialog()))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(removeEntry(2))
    expect(emitted).toHaveLength(emittedBefore)
    expect(removeEntry(2).className).toContain('muted')
    expect(removeEntry(2).className).not.toContain('danger')
    expect(document.activeElement).not.toBe(document.body)
    expect(writes()).toEqual([])
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-reorder/R2-S21] A confirmed removal puts focus on the text area that took its place, per case, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const four = () => openSaved(lettered('A', 'B', 'C', 'D'))
    const entriesOf = (...letters: string[]) =>
      letters.map((letter) => ({ units: [letter, `${letter}2`] }))

    await four()
    fireEvent.click(removeEntry(1))
    confirmRemove()
    expect(emitted).toHaveLength(1)
    expect(emitted[0].entries).toEqual(entriesOf('B', 'C', 'D'))
    expect(document.activeElement).toBe(area(1))
    expect(area(1).value).toBe('B B2')
    cleanup()

    emitted.length = 0
    await four()
    fireEvent.click(removeEntry(2))
    confirmRemove()
    expect(emitted[0].entries).toEqual(entriesOf('A', 'C', 'D'))
    expect(document.activeElement).toBe(area(2))
    expect(area(2).value).toBe('C C2')
    expect(entryCounter().textContent).toBe(
      ui === 'ru' ? 'Заданий: 3 из 25' : 'Entries: 3 of 25',
    )
    expect(totalCounter().textContent).toBe(
      ui === 'ru'
        ? 'Элементов во всех заданиях: 6 из 200'
        : 'Units in all entries: 6 of 200',
    )
    cleanup()

    emitted.length = 0
    await four()
    fireEvent.click(removeEntry(4))
    confirmRemove()
    expect(emitted[0].entries).toEqual(entriesOf('A', 'B', 'C'))
    expect(document.activeElement).toBe(area(3))
    expect(area(3).value).toBe('C C2')
    cleanup()

    await four()
    for (let left = 4; left > 1; left -= 1) {
      fireEvent.click(removeEntry(1))
      confirmRemove()
    }
    expect(blocks()).toHaveLength(1)
    expect(area(1).value).toBe('D D2')
    expect(removeEntry(1).disabled).toBe(true)
    fireEvent.click(removeEntry(1))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(area(1))
    expect(writes()).toEqual([])
  },
)

test.each([{ ui: 'en' as const }, { ui: 'ru' as const }])(
  '[web-item-reorder/R2-S22] "Up" and "Down" move an entry and focus follows it, per case, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const three = () => openSaved(lettered('A', 'B', 'C'))
    await three()
    fireEvent.click(down(1))
    expect(order()).toEqual(['B', 'A', 'C'])
    expect(emitted).toHaveLength(1)
    expect(document.activeElement).toBe(down(2))
    expect(up(1).disabled).toBe(true)
    expect(down(3).disabled).toBe(true)

    fireEvent.click(down(2))
    expect(order()).toEqual(['B', 'C', 'A'])
    expect(document.activeElement).toBe(up(3))
    expect(up(1).disabled).toBe(true)
    expect(down(3).disabled).toBe(true)

    fireEvent.click(up(3))
    expect(order()).toEqual(['B', 'A', 'C'])
    expect(document.activeElement).toBe(up(2))
    cleanup()

    emitted.length = 0
    await three()
    fireEvent.click(up(3))
    expect(order()).toEqual(['A', 'C', 'B'])
    expect(document.activeElement).toBe(up(2))
    fireEvent.click(up(2))
    expect(order()).toEqual(['C', 'A', 'B'])
    expect(document.activeElement).toBe(down(1))
    expect(document.activeElement).not.toBe(document.body)
    expect(lastEmitted().entries.map((entry) => entry.units[0])).toEqual([
      'C',
      'A',
      'B',
    ])
    expect(writes()).toEqual([])
  },
)

test('[web-item-reorder/R2-S22] An entry takes its text, hint and chips with it when it moves', async () => {
  await openSaved(payloadOf('words', e(['a', 'b'], 'first'), e(['c', 'd'])))
  fireEvent.click(down(1))
  expect(hintInput(2).value).toBe('first')
  expect(chips(2)).toEqual(['a', 'b'])
  expect(inner(2).querySelector('h3')!.textContent).toBe('Entry 2')
})

test('[web-item-reorder/R2-S23] The entries keep the typed text, the caret and the focus while typing and after a Save', async () => {
  await openSaved(
    payloadOf('words', e(['First', 'one']), e(['Second', 'two'])),
    { [patch]: savesAs },
  )
  typeText(1, 'First\nonee')
  typeText(2, 'Second\ntwo')
  const field = area(1)
  field.focus()
  typeText(1, 'Fixrst\nonee')
  field.setSelectionRange(2, 2)
  expect(area(1)).toBe(field)
  expect(document.activeElement).toBe(field)
  fireEvent.click(modeRadio(MODES.en[1]))
  expect(area(1)).toBe(field)
  expect(modeRadio(MODES.en[1]).checked).toBe(true)

  await press()
  await waitFor(() =>
    expect(note().textContent).toBe(en.items.editor.note.saved),
  )
  expect(writes()).toEqual([patch])
  expect(area(1)).toBe(field)
  expect(field.value).toBe('Fixrst\nonee')
  expect(field.selectionStart).toBe(2)
  expect(modeRadio(MODES.en[1]).checked).toBe(true)
})

test('[web-item-reorder/R2-S23] A payload that the splitter would cut differently matches its own entries, and one of the same shape keeps every input mounted', () => {
  const props = (payload: ReorderPayload, onChange = () => {}) => (
    <ReorderEditor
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
    props(payloadOf('words', e(['Go home', 'now']), e(['a', 'b'])), onChange),
  )
  const field = screen.getByRole('textbox', {
    name: 'Entry 2, text',
  }) as HTMLTextAreaElement
  field.focus()
  view.rerender(
    props(payloadOf('words', e(['Go home', 'now']), e(['c', 'd'])), onChange),
  )
  expect(screen.getByRole('textbox', { name: 'Entry 2, text' })).toBe(field)
  expect(field.value).toBe('c d')
  expect(document.activeElement).toBe(field)
  // the stored units stay as stored while the payload still matches
  expect(
    (
      screen.getByRole('textbox', {
        name: 'Entry 1, text',
      }) as HTMLTextAreaElement
    ).value,
  ).toBe('Go home now')
  expect(onChange).not.toHaveBeenCalled()
})

test('[web-item-reorder/R2-S23] "Discard changes" shows the saved entries and drops the unsaved edits', async () => {
  await openSaved(payloadOf('words', e(['First', 'one'], 'h'), e(['Second'])))
  typeText(1, 'Changed')
  fireEvent.click(modeRadio(MODES.en[2]))
  fireEvent.click(addEntry())
  fireEvent.change(hintInput(2), { target: { value: 'x' } })
  expect(blocks()).toHaveLength(3)
  fireEvent.click(discardButton())
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(texts()).toEqual(['First one', 'Second']))
  expect(modeRadio(MODES.en[0]).checked).toBe(true)
  expect(hintInput(1).value).toBe('h')
  expect(hintInput(2).value).toBe('')
  expect(note().textContent).toBe(en.items.editor.note.saved)
})

test('[web-item-reorder/R2-S23] "Load saved version" shows the saved entries', async () => {
  await openSaved(payloadOf('words', e(['Mine', 'one'])), {
    [patch]: () => problem(409, 'VERSION_CONFLICT'),
    [`GET ${itemsPath}`]: () =>
      json([itemOf(payloadOf('sentences', e(['Saved elsewhere', 'two'])), 4)]),
  })
  typeText(1, 'Mine\ntoo')
  await press()
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.editor.conflict.load }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: en.items.discard.confirm }),
  )
  await waitFor(() => expect(area(1).value).toBe('Saved elsewhere\ntwo'))
  expect(modeRadio(MODES.en[1]).checked).toBe(true)
})

// ---------------------------------------------------------------------------------------------
// The mode change, the lines about the units, the check and the messages of a 400 (R2-S11 to
// R2-S17 and R2-S24 to R2-S38).

const UIS = [
  { ui: 'en' as const, target: null },
  { ui: 'ru' as const, target: 'ru' },
]
type Ui = 'en' | 'ru'

async function start(
  ui: Ui,
  payload: unknown,
  routes: Record<string, Route> = {},
) {
  await i18next.changeLanguage(ui)
  await openSaved(payload, routes, ui === 'ru' ? 'ru' : null)
}

const MODE_AT = { words: 0, sentences: 1, letters: 2 } as const
type ModeName = keyof typeof MODE_AT
const radioOf = (ui: Ui, mode: ModeName) => modeRadio(MODES[ui][MODE_AT[mode]])
// The radio is pressed with the focus on it, as a click does.
function pick(ui: Ui, mode: ModeName) {
  const radio = radioOf(ui, mode)
  radio.focus()
  fireEvent.click(radio)
  return radio
}

// A saved item with one entry per text, each then typed in the mode: every text is the teacher's.
async function fill(
  ui: Ui,
  mode: ModeName,
  texts: string[],
  routes: Record<string, Route> = {},
) {
  await start(ui, payloadOf('words', ...texts.map(() => e(['x', 'y']))), routes)
  if (mode !== 'words') pick(ui, mode)
  texts.forEach((text, at) => typeText(at + 1, text))
}

const lines = (number: number) =>
  Array.from(area(number).parentElement!.querySelectorAll('ul > li')).map(
    (item) => item.textContent,
  )
const linesList = (number: number) =>
  area(number).parentElement!.querySelector('ul')
const listLines = () =>
  Array.from(groupEl().querySelectorAll(`.${styles.listEnd} ul li`)).map(
    (item) => item.textContent,
  )
const marked = () =>
  Array.from(groupEl().querySelectorAll('[aria-invalid="true"]'))
const status = () => within(groupEl()).getByRole('status')
const banner = () => within(pane()).queryByRole('alert')
const modeFieldset = () =>
  within(groupEl()).getByRole('group', { name: tr('mode.legend') })
// The visible line under the mode group (D21): a paragraph that is not the instruction.
const modeLine = () =>
  (Array.from(groupEl().querySelectorAll('p')).find(
    (p) =>
      /does not fit|do not fit|не подходит|не подходят/.test(
        p.textContent ?? '',
      ) && !p.closest('[role="status"]'),
  ) ?? null) as HTMLElement | null
const flagText = (...numbers: string[]) =>
  numbers.length === 1
    ? tr('modeFlag.one', { numbers: numbers[0] })
    : tr('modeFlag.other', {
        numbers: `${numbers.slice(0, -1).join(', ')} ${tr('modeFlag.and')} ${numbers[numbers.length - 1]}`,
      })
const unitLine = (count: number, max: number) =>
  tr('errors.units.tooLongUnit', { count, max })
const isOver = (number: number) =>
  Array.from(chipsList(number)?.children ?? []).map((chip) =>
    chip.classList.contains(styles.chipOver),
  )
const chipTexts = (number: number) =>
  Array.from(chipsList(number)?.children ?? []).map(
    (chip) => chip.firstElementChild?.textContent ?? chip.textContent,
  )
const noMarks = () => {
  expect(marked()).toEqual([])
  expect(within(pane()).queryByRole('alert')).toBeNull()
}
const describedTexts = (element: Element) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)

test.each(UIS)(
  '[web-item-reorder/R2-S11] A mode change re-splits the typed text, keeps it, and an entry that falls below 2 units gets no message until Save, UI language $ui',
  async ({ ui }) => {
    await start(
      ui,
      payloadOf('words', e(['I', 'like', 'tea']), e(['cat', 'dog'])),
    )
    const radio = pick(ui, 'sentences')
    expect(texts()).toEqual(['I like tea', 'cat dog'])
    expect(chipTexts(1)).toEqual(['I like tea'])
    expect(countOf(1).textContent).toBe(tr('unitCount', { count: 1, max: 25 }))
    expect(emitted).toHaveLength(1)
    expect(lastEmitted()).toEqual({
      mode: 'sentences',
      entries: [{ units: ['I like tea'] }, { units: ['cat dog'] }],
    })
    expect(document.activeElement).toBe(radio)
    noMarks()
    expect(status().textContent).toBe('')
    expect(modeLine()).toBeNull()
    expect(
      document.getElementById(modeFieldset().getAttribute('aria-describedby')!)
        ?.textContent,
    ).toBe(tr('mode.hint.sentences', { max: 500 }))

    expect(pick(ui, 'words')).toBe(document.activeElement)
    expect(chipTexts(1)).toEqual(['I', 'like', 'tea'])
    expect(pick(ui, 'letters')).toBe(document.activeElement)
    expect(chipTexts(1)).toEqual(['I', 'like', 'tea'])
    expect(chipTexts(2)).toEqual(['cat', 'dog'])
    expect(pick(ui, 'words')).toBe(document.activeElement)
    expect(emitted).toHaveLength(4)
    expect(lastEmitted().mode).toBe('words')
    expect(
      document.getElementById(modeFieldset().getAttribute('aria-describedby')!)
        ?.textContent,
    ).toBe(tr('mode.hint.words', { max: 100 }))
    noMarks()
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S12] A mode change that leaves every unit within its limit says nothing, UI language $ui',
  async ({ ui }) => {
    await start(ui, payloadOf('words', e(['cat', 'dog']), e(['a', 'b'])))
    const radio = pick(ui, 'letters')
    expect(chipTexts(1)).toEqual(['cat', 'dog'])
    expect(chipTexts(2)).toEqual(['a', 'b'])
    expect(lastEmitted()).toEqual({
      mode: 'letters',
      entries: [{ units: ['cat', 'dog'] }, { units: ['a', 'b'] }],
    })
    expect(emitted).toHaveLength(1)
    noMarks()
    expect(modeLine()).toBeNull()
    expect(isOver(1)).toEqual([false, false])
    expect(status().textContent).toBe('')
    expect(document.activeElement).toBe(radio)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(writes()).toEqual([])
  },
)

async function flagged(ui: Ui) {
  await start(
    ui,
    payloadOf('words', e(['I', 'like', 'green', 'apples']), e(['cat', 'dog'])),
  )
  return pick(ui, 'letters')
}

test.each(UIS)(
  '[web-item-reorder/R2-S13] A mode change that leaves a unit over its limit in one entry marks that entry, names it under the mode group, says it once and moves no focus, UI language $ui',
  async ({ ui }) => {
    const radio = await flagged(ui)
    expect(area(1).getAttribute('aria-invalid')).toBe('true')
    expect(area(1).getAttribute('aria-describedby')).toBe(linesList(1)!.id)
    expect(lines(1)).toEqual([unitLine(2, 4)])
    expect(linesList(1)!.querySelector('li svg')).not.toBeNull()
    expect(isOver(1)).toEqual([false, false, true, true])
    expect(area(2).getAttribute('aria-invalid')).toBeNull()
    expect(lines(2)).toEqual([])
    expect(texts()).toEqual(['I like green apples', 'cat dog'])
    expect(marked()).toEqual([area(1)])
    // the line under the mode group: a paragraph, no control, no role, no icon
    const line = modeLine()!
    expect(line.textContent).toBe(flagText('1'))
    expect(line.getAttribute('role')).toBeNull()
    expect(line.getAttribute('aria-invalid')).toBeNull()
    expect(line.querySelector('svg')).toBeNull()
    expect(line.closest('[role="status"]')).toBeNull()
    expect(status().textContent).toBe(flagText('1'))
    expect(document.activeElement).toBe(radio)
    expect(emitted).toHaveLength(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(banner()).toBeNull()
    expect(writes()).toEqual([])
    expect(note().textContent).toBe(bundle().items.editor.note.unsaved)
    // no role="alert" and no live region in the message
    expect(linesList(1)!.closest('[role]')?.getAttribute('role')).not.toBe(
      'alert',
    )
    expect(linesList(1)!.getAttribute('role')).toBeNull()
  },
)

test('[web-item-reorder/R2-S13] The unit line is singular for one unit, and its numbers are joined by no-break spaces by character code', async () => {
  await start('en', payloadOf('words', e(['I', 'like', 'green'])))
  pick('en', 'letters')
  expect(lines(1)).toEqual([
    `1${NBSP}unit is longer than 4${NBSP}characters. Shorten it or change the mode.`,
  ])
  typeText(1, 'I like green apples')
  expect(lines(1)).toEqual([
    `2${NBSP}units are longer than 4${NBSP}characters. Shorten it or change the mode.`,
  ])
  const text = lines(1)[0]!
  for (const [at, char] of [...text].entries()) {
    if (char === NBSP) {
      expect(text.slice(0, at)).toMatch(/\d$|4$/)
    }
  }
  await i18next.changeLanguage('ru')
  expect(lines(1)).toEqual([unitLine(2, 4)])
  expect(lines(1)[0]).toContain(`2${NBSP}элемента`)
  expect(lines(1)[0]).toContain(`4${NBSP}символов`)
})

test.each(UIS)(
  '[web-item-reorder/R2-S14] A mode change that leaves units over the limit in several entries names them in one line and says it once, UI language $ui',
  async ({ ui }) => {
    await start(
      ui,
      payloadOf(
        'words',
        e(['I', 'like', 'green', 'apples']),
        e(['yellow', 'banana']),
        e(['cat', 'dog']),
      ),
    )
    const radio = pick(ui, 'letters')
    expect(lines(1)).toEqual([unitLine(2, 4)])
    expect(lines(2)).toEqual([unitLine(2, 4)])
    expect(lines(3)).toEqual([])
    expect(marked()).toEqual([area(1), area(2)])
    expect(modeLine()!.textContent).toBe(flagText('1', '2'))
    expect(status().textContent).toBe(flagText('1', '2'))
    expect(document.activeElement).toBe(radio)
    if (ui === 'en') {
      expect(modeLine()!.textContent).toBe(
        'Entries 1 and 2 do not fit this mode.',
      )
    } else {
      expect(modeLine()!.textContent).toBe(
        'Задания 1 и 2 не подходят для этого режима.',
      )
    }
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S15] A status text equal to the current one is announced again, and a change that affects no entry writes nothing, UI language $ui',
  async ({ ui }) => {
    await flagged(ui)
    const text = flagText('1')
    expect(status().textContent).toBe(text)
    pick(ui, 'words')
    // no entry is affected: nothing is written, and the line and the message go with the cause
    expect(status().textContent).toBe(text)
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    expect(modeLine()).toBeNull()
    pick(ui, 'letters')
    expect(status().textContent).toBe(`${text}${NBSP}`)
    expect(lines(1)).toEqual([unitLine(2, 4)])
    pick(ui, 'words')
    expect(status().textContent).toBe(`${text}${NBSP}`)
    pick(ui, 'letters')
    // the current text ends with the no-break space, so the new text differs and is plain
    expect(status().textContent).toBe(text)
    // a differing text is written plain: entry 2 now has a unit over the limit too
    pick(ui, 'words')
    typeText(2, 'abcdefg hi')
    pick(ui, 'letters')
    expect(status().textContent).toBe(flagText('1', '2'))
    expect(document.activeElement).toBe(radioOf(ui, 'letters'))
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S16] A message about a unit over its limit follows the typing while it is shown, and goes when the problem is gone, UI language $ui',
  async ({ ui }) => {
    await flagged(ui)
    const text = status().textContent
    typeText(1, 'I like green')
    expect(lines(1)).toEqual([unitLine(1, 4)])
    typeText(1, 'I like')
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    expect(area(1).getAttribute('aria-describedby')).toBeNull()
    expect(modeLine()).toBeNull()
    expect(isOver(1)).toEqual([false, false])
    expect(status().textContent).toBe(text)
    // the entry is no longer flagged: typing brings no message back, only the chip shows it
    typeText(1, 'I like abcdefg')
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    expect(isOver(1)).toEqual([false, false, true])
    // an entry that was never flagged is not flagged by typing
    typeText(2, 'cat dog abcdefg')
    expect(lines(2)).toEqual([])
    expect(area(2).getAttribute('aria-invalid')).toBeNull()
    expect(isOver(2)).toEqual([false, false, true])
    expect(modeLine()).toBeNull()
    // "Save" flags every entry with a unit over its limit, and the lines follow the typing again
    await press()
    expect(writes()).toEqual([])
    expect(lines(1)).toEqual([unitLine(1, 4)])
    expect(lines(2)).toEqual([unitLine(1, 4)])
    expect(modeLine()!.textContent).toBe(flagText('1', '2'))
    expect(status().textContent).toBe(text)
    typeText(1, 'I like')
    expect(lines(1)).toEqual([])
    expect(modeLine()!.textContent).toBe(flagText('2'))
  },
)

test.each(
  UIS.flatMap((each) => [
    { ...each, run: 'discard' as const },
    { ...each, run: 'load' as const },
  ]),
)(
  '[web-item-reorder/R2-S17] "Discard changes" and "Load saved version" rebuild the editor from the saved payload, UI language $ui, run $run',
  async ({ ui, run }) => {
    const saved = payloadOf(
      'words',
      e(['I', 'like', 'green', 'apples']),
      e(['cat', 'dog'], 'old'),
    )
    await start(ui, saved, {
      [patch]: () => problem(409, 'VERSION_CONFLICT'),
      [`GET ${itemsPath}`]: () => json([itemOf(saved, 1)]),
    })
    pick(ui, 'letters')
    fireEvent.change(hintInput(2), { target: { value: 'new hint' } })
    typeText(2, 'something else')
    expect(lines(1)).toEqual([unitLine(2, 4)])
    expect(status().textContent).toBe(flagText('1'))
    if (run === 'load') {
      // the conflict needs a Save that passes the check
      typeText(1, 'I like')
      typeText(2, 'cat dog')
      await press()
      fireEvent.click(
        await screen.findByRole('button', {
          name: bundle().items.editor.conflict.load,
        }),
      )
    } else {
      fireEvent.click(discardButton())
    }
    fireEvent.click(
      await screen.findByRole('button', {
        name: bundle().items.discard.confirm,
      }),
    )
    await waitFor(() =>
      expect(texts()).toEqual(['I like green apples', 'cat dog']),
    )
    expect(radioOf(ui, 'words').checked).toBe(true)
    expect(hintInput(2).value).toBe('old')
    noMarks()
    expect(modeLine()).toBeNull()
    expect(isOver(1)).toEqual([false, false, false, false])
    expect(status().textContent).toBe('')
    // a later mode change writes plain
    pick(ui, 'letters')
    expect(status().textContent).toBe(flagText('1'))
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S17] Another item that is opened shows none of the flags, line, status or marks of the first, UI language $ui',
  async ({ ui }) => {
    const first = payloadOf(
      'words',
      e(['I', 'like', 'green', 'apples']),
      e(['cat', 'dog']),
    )
    const second = {
      ...itemOf(payloadOf('words', e(['red', 'car']), e(['big', 'dog'])), 1),
      id: 't2',
      position: 2,
    }
    await i18next.changeLanguage(ui)
    backend([itemOf(first), second], {}, ui === 'ru' ? 'ru' : null)
    open('?item=t1')
    await within(
      await screen.findByRole('region', { name: /^(Item|Элемент)$/ }),
    ).findByRole('group', { name: label() })
    pick(ui, 'letters')
    expect(lines(1)).toEqual([unitLine(2, 4)])
    expect(status().textContent).toBe(flagText('1'))
    expect(modeLine()).not.toBeNull()
    expect(marked()).toEqual([area(1)])

    const list = (
      await screen.findAllByRole('list', {
        name: i18next.t('items.listLabel', { title: 'Vocabulary' }),
      })
    )[0]
    const rowButtons = within(list).getAllByRole('button')
    expect(rowButtons).toHaveLength(2)
    fireEvent.click(rowButtons[1])
    fireEvent.click(
      await screen.findByRole('button', {
        name: bundle().items.discard.confirm,
      }),
    )
    await waitFor(() => expect(texts()).toEqual(['red car', 'big dog']))
    expect(radioOf(ui, 'words').checked).toBe(true)
    noMarks()
    expect(modeLine()).toBeNull()
    expect(lines(1)).toEqual([])
    expect(lines(2)).toEqual([])
    expect(isOver(1)).toEqual([false, false])
    expect(status().textContent).toBe('')
  },
)

// R2-S24 and R2-S25: one run for each text, in both languages.

type Run = {
  id: string
  mode: ModeName
  text: string
  lines: (ui: Ui) => string[]
}
const REQUIRED = () => tr('errors.units.REQUIRED')
const SHORT = () => tr('errors.units.TOO_SHORT', { min: 2 })
const MANY = () => tr('errors.units.TOO_LONG', { max: 25 })
const SAME = () => tr('errors.units.INVALID_FORMAT')
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'
const SPACED = [...ALPHABET].join(' ')

const RUNS_24: Run[] = [
  { id: 'a1', mode: 'words', text: '', lines: () => [REQUIRED()] },
  { id: 'a2', mode: 'words', text: '   ', lines: () => [REQUIRED()] },
  { id: 'b', mode: 'words', text: 'only', lines: () => [SHORT()] },
  { id: 'c', mode: 'letters', text: ALPHABET, lines: () => [MANY()] },
  {
    id: 'd1',
    mode: 'words',
    text: `go ${'a'.repeat(101)}`,
    lines: () => [unitLine(1, 100)],
  },
  {
    id: 'd2',
    mode: 'sentences',
    text: `a\n${'b'.repeat(501)}`,
    lines: () => [unitLine(1, 500)],
  },
  { id: 'd3', mode: 'letters', text: 'abcde f', lines: () => [unitLine(1, 4)] },
  {
    id: 'd4',
    mode: 'letters',
    text: 'abcdefg hijklmn',
    lines: () => [unitLine(2, 4)],
  },
  {
    id: 'e',
    mode: 'letters',
    text: `${SPACED} abcde`,
    lines: () => [MANY(), unitLine(1, 4)],
  },
  {
    id: 'f',
    mode: 'letters',
    text: '\u{1F469}‍\u{1F3EB} a',
    lines: () => [unitLine(1, 4)],
  },
]

test.each(UIS.flatMap((each) => RUNS_24.map((run) => ({ ...each, run }))))(
  '[web-item-reorder/R2-S24] The Save is stopped with one message block under the entry, case $run.id, UI language $ui',
  async ({ ui, run }) => {
    await fill(ui, run.mode, [run.text])
    await press()
    expect(writes()).toEqual([])
    expect(lines(1)).toEqual(run.lines(ui))
    expect(checks).toHaveLength(1)
    expect(Object.keys(checks[0] as object)).toEqual([
      'payload.entries[0].units',
    ])
    expect(marked()).toEqual([area(1)])
    expect(area(1).getAttribute('aria-describedby')).toBe(linesList(1)!.id)
    for (const item of linesList(1)!.querySelectorAll('li')) {
      expect(item.querySelector('svg')).not.toBeNull()
    }
    expect(banner()).toBeNull()
    expect(area(1).value).toBe(run.text)
    expect(saveButton().disabled).toBe(false)
    expect(saveButton().textContent).toBe(bundle().items.editor.save)
    expect(note().textContent).toBe(bundle().items.editor.note.unsaved)
    await waitFor(() => expect(document.activeElement).toBe(area(1)))
  },
)

test('[web-item-reorder/R2-S24] Two emoji are four UTF-16 units and pass, so one request is sent', async () => {
  await fill('en', 'letters', ['\u{1F600}\u{1F600} a'], { [patch]: savesAs })
  await press()
  await waitFor(() => expect(writes()).toEqual([patch]))
  expect(checks).toEqual([null])
  expect(lines(1)).toEqual([])
})

const RUNS_25: { id: string; mode: ModeName; text: string; error: boolean }[] =
  [
    { id: 'a', mode: 'words', text: 'go go', error: true },
    { id: 'b', mode: 'words', text: 'go go go', error: true },
    { id: 'c', mode: 'letters', text: 'a b a', error: false },
    { id: 'd', mode: 'words', text: 'Go go', error: false },
    { id: 'e', mode: 'words', text: 'go  go', error: true },
    { id: 'f', mode: 'letters', text: 'é é', error: false },
    { id: 'i', mode: 'sentences', text: 'go\ngo', error: true },
  ]

test.each(UIS.flatMap((each) => RUNS_25.map((run) => ({ ...each, run }))))(
  '[web-item-reorder/R2-S25] An entry needs 2 distinct units compared exactly, case $run.id, UI language $ui',
  async ({ ui, run }) => {
    await fill(ui, run.mode, [run.text], { [patch]: savesAs })
    await press()
    if (run.error) {
      expect(writes()).toEqual([])
      expect(lines(1)).toEqual([SAME()])
      expect(marked()).toEqual([area(1)])
    } else {
      await waitFor(() => expect(writes()).toEqual([patch]))
      expect(checks).toEqual([null])
      expect(lines(1)).toEqual([])
    }
  },
)

test('[web-item-reorder/R2-S25] A unit error comes first: only the too long line is shown, and one unit only the too short line', async () => {
  await fill('en', 'letters', ['abcde abcde', 'a'])
  await press()
  expect(lines(1)).toEqual([unitLine(2, 4)])
  expect(lines(2)).toEqual([tr('errors.units.TOO_SHORT', { min: 2 })])
  expect(checks.at(-1)).toEqual({
    'payload.entries[0].units': ['TOO_LONG'],
    'payload.entries[1].units': ['TOO_SHORT'],
  })
})

function entriesOfLetters(count: number, size: number) {
  return Array.from({ length: count }, () => ALPHABET.slice(0, size))
}

test.each(UIS)(
  '[web-item-reorder/R2-S26] More than 200 units in all stops the Save with a list-level message and no mark, UI language $ui',
  async ({ ui }) => {
    // (a) 200 units in all: one request
    await fill(ui, 'letters', entriesOfLetters(8, 25), { [patch]: savesAs })
    expect(totalCounter().textContent).toBe(
      tr('totalCounter', { count: 200, max: 200 }),
    )
    expect(totalCounter().className).not.toContain(styles.over)
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    cleanup()
    fetchMock.mockReset()
    // (b) 201: no request, the list-level message, no mark, the banner, focus on "Save"
    await fill(ui, 'letters', [
      ...entriesOfLetters(7, 25),
      ...entriesOfLetters(2, 13),
    ])
    await press()
    expect(writes()).toEqual([])
    expect(checks.at(-1)).toEqual({ 'payload.entries': ['TOO_LONG'] })
    expect(marked()).toEqual([])
    const list = groupEl().querySelector(`.${styles.listEnd} ul`)!
    expect(
      Array.from(list.querySelectorAll('li')).map((item) => item.textContent),
    ).toEqual([tr('errors.totalTooMany', { max: 200 })])
    expect(list.querySelector('li svg')).not.toBeNull()
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(banner()!.textContent).toBe(bundle().errors.VALIDATION_FAILED)
    await waitFor(() => expect(document.activeElement).toBe(saveButton()))
    expect(totalCounter().textContent).toBe(
      tr('totalCounter', { count: 201, max: 200 }),
    )
    expect(totalCounter().className).toContain(styles.over)
    expect(totalCounter().querySelector('svg')).not.toBeNull()
    // (c) the first entry cleared: its own key, the total (176) is not over
    typeText(1, '')
    await press()
    expect(checks.at(-1)).toEqual({
      'payload.entries[0].units': ['REQUIRED'],
    })
    expect(groupEl().querySelector(`.${styles.listEnd} ul`)).toBeNull()
    expect(marked()).toEqual([area(1)])
  },
)

test('[web-item-reorder/R2-S26] An entry error and a total over 200 together are two keys, one mark and the banner', async () => {
  await fill('en', 'letters', ['', ...entriesOfLetters(8, 25), 'ab'])
  await press()
  expect(Object.keys(checks.at(-1) as object)).toEqual([
    'payload.entries[0].units',
    'payload.entries',
  ])
  expect(marked()).toEqual([area(1)])
  expect(lines(1)).toEqual([REQUIRED()])
  await waitFor(() => expect(banner()).not.toBeNull())
  expect(listLines()).toEqual([tr('errors.totalTooMany', { max: 200 })])
})

test.each(UIS)(
  '[web-item-reorder/R2-S27] Everything the check finds is shown at once, and focus goes once to the first marked control, UI language $ui',
  async ({ ui }) => {
    await fill(ui, 'words', ['', 'go go', 'fine words', `${'a'.repeat(101)} a`])
    await press()
    expect(writes()).toEqual([])
    expect(Object.keys(checks.at(-1) as object)).toEqual([
      'payload.entries[0].units',
      'payload.entries[1].units',
      'payload.entries[3].units',
    ])
    expect(lines(1)).toEqual([REQUIRED()])
    expect(lines(2)).toEqual([SAME()])
    expect(lines(3)).toEqual([])
    expect(lines(4)).toEqual([unitLine(1, 100)])
    expect(marked()).toEqual([area(1), area(2), area(4)])
    await waitFor(() => expect(document.activeElement).toBe(area(1)))
    expect(banner()).toBeNull()
    cleanup()
    // only entry 3 faulty
    await fill(ui, 'words', ['go went', 'fine words', ''])
    await press()
    expect(marked()).toEqual([area(3)])
    await waitFor(() => expect(document.activeElement).toBe(area(3)))
    expect(banner()).toBeNull()
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S28] One control carries one mark for one key, whatever the number of lines it shows, UI language $ui',
  async ({ ui }) => {
    await fill(ui, 'letters', [`${SPACED} abcde`])
    await press()
    expect(Object.keys(checks.at(-1) as object)).toEqual([
      'payload.entries[0].units',
    ])
    expect(lines(1)).toEqual([MANY(), unitLine(1, 4)])
    expect(marked()).toEqual([area(1)])
    expect(describedTexts(area(1))).toEqual([lines(1).join('')])
    expect(area(1).getAttribute('aria-describedby')).toBe(linesList(1)!.id)
    expect(banner()).toBeNull()
    expect(groupEl().querySelector('[role="alert"], [aria-live]')).toBeNull()
    expect(hintInput(1).getAttribute('aria-invalid')).toBeNull()
  },
)

// R2-S29 to R2-S32: a 400 stubbed for a state the check lets through (or does not: `passCheck`).

const invalid = (errors: { field: string; code: string }[]) =>
  new Response(
    JSON.stringify({ status: 400, code: 'VALIDATION_FAILED', errors }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )
const generic = (code: string) => i18next.t(`fieldErrors.${code}`) as string

type Where = 'mode' | 'text1' | 'text2' | 'text3' | 'hint2' | 'list'
type Case = {
  id: string
  errors: { field: string; code: string }[]
  where: Where
  text: (ui: Ui) => string
  banner?: boolean
}
const err = (field: string, code: string) => ({ field, code })
const CASES_29: Case[] = [
  {
    id: 'mode REQUIRED',
    errors: [err('payload.mode', 'REQUIRED')],
    where: 'mode',
    text: () => tr('errors.mode.REQUIRED'),
  },
  {
    id: 'mode INVALID_FORMAT',
    errors: [err('payload.mode', 'INVALID_FORMAT')],
    where: 'mode',
    text: () => tr('errors.mode.INVALID_FORMAT'),
  },
  {
    id: 'units REQUIRED',
    errors: [err('payload.entries[1].units', 'REQUIRED')],
    where: 'text2',
    text: () => REQUIRED(),
  },
  {
    id: 'units TOO_SHORT',
    errors: [err('payload.entries[1].units', 'TOO_SHORT')],
    where: 'text2',
    text: () => SHORT(),
  },
  {
    id: 'units TOO_LONG',
    errors: [err('payload.entries[1].units', 'TOO_LONG')],
    where: 'text2',
    text: () => MANY(),
  },
  {
    id: 'units INVALID_FORMAT',
    errors: [err('payload.entries[1].units', 'INVALID_FORMAT')],
    where: 'text2',
    text: () => SAME(),
  },
  {
    id: 'unit TOO_LONG',
    errors: [err('payload.entries[0].units[1]', 'TOO_LONG')],
    where: 'text1',
    text: () => unitLine(1, 4),
  },
  {
    id: 'hint TOO_LONG',
    errors: [err('payload.entries[1].hint', 'TOO_LONG')],
    where: 'hint2',
    text: () => tr('errors.hint.TOO_LONG', { max: 100 }),
  },
  {
    id: 'hint REQUIRED',
    errors: [err('payload.entries[1].hint', 'REQUIRED')],
    where: 'hint2',
    text: () => generic('REQUIRED'),
  },
  {
    id: 'no cause in the snapshot',
    errors: [err('payload.entries[2].units', 'TOO_LONG')],
    where: 'text3',
    text: () => generic('TOO_LONG'),
  },
  {
    id: 'entries REQUIRED',
    errors: [err('payload.entries', 'REQUIRED')],
    where: 'list',
    text: () => tr('errors.entriesTooFew', { min: 1 }),
    banner: true,
  },
  {
    id: 'entries TOO_SHORT',
    errors: [err('payload.entries', 'TOO_SHORT')],
    where: 'list',
    text: () => tr('errors.entriesTooFew', { min: 1 }),
    banner: true,
  },
  {
    id: 'entries TOO_LONG',
    errors: [err('payload.entries', 'TOO_LONG')],
    where: 'list',
    text: () => tr('errors.totalTooMany', { max: 200 }),
    banner: true,
  },
  {
    id: 'entry INVALID_TYPE',
    errors: [err('payload.entries[1]', 'INVALID_TYPE')],
    where: 'text2',
    text: () => generic('INVALID_TYPE'),
  },
  {
    id: 'entry REQUIRED',
    errors: [err('payload.entries[1]', 'REQUIRED')],
    where: 'text2',
    text: () => generic('REQUIRED'),
  },
  {
    id: 'units INVALID_TYPE',
    errors: [err('payload.entries[1].units', 'INVALID_TYPE')],
    where: 'text2',
    text: () => generic('INVALID_TYPE'),
  },
  {
    id: 'units[0] REQUIRED',
    errors: [err('payload.entries[0].units[0]', 'REQUIRED')],
    where: 'text1',
    text: () => generic('REQUIRED'),
  },
  {
    id: 'hint INVALID_TYPE',
    errors: [err('payload.entries[1].hint', 'INVALID_TYPE')],
    where: 'hint2',
    text: () => generic('INVALID_TYPE'),
  },
  {
    id: 'mode INVALID_TYPE',
    errors: [err('payload.mode', 'INVALID_TYPE')],
    where: 'mode',
    text: () => generic('INVALID_TYPE'),
  },
  {
    id: 'entries INVALID_TYPE',
    errors: [err('payload.entries', 'INVALID_TYPE')],
    where: 'list',
    text: () => generic('INVALID_TYPE'),
    banner: true,
  },
]

test.each(UIS.flatMap((each) => CASES_29.map((one) => ({ ...each, one }))))(
  '[web-item-reorder/R2-S29] A backend 400 is mapped to the control of its path and a message, $one.id, UI language $ui',
  async ({ ui, one }) => {
    passCheck = true
    await fill(ui, 'letters', ['a abcde', ALPHABET, 'a b'], {
      [patch]: () => invalid(one.errors),
    })
    await press()
    await waitFor(() => expect(writes()).toEqual([patch]))
    const control: Record<Exclude<Where, 'list'>, () => Element> = {
      mode: () => radioOf(ui, 'words'),
      text1: () => area(1),
      text2: () => area(2),
      text3: () => area(3),
      hint2: () => hintInput(2),
    }
    if (one.where === 'list') {
      const list = groupEl().querySelector(`.${styles.listEnd} ul`)!
      await waitFor(() =>
        expect(
          Array.from(list.querySelectorAll('li')).map((i) => i.textContent),
        ).toEqual([one.text(ui)]),
      )
      expect(marked()).toEqual([])
      await waitFor(() => expect(banner()).not.toBeNull())
      return
    }
    const target = control[one.where]()
    await waitFor(() => expect(marked()).toHaveLength(1))
    // the mode group marks its first radio only and describes every radio
    const first = one.where === 'mode' ? radioOf(ui, 'words') : target
    expect(marked()).toEqual([first])
    expect(describedTexts(first)).toContain(one.text(ui))
    if (one.where === 'mode') {
      const messageId = first.getAttribute('aria-describedby')
      for (const mode of ['words', 'sentences', 'letters'] as const) {
        expect(radioOf(ui, mode).getAttribute('aria-describedby')).toBe(
          messageId,
        )
      }
      expect(document.getElementById(messageId!)!.tagName).toBe('UL')
    }
    await waitFor(() => expect(document.activeElement).toBe(first))
    expect(banner()).toBeNull()
    // the typed texts and the mode stay
    expect(texts()).toEqual(['a abcde', ALPHABET, 'a b'])
    expect(radioOf(ui, 'letters').checked).toBe(true)
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S30] A 400 with several unit keys of one entry marks one control and adds the banner, UI language $ui',
  async ({ ui }) => {
    passCheck = true
    await fill(ui, 'letters', ['abcde fghij k'], {
      [patch]: () =>
        invalid([
          err('payload.entries[0].units[0]', 'TOO_LONG'),
          err('payload.entries[0].units[1]', 'TOO_LONG'),
        ]),
    })
    await press()
    await waitFor(() => expect(lines(1)).toEqual([unitLine(2, 4)]))
    expect(marked()).toEqual([area(1)])
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(banner()!.textContent).toBe(bundle().errors.VALIDATION_FAILED)
    await waitFor(() => expect(document.activeElement).toBe(area(1)))
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S31] The check and a 400 read the same, and an error the Editor cannot place falls back to the banner, UI language $ui',
  async ({ ui }) => {
    await fill(ui, 'words', ['go go', 'fine words'])
    await press()
    expect(lines(1)).toEqual([SAME()])
    cleanup()
    fetchMock.mockReset()
    // the same errors through the prop of the Editor
    await i18next.changeLanguage(ui)
    const props = (errors: Record<string, string[]>) => (
      <ReorderEditor
        payload={payloadOf('words', e(['go', 'go']), e(['fine', 'words']))}
        onChange={() => {}}
        errors={errors}
        lang="en"
        onBusy={() => {}}
        registerCheck={() => {}}
      />
    )
    const view = render(props({}))
    view.rerender(props({ 'payload.entries[0].units': ['INVALID_FORMAT'] }))
    expect(
      Array.from(document.querySelectorAll('ul > li')).map(
        (item) => item.textContent,
      ),
    ).toEqual([SAME()])
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(1)
    view.unmount()
    // an index the payload does not have, an unknown field and a bare payload
    for (const field of [
      { field: 'payload.entries[9].units', code: 'REQUIRED' },
      { field: 'payload', code: 'UNKNOWN_FIELD' },
      { field: 'payload', code: 'INVALID_FORMAT' },
    ]) {
      passCheck = false
      await fill(ui, 'words', ['go went', 'fine words'], {
        [patch]: () => invalid([field]),
      })
      await press()
      await waitFor(() => expect(banner()).not.toBeNull())
      expect(banner()!.textContent).toBe(bundle().errors.VALIDATION_FAILED)
      expect(marked()).toEqual([])
      await waitFor(() => expect(document.activeElement).toBe(saveButton()))
      cleanup()
      fetchMock.mockReset()
      emitted.length = 0
    }
    // two keys for one control: one mark and the banner beside its message
    await fill(ui, 'words', ['go went', 'fine words'], {
      [patch]: () =>
        invalid([
          err('payload.entries[0].units', 'REQUIRED'),
          err('payload.entries[0]', 'REQUIRED'),
        ]),
    })
    await press()
    await waitFor(() => expect(banner()).not.toBeNull())
    expect(marked()).toEqual([area(1)])
    expect(lines(1)).toEqual([REQUIRED()])
    await waitFor(() => expect(document.activeElement).toBe(area(1)))
  },
)

test('[web-item-reorder/R2-S32] A 400 that arrives after an entry was moved or removed during the Save is mapped by the ids of the Save press', async () => {
  let release: (response: Response) => void = () => {}
  const held = new Promise<Response>((resolve) => {
    release = resolve
  })
  await fill('en', 'words', ['A a', 'B b', 'C c'], { [patch]: () => held })
  await press()
  await waitFor(() => expect(writes()).toEqual([patch]))
  expect(checks).toEqual([null])
  // while it is in flight: remove B, then move A down (the entries now read C, A)
  fireEvent.click(removeEntry(2))
  confirmRemove()
  fireEvent.click(down(1))
  expect(texts()).toEqual(['C c', 'A a'])
  release(
    invalid([
      err('payload.entries[0].hint', 'TOO_LONG'),
      err('payload.entries[1].units', 'INVALID_FORMAT'),
    ]),
  )
  await waitFor(() =>
    expect(hintInput(2).getAttribute('aria-invalid')).toBe('true'),
  )
  expect(describedTexts(hintInput(2))).toContain(
    tr('errors.hint.TOO_LONG', { max: 100 }),
  )
  expect(hintInput(1).getAttribute('aria-invalid')).toBeNull()
  expect(marked()).toEqual([hintInput(2)])
  expect(lines(1)).toEqual([])
  expect(lines(2)).toEqual([])
  await waitFor(() => expect(document.activeElement).toBe(hintInput(2)))
  // the key of the removed entry went with it: two keys, one mark, the banner
  await waitFor(() => expect(banner()).not.toBeNull())
  expect(texts()).toEqual(['C c', 'A a'])
  expect(addEntry().disabled).toBe(false)
  expect(removeEntry(1).disabled).toBe(false)
  expect(writes()).toEqual([patch])
})

test('[web-item-reorder/R2-S32] A mode change during the Save keeps the lines derived from the snapshot and drops what the new cut fixed', async () => {
  let release: (response: Response) => void = () => {}
  const held = new Promise<Response>((resolve) => {
    release = resolve
  })
  passCheck = true
  await fill('en', 'letters', ['abcde f'], { [patch]: () => held })
  await press()
  await waitFor(() => expect(writes()).toEqual([patch]))
  // the mode is changed in flight: in words nothing is over the limit
  pick('en', 'words')
  release(invalid([err('payload.entries[0].units', 'TOO_LONG')]))
  await waitFor(() => expect(banner()).not.toBeNull())
  // the cause held in the snapshot and is gone in the entry: no line, no mark, only the banner
  expect(lines(1)).toEqual([])
  expect(marked()).toEqual([])
})

test.each(UIS)(
  '[web-item-reorder/R2-S35] A mode change that leaves more than 25 units in one entry marks that entry and says it like any other, UI language $ui',
  async ({ ui }) => {
    await start(ui, payloadOf('sentences', e([ALPHABET]), e(['cat dog'])))
    const radio = pick(ui, 'letters')
    expect(chipTexts(1)).toHaveLength(26)
    expect(area(1).getAttribute('aria-invalid')).toBe('true')
    expect(lines(1)).toEqual([MANY()])
    expect(isOver(1).some(Boolean)).toBe(false)
    expect(countOf(1).textContent).toBe(tr('unitCount', { count: 26, max: 25 }))
    expect(countOf(1).className).toContain(styles.over)
    expect(countOf(1).querySelector('svg')).not.toBeNull()
    expect(lines(2)).toEqual([])
    expect(modeLine()!.textContent).toBe(flagText('1'))
    expect(status().textContent).toBe(flagText('1'))
    expect(document.activeElement).toBe(radio)
    // one letter deleted: the line, the mark and the line under the group go; the status stays
    typeText(1, ALPHABET.slice(1))
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    expect(modeLine()).toBeNull()
    expect(status().textContent).toBe(flagText('1'))
    // typed again: no message returns, only the danger count
    typeText(1, ALPHABET)
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    expect(countOf(1).className).toContain(styles.over)
    // "Save" flags the entry again with the count line
    await press()
    expect(lines(1)).toEqual([MANY()])
    expect(modeLine()!.textContent).toBe(flagText('1'))
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S36] A message about the units that Save reported goes when typing or a mode change fixes its cause, UI language $ui',
  async ({ ui }) => {
    await start(
      ui,
      payloadOf('sentences', e(['I like tea']), e(['one line', 'two lines'])),
    )
    typeText(1, 'I like tea')
    // an unsaved change that keeps entry 1 at one unit
    fireEvent.change(hintInput(1), { target: { value: 'h' } })
    await press()
    expect(lines(1)).toEqual([SHORT()])
    await waitFor(() => expect(document.activeElement).toBe(area(1)))
    const radio = pick(ui, 'words')
    expect(chipTexts(1)).toEqual(['I', 'like', 'tea'])
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    expect(lines(2)).toEqual([])
    expect(status().textContent).toBe('')
    expect(modeLine()).toBeNull()
    expect(document.activeElement).toBe(radio)
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S36] A missing unit and a repeat go with their cause, a message of another kind never takes their place, UI language $ui',
  async ({ ui }) => {
    await fill(ui, 'words', ['', 'go go'])
    await press()
    expect(lines(1)).toEqual([REQUIRED()])
    expect(lines(2)).toEqual([SAME()])
    // a mode change keeps a line whose cause remains
    pick(ui, 'sentences')
    expect(lines(1)).toEqual([REQUIRED()])
    expect(lines(2)).toEqual([])
    pick(ui, 'words')
    expect(lines(1)).toEqual([REQUIRED()])
    // the first unit typed: the line and the mark go, and no "too few" takes its place
    typeText(1, 'go')
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    // the repeat of entry 2 went with the mode change to sentences (one line is one unit: the
    // cause is now "too few", which Save names, not typing): typing does not bring it back
    typeText(2, 'go go go')
    expect(lines(2)).toEqual([])
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S36] The repeat line stays while the text is `go go go` and goes with its mark when the text is `go go went`, UI language $ui',
  async ({ ui }) => {
    await fill(ui, 'words', ['go go'])
    await press()
    expect(lines(1)).toEqual([SAME()])
    typeText(1, 'go go go')
    expect(lines(1)).toEqual([SAME()])
    expect(area(1).getAttribute('aria-invalid')).toBe('true')
    typeText(1, 'go go ')
    expect(lines(1)).toEqual([SAME()])
    typeText(1, 'go go went')
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    typeText(1, 'go')
    expect(lines(1)).toEqual([])
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S36] A single unit flagged by Save stays through a mode change while it is one unit and goes when the new cut gives two, UI language $ui',
  async ({ ui }) => {
    await fill(ui, 'words', ['ab', 'a'])
    await press()
    expect(lines(1)).toEqual([SHORT()])
    expect(lines(2)).toEqual([SHORT()])
    pick(ui, 'sentences')
    expect(lines(1)).toEqual([SHORT()])
    expect(lines(2)).toEqual([SHORT()])
    pick(ui, 'letters')
    // "ab" is two letters now; "a" is still one unit
    expect(lines(1)).toEqual([])
    expect(area(1).getAttribute('aria-invalid')).toBeNull()
    expect(lines(2)).toEqual([SHORT()])
    expect(status().textContent).toBe('')
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S37] A message about a hint or the mode stays until the next Save, as in the twins, UI language $ui',
  async ({ ui }) => {
    const stored = payloadOf('words', e(['I', 'like', 'tea'], 'h'.repeat(101)))
    let answers = 0
    await start(ui, stored, {
      [patch]: (init) =>
        answers++ === 0
          ? invalid([
              err('payload.entries[0].hint', 'TOO_LONG'),
              err('payload.mode', 'INVALID_FORMAT'),
            ])
          : savesAs(init),
    })
    // an unsaved change that keeps the hint and the mode as they are
    typeText(1, 'I like tea')
    await press()
    await waitFor(() =>
      expect(hintInput(1).getAttribute('aria-invalid')).toBe('true'),
    )
    expect(describedTexts(hintInput(1))).toContain(
      tr('errors.hint.TOO_LONG', { max: 100 }),
    )
    expect(radioOf(ui, 'words').getAttribute('aria-invalid')).toBe('true')
    expect(describedTexts(radioOf(ui, 'words'))).toContain(
      tr('errors.mode.INVALID_FORMAT'),
    )
    // the hint is shortened and the mode is checked: both messages stay
    fireEvent.change(hintInput(1), { target: { value: 'h'.repeat(100) } })
    typeText(1, 'I like tea\nShe reads')
    pick(ui, 'sentences')
    expect(hintInput(1).getAttribute('aria-invalid')).toBe('true')
    expect(describedTexts(hintInput(1))).toContain(
      tr('errors.hint.TOO_LONG', { max: 100 }),
    )
    expect(radioOf(ui, 'words').getAttribute('aria-invalid')).toBe('true')
    expect(modeLine()).toBeNull()
    expect(status().textContent).toBe('')
    // the next Save starts with no errors
    await press()
    await waitFor(() => expect(writes()).toEqual([patch, patch]))
    await waitFor(() => expect(marked()).toEqual([]))
    expect(modeLine()).toBeNull()
    expect(status().textContent).toBe('')
  },
)

test.each(UIS)(
  '[web-item-reorder/R2-S38] The line under the mode group names the flagged entries, follows them and goes with the last, UI language $ui',
  async ({ ui }) => {
    const long = e(['I', 'like', 'green', 'apples'])
    const short = e(['cat', 'dog'])
    await start(
      ui,
      payloadOf(
        'words',
        ...Array.from({ length: 12 }, (_, at) =>
          at === 2 || at === 6 || at === 11 ? long : short,
        ),
      ),
    )
    pick(ui, 'letters')
    expect(modeLine()!.textContent).toBe(flagText('3', '7', '12'))
    if (ui === 'en') {
      expect(modeLine()!.textContent).toBe(
        'Entries 3, 7 and 12 do not fit this mode.',
      )
    } else {
      expect(modeLine()!.textContent).toBe(
        'Задания 3, 7 и 12 не подходят для этого режима.',
      )
    }
    const said = status().textContent
    expect(said).toBe(flagText('3', '7', '12'))
    typeText(7, 'I like')
    expect(modeLine()!.textContent).toBe(flagText('3', '12'))
    typeText(12, 'I like')
    expect(modeLine()!.textContent).toBe(flagText('3'))
    typeText(3, 'I like')
    expect(modeLine()).toBeNull()
    expect(status().textContent).toBe(said)
    expect(
      Array.from(groupEl().querySelectorAll('p')).filter((p) =>
        /not fit|не подходит|не подходят/.test(p.textContent ?? ''),
      ),
    ).toHaveLength(0)
  },
)

test('[web-item-reorder/R2-S38] The line stands under the instruction and before the first entry, is no live region and adds no mark', async () => {
  await flagged('en')
  const line = modeLine()!
  const instruction = document.getElementById(
    modeFieldset().getAttribute('aria-describedby')!,
  )!
  expect(
    instruction.compareDocumentPosition(line) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(
    line.compareDocumentPosition(blocks()[0]) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(line.closest('[role], [aria-live]')).toBeNull()
  expect(marked()).toEqual([area(1)])
})

test('[web-item-reorder/R2-S38] An entry with only a missing-unit or a repeat message is not named by the line, and one flagged by Save for a unit over its limit is', async () => {
  await fill('en', 'letters', ['', 'a a', 'abcde f'])
  await press()
  expect(lines(1)).toEqual([REQUIRED()])
  expect(lines(2)).toEqual([SAME()])
  expect(lines(3)).toEqual([unitLine(1, 4)])
  expect(modeLine()!.textContent).toBe(flagText('3'))
  expect(status().textContent).toBe('')
})

test.each(UIS)(
  '[web-item-reorder/R2-S22] The lines and the flags move with their entry, and the line under the mode group renumbers, UI language $ui',
  async ({ ui }) => {
    await start(
      ui,
      payloadOf(
        'words',
        e(['cat', 'dog']),
        e(['I', 'like', 'green', 'apples']),
        e(['a', 'b']),
      ),
    )
    pick(ui, 'letters')
    expect(lines(2)).toEqual([unitLine(2, 4)])
    expect(modeLine()!.textContent).toBe(flagText('2'))
    // moved down: the line, the mark and the over-limit chips go with the entry
    fireEvent.click(down(2))
    expect(lines(2)).toEqual([])
    expect(lines(3)).toEqual([unitLine(2, 4)])
    expect(marked()).toEqual([area(3)])
    expect(isOver(3)).toEqual([false, false, true, true])
    expect(modeLine()!.textContent).toBe(flagText('3'))
    // an entry removed before it: the line follows and the number drops
    fireEvent.click(removeEntry(1))
    confirmRemove()
    expect(lines(2)).toEqual([unitLine(2, 4)])
    expect(marked()).toEqual([area(2)])
    expect(modeLine()!.textContent).toBe(flagText('2'))
    // an entry added after it changes nothing
    fireEvent.click(addEntry())
    expect(lines(2)).toEqual([unitLine(2, 4)])
    expect(lines(3)).toEqual([])
    expect(modeLine()!.textContent).toBe(flagText('2'))
    // the entry removed: its line and the line under the group go with it
    fireEvent.click(removeEntry(2))
    confirmRemove()
    expect(marked()).toEqual([])
    expect(modeLine()).toBeNull()
  },
)
