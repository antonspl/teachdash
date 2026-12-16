import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import styles from './Field.module.css'
import { TextInput } from './TextInput'

afterEach(cleanup)

const rootOf = () => screen.getByLabelText('Name').parentElement?.parentElement

test('flush adds the flush class to the root, without it the root has the field class alone', () => {
  const { rerender } = render(
    <TextInput label="Name" value="" onChange={() => {}} />,
  )
  expect(rootOf()?.className).toBe(styles.field)
  rerender(<TextInput label="Name" value="" onChange={() => {}} flush />)
  expect(rootOf()?.className).toBe(`${styles.field} ${styles.flush}`)
})
