import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { TextInput } from './TextInput'

afterEach(cleanup)

// The `inputMode` member `'numeric'` (web-item-free-text R1-S2): the digit keypad of a phone.
test('[web-item-free-text/R1-S2] TextInput passes inputMode "numeric" to the input and the other members still reach it', () => {
  const { rerender } = render(
    <TextInput
      label="Limit"
      value=""
      inputMode="numeric"
      onChange={() => {}}
    />,
  )
  expect(
    screen.getByRole('textbox', { name: 'Limit' }).getAttribute('inputmode'),
  ).toBe('numeric')
  rerender(
    <TextInput
      label="Limit"
      value=""
      inputMode="decimal"
      onChange={() => {}}
    />,
  )
  expect(
    screen.getByRole('textbox', { name: 'Limit' }).getAttribute('inputmode'),
  ).toBe('decimal')
  rerender(<TextInput label="Limit" value="" onChange={() => {}} />)
  expect(
    screen.getByRole('textbox', { name: 'Limit' }).hasAttribute('inputmode'),
  ).toBe(false)
})
