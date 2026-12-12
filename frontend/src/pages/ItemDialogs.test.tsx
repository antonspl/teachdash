import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import i18n from '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { ApiError } from '../api/client'
import { DeleteItemDialog } from './ItemDialogs'

// The delete dialog of an item on its own (jsdom has no real modal, so Escape is the
// dialog's native "cancel" event, sent by hand). The page flow (removal, reload, focus) is
// in the Playwright specs.

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18n.changeLanguage('en')
})

function setup(
  send: () => Promise<void> = () => Promise.resolve(),
  heading = 'Theory',
) {
  const onCancel = vi.fn()
  const opener = document.createElement('button')
  document.body.append(opener)
  render(
    <DeleteItemDialog
      heading={heading}
      position={1}
      total={2}
      partTitle="Greetings"
      opener={opener}
      send={send}
      onCancel={onCancel}
    />,
  )
  return { onCancel, opener }
}

function escape() {
  fireEvent(
    screen.getByRole('dialog'),
    new Event('cancel', { cancelable: true }),
  )
}

test('[web-content-items/R3-S14] The dialog shows the position line, then the text, "Keep item" first and focused, the danger "Delete item" second', () => {
  const send = vi.fn(() => Promise.resolve())
  setup(send)

  const dialog = screen.getByRole('dialog', { name: 'Delete “Theory”?' })
  const paragraphs = Array.from(dialog.querySelectorAll('p')).map(
    (paragraph) => paragraph.textContent,
  )
  expect(paragraphs).toEqual([
    'Item 1 of 2 in “Greetings”',
    'The item is deleted. This cannot be undone.',
  ])
  const labels = within(dialog)
    .getAllByRole('button')
    .map((button) => button.textContent)
  expect(labels.slice(-2)).toEqual(['Keep item', 'Delete item'])
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Keep item' }),
  )
  expect(send).not.toHaveBeenCalled()
})

test('[web-content-items/R3-S15] "Keep item" calls onCancel and sends nothing', () => {
  const send = vi.fn(() => Promise.resolve())
  const { onCancel } = setup(send)

  fireEvent.click(screen.getByRole('button', { name: 'Keep item' }))

  expect(onCancel).toHaveBeenCalledTimes(1)
  expect(send).not.toHaveBeenCalled()
})

test('[web-content-items/R3-S16] Escape calls onCancel and sends nothing', () => {
  const send = vi.fn(() => Promise.resolve())
  const { onCancel } = setup(send)

  escape()

  expect(onCancel).toHaveBeenCalledTimes(1)
  expect(send).not.toHaveBeenCalled()
})

test('[web-content-items/R3-S20] While the request runs the button reads "Deleting…", Keep and Close are disabled and Escape does nothing', async () => {
  let answer!: () => void
  const send = vi.fn(() => new Promise<void>((resolve) => (answer = resolve)))
  const { onCancel } = setup(send)

  fireEvent.click(screen.getByRole('button', { name: 'Delete item' }))

  const busy = await screen.findByRole('button', { name: 'Deleting…' })
  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(
    (screen.getByRole('button', { name: 'Keep item' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true)
  expect(
    (
      screen.getByRole('button', {
        name: en.ui.closeDialog,
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true)
  escape()
  fireEvent.click(busy)
  expect(onCancel).not.toHaveBeenCalled()
  expect(send).toHaveBeenCalledTimes(1)

  await act(async () => answer())
})

test('[web-content-items/R3-S20] A failure stays in the dialog with the message, the buttons are enabled and focus is on "Delete item"', async () => {
  const send = vi.fn(() =>
    Promise.reject(
      new ApiError({
        message: 'Something went wrong on our side. Please try again later.',
        status: 500,
        code: 'INTERNAL_ERROR',
      }),
    ),
  )
  const { onCancel } = setup(send)
  const confirm = screen.getByRole('button', { name: 'Delete item' })
  confirm.focus()

  fireEvent.click(confirm)

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(en.errors.generic)
  expect(
    (screen.getByRole('button', { name: 'Keep item' }) as HTMLButtonElement)
      .disabled,
  ).toBe(false)
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Delete item' }),
  )
  // Keep and Escape close it as before
  fireEvent.click(screen.getByRole('button', { name: 'Keep item' }))
  escape()
  expect(onCancel).toHaveBeenCalledTimes(2)
})

test('[web-content-items/R3-S24] In Russian the dialog reads «Удалить «Теория»?», the position line «Элемент 1 из 2 в части «Greetings»» and the Russian buttons', async () => {
  await i18n.changeLanguage('ru')
  setup(undefined, ru.items.types.theory.full)

  const dialog = screen.getByRole('dialog', { name: 'Удалить «Теория»?' })
  const paragraphs = Array.from(dialog.querySelectorAll('p')).map(
    (paragraph) => paragraph.textContent,
  )
  expect(paragraphs).toEqual([
    'Элемент 1 из 2 в части «Greetings»',
    'Элемент будет удалён. Это действие нельзя отменить.',
  ])
  expect(screen.getByRole('button', { name: 'Оставить элемент' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Удалить элемент' })).toBeTruthy()
})
