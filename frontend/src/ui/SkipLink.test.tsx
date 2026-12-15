import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import '../i18n'
import { SkipLink } from './SkipLink'

afterEach(cleanup)

test('[web-content-items/R14-S2] A click on the link focuses its target and leaves the address alone', () => {
  // given a link to a heading that can take focus, and the address before the click
  render(
    <>
      <SkipLink targetId="target" />
      <h2 id="target" tabIndex={-1}>
        Target
      </h2>
    </>,
  )
  const link = screen.getByRole('link', { name: 'Go to the item editor' })
  const before = window.location.href
  const length = window.history.length
  link.focus()

  // when the link is activated
  const notPrevented = fireEvent.click(link)

  // then the default navigation is prevented, focus is on the heading and nothing changed
  expect(notPrevented).toBe(false)
  expect(document.activeElement).toBe(screen.getByRole('heading'))
  expect(window.location.href).toBe(before)
  expect(window.history.length).toBe(length)
})
