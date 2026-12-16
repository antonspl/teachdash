import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { InlineSelect } from './InlineSelect'

afterEach(() => {
  cleanup()
})

function renderSelect(onChange = vi.fn(), value = '') {
  render(
    <p>
      <InlineSelect
        label="Gap 1"
        value={value}
        onChange={onChange}
        options={['is', 'was', 'are']}
        placeholder="Choose"
        lang="en"
        placeholderLang="ru"
      />
    </p>,
  )
  return screen.getByRole('combobox', { name: 'Gap 1' }) as HTMLSelectElement
}

test('A native select named by its label, the empty option first and selected, the options in the given order with their index as value', () => {
  const select = renderSelect()
  expect(select.tagName).toBe('SELECT')
  const options = Array.from(select.options)
  expect(options.map((option) => option.textContent)).toEqual([
    'Choose',
    'is',
    'was',
    'are',
  ])
  expect(options.map((option) => option.value)).toEqual(['', '0', '1', '2'])
  expect(select.value).toBe('')
})

test('The empty option is selectable again after a pick, and a pick reports the index', () => {
  const onChange = vi.fn()
  const select = renderSelect(onChange, '1')
  expect(select.value).toBe('1')
  fireEvent.change(select, { target: { value: '2' } })
  expect(onChange).toHaveBeenLastCalledWith('2')
  fireEvent.change(select, { target: { value: '' } })
  expect(onChange).toHaveBeenLastCalledWith('')
})

test('The select is in the content language and the empty option in the UI language', () => {
  const select = renderSelect()
  expect(select.getAttribute('lang')).toBe('en')
  expect(select.options[0].getAttribute('lang')).toBe('ru')
  expect(select.options[1].hasAttribute('lang')).toBe(false)
})

test('The wrapper is a span, so the select stands valid inside a paragraph', () => {
  const select = renderSelect()
  expect(select.parentElement?.tagName).toBe('SPAN')
  expect(select.closest('p')).not.toBeNull()
})
