import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../i18n'
import type { Item } from '../api/items'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { EditorPane, type EditorView } from './EditorPane'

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

function shown(
  overrides: Partial<Extract<EditorView, { kind: 'item' }>> = {},
): EditorView {
  return {
    kind: 'item',
    item: item(),
    partTitle: 'Vocabulary',
    position: 2,
    total: 3,
    lang: 'en',
    ...overrides,
  }
}

const pane = () => screen.getByRole('region', { name: en.items.editor.label })

test('[web-content-items/R1-S18] With no selection the pane is a region with the muted prompt and no head', () => {
  render(<EditorPane view={{ kind: 'prompt' }} />)
  const text = within(pane()).getByText(en.items.editor.empty)
  expect(text.tagName).toBe('P')
  expect(within(pane()).queryByRole('heading')).toBeNull()
})

test('[web-content-items/R1-S19] A selected item shows the icon, the h2, the position line and the read-only text in a box', () => {
  const { container } = render(<EditorPane view={shown()} />)
  const heading = within(pane()).getByRole('heading', { level: 2 })
  expect(heading.textContent).toBe('Theory')
  expect(heading.getAttribute('tabindex')).toBe('-1')
  expect(within(pane()).getByText('Item 2 of 3 in “Vocabulary”')).toBeTruthy()
  // the muted type icon sits in the head, hidden from the accessibility tree
  expect(container.querySelector('svg')).not.toBeNull()
  expect(heading.closest('div')!.parentElement!.querySelector('svg')).not.toBe(
    null,
  )
  // the text is shown read-only: no input, textarea or select (the head's three buttons are R3-S1)
  expect(within(pane()).getByText('Hello, my name is Anna.')).toBeTruthy()
  expect(pane().querySelector('input, textarea, select')).toBeNull()
  expect(within(pane()).getAllByRole('heading')).toHaveLength(1)
  // the head and the box share one column
  const column = heading.closest('section > div')!
  expect(column.querySelector('[lang]')).not.toBeNull()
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

test('[web-content-items/R1-S22] The text is rendered as safe content under the course language, whatever the UI language', () => {
  render(
    <EditorPane
      view={shown({
        lang: 'ru',
        item: item({
          payload: { text: '**bold** and <script>x</script> $x^2$' },
        }),
      })}
    />,
  )
  const root = pane().querySelector('[lang]')!
  expect(root.getAttribute('lang')).toBe('ru')
  expect(root.querySelector('strong')!.textContent).toBe('bold')
  expect(root.querySelector('script')).toBeNull()
  expect(root.querySelector('.katex')).not.toBeNull()
  expect(pane().querySelector('input, textarea, [contenteditable]')).toBeNull()
})

test('[web-content-items/R1-S19] Headings of the text start at level 3, below the h2 of the item', () => {
  render(
    <EditorPane view={shown({ item: item({ payload: { text: '# Top' } }) })} />,
  )
  expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Top')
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
  const buttons = within(pane()).getAllByRole('button')
  expect(buttons.map((b) => b.textContent)).toEqual(['Up', 'Down', 'Delete'])
  expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
    'Up: Greetings',
    'Down: Greetings',
    'Delete: Greetings',
  ])
  // an item with no title is named by its type name
  cleanup()
  render(<EditorPane view={shown()} />)
  expect(
    within(pane())
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label')),
  ).toEqual(['Up: Theory', 'Down: Theory', 'Delete: Theory'])
})

test('[web-content-items/R3-S1] The Russian head reads «Вверх», «Вниз» and «Удалить»', async () => {
  await i18next.changeLanguage('ru')
  const { container } = render(<EditorPane view={shown()} />)
  expect(
    within(container)
      .getAllByRole('button')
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
    return within(pane())
      .getAllByRole('button')
      .map((b) => (b as HTMLButtonElement).disabled)
  }
  expect(state(1, 3)).toEqual([true, false, false])
  expect(state(2, 3)).toEqual([false, false, false])
  expect(state(3, 3)).toEqual([false, true, false])
  expect(state(1, 1)).toEqual([true, true, false])
})
