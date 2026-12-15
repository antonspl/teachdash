import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test } from 'vitest'
import { ShortLinkList, ShortLinkStatusRow } from './ShortLinkList'

afterEach(cleanup)

test('[web-student-content/R2-S1] The link variant of a status row is one link with the name and the state word', () => {
  // given a link row and a plain row
  render(
    <MemoryRouter>
      <ShortLinkList label="Lessons">
        <ShortLinkStatusRow
          to="/lesson/1"
          linkState={{ title: 'Greetings' }}
          state="Open"
        >
          Greetings
        </ShortLinkStatusRow>
        <ShortLinkStatusRow icon="lock" muted state="Closed">
          Numbers
        </ShortLinkStatusRow>
      </ShortLinkList>
    </MemoryRouter>,
  )

  // then the link's name holds both words, the plain row has no link
  const link = screen.getByRole('link', { name: 'Greetings Open' })
  expect(link.getAttribute('href')).toBe('/lesson/1')
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(
    screen.getByText('Numbers').closest('li')!.querySelector('a'),
  ).toBeNull()
})
