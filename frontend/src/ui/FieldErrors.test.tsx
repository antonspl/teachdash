import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import styles from './Field.module.css'
import { FieldErrors } from './FieldErrors'

afterEach(() => {
  cleanup()
})

test('One row per message in the look of a field error, each with the alert icon, in a list with no role of its own', () => {
  render(
    <FieldErrors id="list" messages={['First message', 'Second message']} />,
  )
  const list = screen.getByRole('list')
  expect(list.id).toBe('list')
  expect(list.className).toContain(styles.errorList)
  expect(list.hasAttribute('role')).toBe(false)
  expect(screen.queryByRole('alert')).toBeNull()
  const rows = within(list).getAllByRole('listitem')
  expect(rows.map((row) => row.textContent)).toEqual([
    'First message',
    'Second message',
  ])
  for (const row of rows) {
    expect(row.className).toContain(styles.error)
    expect(row.querySelector('svg')).not.toBeNull()
  }
})

test('No message renders nothing', () => {
  const { container } = render(<FieldErrors id="list" messages={[]} />)
  expect(container.innerHTML).toBe('')
})

test('Two equal messages are both listed', () => {
  render(<FieldErrors id="list" messages={['Same', 'Same']} />)
  expect(screen.getAllByText('Same')).toHaveLength(2)
})
