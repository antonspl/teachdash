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
