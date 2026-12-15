import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { InlineAnswerInput } from './InlineAnswerInput'
import styles from './InlineAnswerInput.module.css'

afterEach(() => {
  cleanup()
})

test('A native text input named by its label, in the content language, that reports what is typed', () => {
  const onChange = vi.fn()
  render(
    <InlineAnswerInput
      label="Gap 1"
      value="cat"
      lang="en"
      onChange={onChange}
    />,
  )
  const input = screen.getByRole('textbox', {
    name: 'Gap 1',
  }) as HTMLInputElement
  expect(input.tagName).toBe('INPUT')
  expect(input.type).toBe('text')
  expect(input.value).toBe('cat')
  expect(input.getAttribute('lang')).toBe('en')
  expect(input.className).toContain(styles.input)
  fireEvent.change(input, { target: { value: 'kitty' } })
  expect(onChange).toHaveBeenCalledWith('kitty')
})

test('Spell check, autocorrect, autocapitalisation and autocomplete are off, so nothing marks or changes an answer', () => {
  render(<InlineAnswerInput label="Gap 1" value="" onChange={() => {}} />)
  const input = screen.getByRole('textbox', { name: 'Gap 1' })
  expect(input.getAttribute('spellcheck')).toBe('false')
  expect(input.getAttribute('autocorrect')).toBe('off')
  expect(input.getAttribute('autocapitalize')).toBe('off')
  expect(input.getAttribute('autocomplete')).toBe('off')
})

test('A disabled input stays in the page but takes no typing', () => {
  render(
    <InlineAnswerInput label="Gap 1" value="" disabled onChange={() => {}} />,
  )
  expect(
    (screen.getByRole('textbox', { name: 'Gap 1' }) as HTMLInputElement)
      .disabled,
  ).toBe(true)
})
