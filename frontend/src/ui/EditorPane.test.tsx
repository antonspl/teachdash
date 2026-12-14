import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../i18n'
import type { Item } from '../api/items'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { EditorPane, type EditorDraft, type EditorView } from './EditorPane'

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 'i2',
    type: 'theory',
    title: null,
    payload: { text: 'Hello, my name is Anna.' },
    position: 2,
    version: 1,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

// The draft of an item with no unsaved changes, as the page gives it.
function draftOf(shownItem: Item): EditorDraft {
  return {
    title: shownItem.title ?? '',
    payload: shownItem.payload,
    unsaved: false,
    setTitle: () => undefined,
    setPayload: () => undefined,
  }
}

function shown(
  overrides: Partial<Extract<EditorView, { kind: 'item' }>> = {},
): EditorView {
  const shownItem = overrides.item ?? item()
  return {
    kind: 'item',
    item: shownItem,
    partTitle: 'Vocabulary',
    position: 2,
    total: 3,
    lang: 'en',
    draft: draftOf(shownItem),
    ...overrides,
  }
}

const pane = () => screen.getByRole('region', { name: en.items.editor.label })
// The head's word buttons, not the form's.
const headButtons = () =>
  within(pane())
    .getAllByRole('button')
    .filter((button) => !button.closest('form'))

test('[web-content-items/R1-S18] With no selection the pane is a region with the muted prompt and no head', () => {
  render(<EditorPane view={{ kind: 'prompt' }} />)
  const text = within(pane()).getByText(en.items.editor.empty)
  expect(text.tagName).toBe('P')
  expect(within(pane()).queryByRole('heading')).toBeNull()
})

test('[web-content-items/R1-S19] A selected item shows the icon, the h2 and the position line, then the empty Title field, the textarea with the text and the footer', () => {
  const { container } = render(<EditorPane view={shown()} />)
  const heading = within(pane()).getByRole('heading', { level: 2 })
  expect(heading.textContent).toBe('Theory')
  expect(heading.getAttribute('tabindex')).toBe('-1')
  const position = within(pane()).getByText('Item 2 of 3 in “Vocabulary”')
  // the muted type icon sits in the head, hidden from the accessibility tree
  expect(container.querySelector('svg')).not.toBeNull()
  expect(heading.closest('div')!.parentElement!.querySelector('svg')).not.toBe(
    null,
  )
  // below the head, in this order: the empty field "Title (optional)", the Theory editor's
  // textarea "Text" holding the text, and the footer with "Save", "Discard" and "Saved"
  const title = within(pane()).getByRole('textbox', {
    name: en.items.editor.titleLabel,
  }) as HTMLInputElement
  expect(title.tagName).toBe('INPUT')
  expect(title.value).toBe('')
  const text = within(pane()).getByRole('textbox', {
    name: en.items.theory.textLabel,
  }) as HTMLTextAreaElement
  expect(text.tagName).toBe('TEXTAREA')
  expect(text.value).toBe('Hello, my name is Anna.')
  const save = within(pane()).getByRole('button', {
    name: en.items.editor.save,
  })
  const discard = within(pane()).getByRole('button', {
    name: en.items.editor.discard,
  })
  const note = within(pane()).getByText(en.items.editor.note.saved)
  const order = [position, title, text, save, discard, note]
  for (const [index, element] of order.slice(1).entries()) {
    expect(
      order[index].compareDocumentPosition(element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  }
  // the head and the form share one column
  const column = heading.closest('section > div')!
  expect(column.contains(title.closest('form'))).toBe(true)
  // the only heading of the pane is the item's
  expect(within(pane()).getAllByRole('heading')).toHaveLength(1)
})

test('[web-content-items/R1-S19] The Russian position line reads as in the spec', async () => {
  await i18next.changeLanguage('ru')
  render(<EditorPane view={shown({ partTitle: 'Лексика' })} />)
  expect(screen.getByText('Элемент 2 из 3 в части «Лексика»')).toBeTruthy()
  expect(
    screen.getByRole('region', { name: ru.items.editor.label }),
  ).toBeTruthy()
})

test('[web-content-items/R1-S20] An item with no title is headed by its type name, in en and ru, an unknown type as "Other item"', async () => {
  const { rerender } = render(<EditorPane view={shown()} />)
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Theory')
  rerender(
    <EditorPane
      view={shown({ item: item({ type: 'gap-fill', payload: {} }) })}
    />,
  )
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    'Other item',
  )
  await i18next.changeLanguage('ru')
  rerender(<EditorPane view={shown()} />)
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Теория')
  rerender(
    <EditorPane view={shown({ item: item({ title: 'Приветствие' }) })} />,
  )
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    'Приветствие',
  )
})

