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

function SpiedEditor(props: EditorProps<ReorderPayload>) {
  return (
    <ReorderEditor
      {...props}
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

    // state A
    expect(entryCounter().textContent).toBe(counts[0])
    expect(totalCounter().textContent).toBe(totals[0])
    expect(removeEntry(1).disabled).toBe(true)
    expect(up(1).disabled).toBe(true)
    expect(down(1).disabled).toBe(true)

    // state B
    for (let at = 1; at < 25; at += 1) {
      expect(addEntry().disabled).toBe(false)
      fireEvent.click(addEntry())
      expect(up(1).disabled).toBe(true)
      expect(down(at + 1).disabled).toBe(true)
    }
    expect(blocks()).toHaveLength(25)
    expect(addEntry().disabled).toBe(true)
    expect(entryCounter().textContent).toBe(counts[1])
    expect(down(24).disabled).toBe(false)
    const adds = emitted.length
    fireEvent.click(addEntry())
    expect(blocks()).toHaveLength(25)
    expect(emitted).toHaveLength(adds)

    // state C
    for (let at = 1; at <= 25; at += 1) {
      typeText(
        at,
        Array.from({ length: at === 25 ? 9 : 8 }, () => 'w').join(' '),
      )
    }
    expect(totalCounter().textContent).toBe(totals[1])
    expect(totalCounter().className).toContain(styles.over)
    expect(totalCounter().querySelector('svg')).not.toBeNull()
    expect(addEntry().disabled).toBe(true)
    expect(writes()).toEqual([])

    // state D
    fireEvent.click(removeEntry(25))
    confirmRemove()
    expect(totalCounter().textContent).toBe(totals[2])
    expect(totalCounter().className).not.toContain(styles.over)
    expect(totalCounter().querySelector('svg')).toBeNull()
    expect(addEntry().disabled).toBe(false)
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
  typeText(1, 'First onee')
  const field = area(1)
  field.focus()
  typeText(1, 'Fixrst onee')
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
  expect(field.value).toBe('Fixrst onee')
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
  typeText(1, 'Mine too')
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
