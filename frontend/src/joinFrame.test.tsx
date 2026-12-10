import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import './i18n'
import { App } from './App'
import { setUiLanguage } from './i18n'
import en from './i18n/en.json'
import { setWide } from './test-viewport'

const fetchMock = vi.fn()
const selectName = /^(Language|Язык)$/

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
  await setUiLanguage('en')
})

function json(body: unknown, status = 200, type = 'application/json') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': type },
  })
}

// Answers /api/me with the role's user, or as anonymous when `role` is undefined.
function backend(role?: string) {
  fetchMock.mockImplementation((url: string) => {
    const path = String(url).replace('/api/', '').split('?')[0]
    if (path === 'me') {
      return Promise.resolve(
        role
          ? json({
              id: '1',
              name: 'Anna Smith',
              email: 'a@example.com',
              role,
              timeZone: 'UTC',
              nativeLanguage: role === 'ADMIN' ? undefined : 'en',
            })
          : json(
              { status: 401, code: 'UNAUTHENTICATED' },
              401,
              'application/problem+json',
            ),
      )
    }
    if (path === 'join-links/preview') {
      return Promise.resolve(json({ teacherName: 'Мария' }))
    }
    if (path === 'languages') {
      return Promise.resolve(json([{ code: 'en', content: false }]))
    }
    return Promise.resolve(
      json({ status: 404, code: 'NOT_FOUND' }, 404, 'application/problem+json'),
    )
  })
}

function openJoin(wide: boolean) {
  setWide(wide)
  window.history.replaceState(null, '', '/join#token=abc')
  return render(
    <MemoryRouter initialEntries={['/join']}>
      <App />
    </MemoryRouter>,
  )
}

const roles = [undefined, 'STUDENT', 'TEACHER', 'ADMIN']

test('[web-client/R20-S1] The join page shows the language select at every width, also to a signed-in person', async () => {
  for (const wide of [false, true]) {
    for (const role of roles) {
      // given
      backend(role)
      const view = openJoin(wide)

      // when
      const select = await screen.findByRole('combobox', { name: selectName })

      // then the select is in the band, and the Profile menu does not exist here
      expect(select.closest('header'), `${role} ${wide}`).toBe(
        screen.getByRole('banner'),
      )
      expect(
        screen.queryByRole('button', { name: en.header.profile }),
      ).toBeNull()
      view.unmount()
    }
  }
})

test('[web-client/R20-S3] The join page has the select in the band as its first tab stop', async () => {
  for (const role of [undefined, 'STUDENT']) {
    // given
    backend(role)
    const view = openJoin(false)

    // when
    const heading = await screen.findByRole('heading', { name: en.join.title })
    const select = screen.getByRole('combobox', { name: selectName })

    // then
    const band = screen.getByRole('banner')
    const main = screen.getByRole('main')
    expect(band.contains(select), `${role}`).toBe(true)
    expect(main.contains(select), `${role}`).toBe(false)
    expect(select.closest('form'), `${role}`).toBeNull()
    expect(
      band.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      select.compareDocumentPosition(heading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const stops = Array.from(
      document.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea',
      ),
    ).filter((element) => !element.hasAttribute('disabled'))
    expect(stops[0], `${role}`).toBe(select)
    view.unmount()
  }
})
