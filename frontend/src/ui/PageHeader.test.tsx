import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { Button } from './Button'
import { PageHeader } from './PageHeader'

afterEach(cleanup)

test('[web-client/R42-S1] The header renders the h1, the count beside it and the action', () => {
  const { container } = render(
    <PageHeader
      title="Teachers"
      count="12 teachers"
      action={<Button icon="plus">Add teacher</Button>}
    />,
  )
  const headings = screen.getAllByRole('heading', { level: 1 })
  expect(headings).toHaveLength(1)
  const h1 = headings[0]
  expect(h1.getAttribute('tabindex')).toBe('-1')
  expect(h1.textContent).toBe('Teachers')
  expect(h1.textContent).not.toContain('12 teachers')

  const count = screen.getByText('12 teachers')
  expect(count).not.toBe(h1)
  expect(h1.contains(count)).toBe(false)
  expect(h1.compareDocumentPosition(count)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )

  const button = screen.getByRole('button', { name: 'Add teacher' })
  const header = container.firstElementChild!
  expect(header.lastElementChild!.contains(button)).toBe(true)
  expect(
    count.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
})