test('[web-content-items/R1-S21] A 200-letter title and a long word are in the heading whole, with the position line after it', () => {
  const long = 'ы'.repeat(200)
  render(<EditorPane view={shown({ item: item({ title: long }) })} />)
  const heading = screen.getByRole('heading', { level: 2 })
  expect(heading.textContent).toBe(long)
  expect(heading.nextElementSibling!.textContent).toBe(
    'Item 2 of 3 in “Vocabulary”',
  )
})

test('[web-content-items/R1-S22] The Title field and the textarea carry the content language, the labels and the footer the UI language', () => {
  render(
    <EditorPane
      view={shown({
        lang: 'ru',
        item: item({
          title: 'Приветствие',
          payload: { text: '**bold** and <script>x</script> $x^2$' },
        }),
      })}
    />,
  )
  const title = within(pane()).getByRole('textbox', {
    name: en.items.editor.titleLabel,
  })
  const text = within(pane()).getByRole('textbox', {
    name: en.items.theory.textLabel,
  }) as HTMLTextAreaElement
  expect(title.getAttribute('lang')).toBe('ru')
  expect(text.getAttribute('lang')).toBe('ru')
  // the text is edited as written: nothing in it is rendered or run
  expect(text.value).toBe('**bold** and <script>x</script> $x^2$')
  expect(pane().querySelector('strong, script, .katex')).toBeNull()
  // nothing else in the pane carries a language of its own
  expect([...pane().querySelectorAll('[lang]')]).toEqual([title, text])
})

test('[web-content-items/R1-S19] A Markdown heading of the text stays in the textarea: the h2 is the only heading of the pane', () => {
  render(
    <EditorPane view={shown({ item: item({ payload: { text: '# Top' } }) })} />,
  )
  expect(
    (
      screen.getByRole('textbox', {
        name: en.items.theory.textLabel,
      }) as HTMLTextAreaElement
    ).value,
  ).toBe('# Top')
  expect(screen.getAllByRole('heading').map((h) => h.tagName)).toEqual(['H2'])
})

test('[web-content-items/R1-S4] An item of an unknown type shows its head alone, with no box', () => {
  render(
    <EditorPane
      view={shown({ item: item({ type: 'gap-fill', payload: { text: 'x' } }) })}
    />,
  )
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    'Other item',
  )
  expect(pane().querySelector('[lang]')).toBeNull()
  expect(screen.queryByText('x')).toBeNull()
})

test('[web-content-items/R1-S31] While the id is unresolved the pane shows the muted "Loading…" and no head', () => {
  render(<EditorPane view={{ kind: 'loading' }} />)
  expect(within(pane()).getByText(en.ui.loading)).toBeTruthy()
  expect(within(pane()).queryByRole('heading')).toBeNull()
})

test('[web-content-items/R3-S1] The head holds "Up", "Down" and "Delete" in that order, named with the title', () => {
  render(<EditorPane view={shown({ item: item({ title: 'Greetings' }) })} />)
  const buttons = headButtons()
  expect(buttons.map((b) => b.textContent)).toEqual(['Up', 'Down', 'Delete'])
  expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
    'Up: Greetings',
    'Down: Greetings',
    'Delete: Greetings',
  ])
  // an item with no title is named by its type name
  cleanup()
  render(<EditorPane view={shown()} />)
  expect(headButtons().map((b) => b.getAttribute('aria-label'))).toEqual([
    'Up: Theory',
    'Down: Theory',
    'Delete: Theory',
  ])
})

test('[web-content-items/R3-S1] The Russian head reads «Вверх», «Вниз» and «Удалить»', async () => {
  await i18next.changeLanguage('ru')
  const { container } = render(<EditorPane view={shown()} />)
  expect(
    within(container)
      .getAllByRole('button')
      .filter((b) => !b.closest('form'))
      .map((b) => [b.textContent, b.getAttribute('aria-label')]),
  ).toEqual([
    [ru.items.move.up, `${ru.items.move.up}: ${ru.items.types.theory.full}`],
    [
      ru.items.move.down,
      `${ru.items.move.down}: ${ru.items.types.theory.full}`,
    ],
    [
      ru.items.delete.action,
      `${ru.items.delete.action}: ${ru.items.types.theory.full}`,
    ],
  ])
})

test('[web-content-items/R3-S5] "Up" is disabled on the first item, "Down" on the last, both on the only one', () => {
  const state = (position: number, total: number) => {
    cleanup()
    render(<EditorPane view={shown({ position, total })} />)
    return headButtons().map((b) => (b as HTMLButtonElement).disabled)
  }
  expect(state(1, 3)).toEqual([true, false, false])
  expect(state(2, 3)).toEqual([false, false, false])
  expect(state(3, 3)).toEqual([false, true, false])
  expect(state(1, 1)).toEqual([true, true, false])
})
