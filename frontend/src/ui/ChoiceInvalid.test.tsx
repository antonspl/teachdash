import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { Choice, ChoiceInput } from './Choice'

afterEach(() => {
  cleanup()
})

test('[web-item-true-false/R3-S17] a radio with `invalid` true has aria-invalid, and with false or absent no attribute at all', () => {
  render(
    <>
      <Choice type="radio" name="g" checked={false} onChange={() => {}} invalid>
        Marked
      </Choice>
      <Choice
        type="radio"
        name="g"
        checked={false}
        onChange={() => {}}
        invalid={false}
      >
        Off
      </Choice>
      <Choice type="radio" name="g" checked={false} onChange={() => {}}>
        Absent
      </Choice>
    </>,
  )
  expect(
    screen.getByRole('radio', { name: 'Marked' }).getAttribute('aria-invalid'),
  ).toBe('true')
  expect(
    screen.getByRole('radio', { name: 'Off' }).hasAttribute('aria-invalid'),
  ).toBe(false)
  expect(
    screen.getByRole('radio', { name: 'Absent' }).hasAttribute('aria-invalid'),
  ).toBe(false)
})

test('[web-item-true-false/R3-S17] the bare ChoiceInput and a checkbox take `invalid` the same way, with describedBy kept', () => {
  render(
    <>
      <p id="why">Choose an answer.</p>
      <ChoiceInput
        type="radio"
        name="b"
        checked={false}
        onChange={() => {}}
        ariaLabel="Bare"
        describedBy="why"
        invalid
      />
      <ChoiceInput
        type="radio"
        name="b"
        checked={false}
        onChange={() => {}}
        ariaLabel="Plain"
        describedBy="why"
      />
      <Choice type="checkbox" checked={false} onChange={() => {}} invalid>
        Box
      </Choice>
    </>,
  )
  const bare = screen.getByRole('radio', { name: 'Bare' })
  expect(bare.getAttribute('aria-invalid')).toBe('true')
  expect(bare.getAttribute('aria-describedby')).toBe('why')
  const plain = screen.getByRole('radio', { name: 'Plain' })
  expect(plain.hasAttribute('aria-invalid')).toBe(false)
  expect(plain.getAttribute('aria-describedby')).toBe('why')
  expect(
    screen.getByRole('checkbox', { name: 'Box' }).getAttribute('aria-invalid'),
  ).toBe('true')
})

test('[web-item-true-false/R3-S17] `invalid` adds no class and no style: the markup differs from the unmarked one by the attribute only', () => {
  const render1 = (invalid?: boolean) => {
    const { container, unmount } = render(
      <Choice
        type="radio"
        name="s"
        checked={false}
        onChange={() => {}}
        invalid={invalid}
      >
        Same
      </Choice>,
    )
    const html = container.innerHTML
    unmount()
    return html
  }
  const unmarked = render1()
  expect(render1(false)).toBe(unmarked)
  expect(render1(true).replace(' aria-invalid="true"', '')).toBe(unmarked)
  expect(render1(true)).toContain('aria-invalid="true"')
})
