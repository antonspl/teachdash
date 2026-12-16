import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { Button } from './Button'
import { ButtonLink } from './ButtonLink'

afterEach(cleanup)

function renderLink(props: Partial<Parameters<typeof ButtonLink>[0]> = {}) {
  return render(
    <MemoryRouter>
      <ButtonLink
        to="/teacher/courses/c1/lessons/l1/preview"
        icon="eye"
        ariaLabel="Preview: Greetings"
        {...props}
      >
        Preview
      </ButtonLink>
    </MemoryRouter>,
  )
}

test('[web-content-items/R21-S1] the link is one real a with the address and no button stands in for it', () => {
  renderLink()
  const link = screen.getByRole('link', { name: 'Preview: Greetings' })
  expect(link.tagName).toBe('A')
  expect(link.getAttribute('href')).toBe(
    '/teacher/courses/c1/lessons/l1/preview',
  )
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.getAllByRole('link')).toHaveLength(1)
})

test('[web-content-items/R21-S1] the link carries the quiet Button classes and a hidden eye icon before the word', () => {
  renderLink()
  const quiet = render(
    <Button variant="quiet" icon="eye">
      x
    </Button>,
  )
  const buttonClasses = quiet.container.querySelector('button')!.className
  const link = screen.getByRole('link')
  for (const name of buttonClasses.split(' ')) {
    expect(link.classList.contains(name), name).toBe(true)
  }
  expect(link.className).toContain('quiet')
  expect(link.className).toContain('withIcon')
  const svg = link.querySelector('svg')
  expect(svg?.getAttribute('aria-hidden')).toBe('true')
  expect(link.firstElementChild).toBe(svg)
  expect(link.textContent).toBe('Preview')
})

test('[web-course-students/R5-S1] the muted link carries the muted Button classes and not the quiet ones', () => {
  renderLink({ muted: true, icon: undefined })
  const muted = render(<Button variant="muted">x</Button>)
  const buttonClasses = muted.container.querySelector('button')!.className
  const link = screen.getByRole('link')
  for (const name of buttonClasses.split(' ')) {
    expect(link.classList.contains(name), name).toBe(true)
  }
  expect(link.className).toContain('muted')
  expect(link.className).not.toContain('quiet')
  expect(link.querySelector('svg')).toBeNull()
})

test('[web-content-items/R21-S1] the link takes its focus ring from the global rule: no class of its own removes it', () => {
  renderLink()
  const link = screen.getByRole('link')
  link.focus()
  expect(document.activeElement).toBe(link)
  expect(link.getAttribute('style')).toBeNull()
  expect(link.getAttribute('tabindex')).toBeNull()
})

test('[web-content-items/R21-S1] a modified click is not prevented by the link, a plain one is routed', () => {
  const onClick = vi.fn()
  renderLink({ onClick })
  const link = screen.getByRole('link')
  // Read the verdict once the click has bubbled to the document, then stop jsdom from navigating.
  const prevented: boolean[] = []
  const record = (event: Event) => {
    prevented.push(event.defaultPrevented)
    event.preventDefault()
  }
  document.addEventListener('click', record)
  try {
    fireEvent.click(link)
    expect(onClick).toHaveBeenCalledTimes(1)
    // The router handles a plain click itself (prevented); a modified one is left to the browser.
    expect(prevented).toEqual([true])
    prevented.length = 0
    for (const modifier of [
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { button: 1 },
    ]) {
      fireEvent.click(link, modifier)
    }
    expect(prevented).toEqual([false, false, false, false])
  } finally {
    document.removeEventListener('click', record)
  }
})
