import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import styles from './Field.module.css'
import { TextArea } from './TextArea'

afterEach(() => {
  cleanup()
})

test('A labelled native textarea of 12 rows by default, with no maxlength, in its own language', () => {
  const onChange = vi.fn()
  render(<TextArea label="Text" value="Hello" lang="ru" onChange={onChange} />)
  const field = screen.getByRole('textbox', { name: 'Text' })
  expect(field.tagName).toBe('TEXTAREA')
  expect(field.getAttribute('rows')).toBe('12')
  expect(field.hasAttribute('maxlength')).toBe(false)
  expect(field.getAttribute('lang')).toBe('ru')
  expect(field.className).toContain(styles.textarea)
  expect(field.hasAttribute('aria-invalid')).toBe(false)
  fireEvent.change(field, { target: { value: 'Hello\nworld' } })
  expect(onChange).toHaveBeenCalledWith('Hello\nworld')
})

test('An error marks the textarea invalid and describes it with the message under it', () => {
  render(
    <TextArea
      label="Text"
      value=""
      error="Enter the text."
      onChange={() => {}}
    />,
  )
  const field = screen.getByRole('textbox', { name: 'Text' })
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(field.className).toContain(styles.invalid)
  const message = document.getElementById(
    field.getAttribute('aria-describedby')!,
  )!
  expect(message.textContent).toBe('Enter the text.')
  expect(message.getAttribute('role')).toBe(null)
})

test('A hint stands under the control and describes it; the other fields keep their output', () => {
  const { rerender } = render(
    <TextArea
      label="Text"
      value=""
      hint="Write a gap in [ ]."
      onChange={() => {}}
    />,
  )
  const field = screen.getByRole('textbox', { name: 'Text' })
  const hint = screen.getByText('Write a gap in [ ].')
  expect(hint.className).toContain(styles.hint)
  expect(field.getAttribute('aria-describedby')).toBe(hint.id)
  expect(field.hasAttribute('aria-invalid')).toBe(false)
  expect(
    field.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  rerender(<TextArea label="Text" value="" onChange={() => {}} />)
  expect(
    screen
      .getByRole('textbox', { name: 'Text' })
      .hasAttribute('aria-describedby'),
  ).toBe(false)
})

test('invalid marks the textarea with the danger border and describedBy names the messages shown elsewhere, after the hint', () => {
  render(
    <TextArea
      label="Text"
      value=""
      hint="A hint"
      invalid
      describedBy="messages"
      onChange={() => {}}
    >
      <ul id="messages">
        <li>One</li>
      </ul>
    </TextArea>,
  )
  const field = screen.getByRole('textbox', { name: 'Text' })
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(field.className).toContain(styles.invalid)
  const hint = screen.getByText('A hint')
  expect(field.getAttribute('aria-describedby')).toBe(`${hint.id} messages`)
  const list = document.getElementById('messages')!
  expect(
    hint.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(field.closest('div')).toBe(list.closest('div'))
})

test('limits stands under the hint as a muted paragraph and is always part of the description, before the messages', () => {
  render(
    <TextArea
      label="Text"
      value=""
      hint="A hint"
      limits="Gaps: 0 of 25"
      invalid
      describedBy="messages"
      onChange={() => {}}
    />,
  )
  const field = screen.getByRole('textbox', { name: 'Text' })
  const hint = screen.getByText('A hint')
  const limits = screen.getByText('Gaps: 0 of 25')
  expect(limits.className).toContain(styles.hint)
  expect(limits.className).toContain(styles.limits)
  expect(
    hint.compareDocumentPosition(limits) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(field.getAttribute('aria-describedby')).toBe(
    `${hint.id} ${limits.id} messages`,
  )
})

test('limits without a hint still describes the control, and no limits adds nothing', () => {
  const { rerender } = render(
    <TextArea label="Text" value="" limits="Up to 500" onChange={() => {}} />,
  )
  const field = screen.getByRole('textbox', { name: 'Text' })
  expect(field.getAttribute('aria-describedby')).toBe(
    screen.getByText('Up to 500').id,
  )
  rerender(<TextArea label="Text" value="" onChange={() => {}} />)
  expect(field.hasAttribute('aria-describedby')).toBe(false)
})

test('flush drops the bottom margin and hideLabel hides the label visually but keeps the name', () => {
  const { container, rerender } = render(
    <TextArea label="Text" value="" onChange={() => {}} />,
  )
  const wrapper = container.firstElementChild as HTMLElement
  expect(wrapper.className).not.toContain(styles.flush)
  expect(screen.getByText('Text').className).not.toContain(
    styles.visuallyHidden,
  )
  rerender(
    <TextArea label="Text" value="" onChange={() => {}} flush hideLabel />,
  )
  const flushed = container.firstElementChild as HTMLElement
  expect(flushed.className).toContain(styles.flush)
  expect(screen.getByText('Text').className).toContain(styles.visuallyHidden)
  expect(screen.getByRole('textbox', { name: 'Text' })).toBeTruthy()
})
