import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { StrictMode, useEffect } from 'react'
import { useNavigate, MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App'
import { setUiLanguage } from './i18n'
import en from './i18n/en.json'
import ru from './i18n/ru.json'
import { setWide } from './test-viewport'

// jsdom has no layout: the menu's placement would find its opener off screen and close
// it at once. Placement is checked in the browser (e2e/rail.spec.ts).
vi.mock('./ui/overlayPosition', async (importActual) => ({
  ...(await importActual<typeof import('./ui/overlayPosition')>()),
  watchOverlayPosition: () => () => {},
}))

const fetchMock = vi.fn()
const router: { navigate?: (to: string | number) => void } = {}
const navigateTo = (to: string | number) => router.navigate!(to)

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  await setUiLanguage('en')
})

type Handler = () => Promise<Response> | Response

function userResponse(role: string, name = 'Anna Smith') {
  return Response.json({
    id: '1',
    name,
    email: 'a@example.com',
    role,
    timeZone: 'UTC',
    nativeLanguage: role === 'ADMIN' ? undefined : 'en',
  })
}

function problem(status: number, code: string) {
  return new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

// Answers each API path with its handler; anything else is a 401 problem.
function backend(
  role: string,
  routes: Record<string, Handler> = {},
  name?: string,
) {
  const all: Record<string, Handler> = {
    me: () => userResponse(role, name),
    languages: () => Response.json([{ code: 'en', content: false }]),
    'admin/teachers': () => Response.json([]),
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[url.replace('/api/', '')]
    return Promise.resolve(
      handler ? handler() : problem(401, 'UNAUTHENTICATED'),
    )
  })
}

function calls(path: string) {
  return fetchMock.mock.calls.filter(
    (call) => String(call[0]) === `/api/${path}`,
  )
}

// Test-only controls to move through the history like the browser's buttons.
function Probe() {
  const navigate = useNavigate()
  useEffect(() => {
    router.navigate = navigate as (to: string | number) => void
  }, [navigate])
  return (
    <>
      <button onClick={() => void navigateTo(-1)}>test-back</button>
      <button onClick={() => void navigateTo(1)}>test-forward</button>
    </>
  )
}

function open(path: string, wide = false) {
  setWide(wide)
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Probe />
      <App />
    </MemoryRouter>,
  )
}

const profileButton = () =>
  screen.findByRole('button', { name: en.header.profile })

async function openMenu() {
  fireEvent.click(await profileButton())
  return screen.getByRole('menu')
}

function pending() {
  let finish!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    finish = resolve
  })
  return { promise, finish }
}

function heading(name: string) {
  return screen.findByRole('heading', { name })
}

// Records whether a click was left to the browser, and stops jsdom from navigating.
function watchClicks() {
  const defaultPrevented: boolean[] = []
  const listener = (event: Event) => {
    if ((event.target as Element).closest('a')) {
      defaultPrevented.push(event.defaultPrevented)
    }
    event.preventDefault()
  }
  document.addEventListener('click', listener)
  return {
    defaultPrevented,
    stop: () => document.removeEventListener('click', listener),
  }
}

const cabinets = [
  ['ADMIN', '/admin', en.rail.teachers, ru.rail.teachers],
  ['TEACHER', '/teacher', en.cabinet.teacher, ru.cabinet.teacher],
  ['STUDENT', '/student', en.cabinet.student, ru.cabinet.student],
] as const

test('[web-client/R36-S1] The rail shows the wordmark, the role item and the Profile button', async () => {
  for (const language of ['en', 'ru'] as const) {
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    for (const [role, path, item] of cabinets) {
      // given
      backend(role)

      // when
      const view = open(path, true)
      const nav = await screen.findByRole('navigation', {
        name: copy.rail.label,
      })

      // then
      expect(screen.queryByRole('banner')).toBeNull()
      expect(
        screen.queryByRole('button', { name: copy.header.backToCabinet }),
      ).toBeNull()
      const wordmark = screen.getByText('teachdash')
      expect(wordmark.getAttribute('translate')).toBe('no')
      expect(wordmark.closest('a')).toBeNull()
      const links = within(nav).getAllByRole('link')
      expect(links.map((link) => link.textContent)).toEqual([
        language === 'en' ? item : cabinets.find((c) => c[0] === role)![3],
      ])
      expect(links[0].getAttribute('href')).toBe(path)
      expect(links[0].querySelector('svg')).toBeTruthy()
      const rail = nav.parentElement!
      const buttons = within(rail).getAllByRole('button')
      expect(buttons.map((button) => button.textContent)).toEqual([
        copy.header.profile,
      ])
      expect(screen.getAllByRole('main')).toHaveLength(1)
      view.unmount()
    }
  }
})

test('[web-client/R36-S2] Below 64rem the header stays; widening swaps it for the rail', async () => {
  // given
  backend('TEACHER')
  const view = open('/teacher')

  // then: the header, no rail
  const title = await heading(en.cabinet.teacher)
  expect(screen.getByRole('banner').textContent).toContain(
    'Anna Smith (Teacher)',
  )
  expect(screen.getByRole('button', { name: en.header.profile })).toBeTruthy()
  expect(screen.getByRole('button', { name: en.header.logout })).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'Language' })).toBeTruthy()
  expect(screen.queryByRole('navigation', { name: en.rail.label })).toBeNull()
  expect(document.querySelector('[aria-haspopup="menu"]')).toBeNull()

  // when the viewport widens
  act(() => setWide(true))

  // then: the rail replaces the header, no control twice, the page was not remounted
  expect(screen.getByRole('navigation', { name: en.rail.label })).toBeTruthy()
  expect(screen.queryByRole('banner')).toBeNull()
  expect(screen.queryByRole('button', { name: en.header.logout })).toBeNull()
  expect(screen.queryByRole('combobox', { name: 'Language' })).toBeNull()
  expect(
    screen.getAllByRole('button', { name: en.header.profile }),
  ).toHaveLength(1)
  expect(screen.getByRole('heading', { name: en.cabinet.teacher })).toBe(title)

  // when it narrows again
  act(() => setWide(false))

  // then
  expect(screen.getAllByRole('banner')).toHaveLength(1)
  expect(screen.queryByRole('navigation', { name: en.rail.label })).toBeNull()
  view.unmount()

  // and /profile has its own header button
  backend('TEACHER')
  open('/profile')
  expect(
    await screen.findByRole('button', { name: en.header.backToCabinet }),
  ).toBeTruthy()
  expect(screen.queryByRole('navigation', { name: en.rail.label })).toBeNull()
})

test('[web-client/R36-S3] The current item is marked, also Profile on its own page', async () => {
  // given
  backend('TEACHER')
  const view = open('/teacher', true)

  // then: on /teacher
  const nav = await screen.findByRole('navigation', { name: en.rail.label })
  expect(within(nav).getByRole('link').getAttribute('aria-current')).toBe(
    'page',
  )
  expect((await profileButton()).hasAttribute('aria-current')).toBe(false)
  view.unmount()

  // then: on /profile, also with the menu open
  backend('TEACHER')
  open('/profile', true)
  const profile = await profileButton()
  const link = within(
    screen.getByRole('navigation', { name: en.rail.label }),
  ).getByRole('link')
  expect(profile.getAttribute('aria-current')).toBe('page')
  expect(link.hasAttribute('aria-current')).toBe(false)
  fireEvent.click(profile)
  expect(profile.getAttribute('aria-expanded')).toBe('true')
  expect(profile.getAttribute('aria-current')).toBe('page')
})

test('[web-client/R36-S4] The open menu has its head, items and a labelled language group', async () => {
  for (const language of ['en', 'ru'] as const) {
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    // given
    backend('TEACHER')
    const view = open('/teacher', true)

    // when
    const trigger = await screen.findByRole('button', {
      name: copy.header.profile,
    })
    fireEvent.click(trigger)

    // then
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const menu = screen.getByRole('menu')
    expect(trigger.getAttribute('aria-controls')).toBe(menu.id)
    const head = document.getElementById(menu.getAttribute('aria-labelledby')!)!
    expect(Array.from(head.children).map((part) => part.textContent)).toEqual([
      'Anna Smith',
      copy.roles.TEACHER,
    ])
    expect(head.getAttribute('role')).toBeNull()
    expect(
      Array.from(menu.children).map(
        (child) => child.getAttribute('role') ?? 'head',
      ),
    ).toEqual([
      'head',
      'separator',
      'menuitem',
      'separator',
      'group',
      'separator',
      'menuitem',
    ])
    const [, , profile, , group, , logout] = Array.from(menu.children)
    expect(profile.textContent).toBe(copy.header.profile)
    expect(profile.getAttribute('href')).toBe('/profile')
    expect(logout.textContent).toBe(copy.header.logout)
    const label = document.getElementById(
      group.getAttribute('aria-labelledby')!,
    )!
    expect(label.textContent).toBe(copy.uiLanguage.menuLabel)
    const radios = within(group as HTMLElement).getAllByRole('menuitemradio')
    expect(
      radios.map((radio) => [radio.textContent, radio.getAttribute('lang')]),
    ).toEqual([
      ['English', 'en'],
      ['Русский', 'ru'],
    ])
    expect(document.activeElement).toBe(profile)
    view.unmount()
  }
  expect(ru.roles.TEACHER).toBe(ru.roles.TEACHER.toLowerCase())
})

test('[web-client/R36-S5] Arrow keys visit the radios and Escape returns to the Profile button', async () => {
  // given
  backend('TEACHER')
  open('/teacher', true)
  const trigger = await profileButton()
  const menu = await openMenu()
  const names = () => (document.activeElement as HTMLElement).textContent
  const press = (key: string) =>
    fireEvent.keyDown(document.activeElement!, { key })

  // when / then
  expect(names()).toBe(en.header.profile)
  const order = [] as (string | null)[]
  for (let i = 0; i < 5; i++) {
    press('ArrowDown')
    order.push(names())
  }
  expect(order).toEqual([
    'English',
    'Русский',
    en.header.logout,
    en.header.profile,
    'English',
  ])
  press('Home')
  expect(names()).toBe(en.header.profile)
  press('End')
  expect(names()).toBe(en.header.logout)
  press('ArrowUp')
  expect(names()).toBe('Русский')
  press('Escape')
  expect(menu.hidden).toBe(true)
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger)
})

test('[web-client/R36-S6] Choosing a language closes the menu and keeps the person on the page', async () => {
  // given
  backend('TEACHER')
  open('/teacher', true)
  const menu = await openMenu()

  // when
  fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Русский' }))

  // then
  expect(menu.hidden).toBe(true)
  expect(
    await screen.findByRole('heading', { name: ru.cabinet.teacher }),
  ).toBeTruthy()
  const trigger = screen.getByRole('button', { name: ru.header.profile })
  expect(document.activeElement).toBe(trigger)
  expect(localStorage.getItem('teachdash.lang')).toBe('ru')
  expect(document.documentElement.lang).toBe('ru')

  // and the reopened menu marks only the chosen radio
  fireEvent.click(trigger)
  const english = within(menu).getByRole('menuitemradio', { name: 'English' })
  const russian = within(menu).getByRole('menuitemradio', { name: 'Русский' })
  expect(russian.getAttribute('aria-checked')).toBe('true')
  expect(english.getAttribute('aria-checked')).toBe('false')
  expect(russian.querySelector('svg')).toBeTruthy()
  expect(english.querySelector('svg')).toBeNull()

  // and the reverse
  fireEvent.click(english)
  expect(
    await screen.findByRole('heading', { name: en.cabinet.teacher }),
  ).toBeTruthy()
  expect(localStorage.getItem('teachdash.lang')).toBe('en')
  expect(document.documentElement.lang).toBe('en')
})

test('[web-client/R36-S7] The interface language cannot be mistaken for the native language', async () => {
  // given
  backend('TEACHER')
  open('/profile', true)

  // when
  await heading(en.profile.title)
  const menu = await openMenu()

  // then
  expect(screen.queryByRole('combobox', { name: 'Language' })).toBeNull()
  expect(
    screen.getAllByRole('combobox', { name: en.profile.nativeLanguage }),
  ).toHaveLength(1)
  expect(within(menu).getByText(en.uiLanguage.menuLabel)).toBeTruthy()
  expect(within(menu).getAllByRole('menuitemradio')).toHaveLength(2)
})

test('[web-client/R36-S8] The Profile item is a link that keeps the app running', async () => {
  // given
  backend('TEACHER')
  open('/teacher', true)
  await heading(en.cabinet.teacher)
  const menu = await openMenu()
  const link = within(menu).getByRole('menuitem', { name: en.header.profile })
  const clicks = watchClicks()

  // when: modifier clicks and the middle button are left to the browser
  for (const init of [
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { button: 1 },
  ]) {
    fireEvent.click(await openMenuLink(), init)
  }

  // then
  expect(clicks.defaultPrevented).toEqual([false, false, false, false])
  expect(screen.getByRole('heading', { name: en.cabinet.teacher })).toBeTruthy()

  // when: a plain click
  fireEvent.click(await openMenuLink())

  // then
  expect(link.getAttribute('href')).toBe('/profile')
  expect(await heading(en.profile.title)).toBe(document.activeElement)
  expect(menu.hidden).toBe(true)
  expect(calls('me')).toHaveLength(1)
  clicks.stop()
})

async function openMenuLink() {
  const menu = screen.getByRole('menu', { hidden: true })
  if (menu.hidden) fireEvent.click(await profileButton())
  return within(menu).getByRole('menuitem', { name: en.header.profile })
}

test('[web-client/R36-S9] A view change moves focus to the new page h1', async () => {
  // given
  backend('STUDENT')
  open('/profile', true)
  const profileTitle = await heading(en.profile.title)

  // then: a first load does not focus the h1, which is not a tab stop
  expect(document.activeElement).not.toBe(profileTitle)
  expect(profileTitle.getAttribute('tabindex')).toBe('-1')

  // when
  fireEvent.click(
    within(screen.getByRole('navigation', { name: en.rail.label })).getByRole(
      'link',
    ),
  )

  // then
  const student = await heading(en.cabinet.student)
  expect(document.activeElement).toBe(student)

  // when Back, then Forward
  fireEvent.click(screen.getByRole('button', { name: 'test-back' }))
  expect(document.activeElement).toBe(await heading(en.profile.title))
  fireEvent.click(screen.getByRole('button', { name: 'test-forward' }))
  expect(document.activeElement).toBe(await heading(en.cabinet.student))
})

test('[web-client/R36-S9] Below 64rem the header buttons also focus the new page h1', async () => {
  // given
  backend('STUDENT')
  open('/student')
  await heading(en.cabinet.student)
  expect(document.activeElement).toBe(document.body)

  // when
  fireEvent.click(await profileButton())

  // then
  expect(document.activeElement).toBe(await heading(en.profile.title))

  // when
  fireEvent.click(screen.getByRole('button', { name: en.header.backToCabinet }))

  // then
  expect(document.activeElement).toBe(await heading(en.cabinet.student))
})

test('[web-client/R36-S10] Log out from the menu ends the session and focuses the login h1', async () => {
  for (const [name, answer] of [
    ['success', () => new Response(null, { status: 200 })],
    ['401', () => problem(401, 'UNAUTHENTICATED')],
  ] as const) {
    // given
    const held = pending()
    backend('STUDENT', { 'auth/logout': () => held.promise })
    const view = open('/student', true)
    const trigger = await profileButton()
    const menu = await openMenu()

    // when
    fireEvent.click(
      within(menu).getByRole('menuitem', { name: en.header.logout }),
    )

    // then: while the request runs focus is on the Profile button
    expect(menu.hidden, name).toBe(true)
    expect(document.activeElement, name).toBe(trigger)

    // when the request ends
    held.finish(answer())

    // then
    const title = await heading(en.login.title)
    await waitFor(() => expect(document.activeElement).toBe(title))
    expect(title.getAttribute('tabindex')).toBe('-1')
    expect(screen.queryByRole('navigation', { name: en.rail.label })).toBeNull()
    expect(screen.queryByRole('menu', { hidden: true })).toBeNull()

    // and returning to /login later does not focus it again
    ;(document.activeElement as HTMLElement).blur()
    act(() => void navigateTo('/set-password'))
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: en.login.title }),
      ).toBeNull(),
    )
    act(() => void navigateTo('/login'))
    expect(await heading(en.login.title)).not.toBe(document.activeElement)
    view.unmount()
  }
})

test('[web-client/R36-S10] A session that ended elsewhere does not focus the login h1, and the header Log out does', async () => {
  // given: an admin whose teacher list answers 401
  backend('ADMIN', { 'admin/teachers': () => problem(401, 'UNAUTHENTICATED') })
  const first = open('/admin', true)

  // then
  const title = await heading(en.login.title)
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
  expect(document.activeElement).not.toBe(title)
  first.unmount()

  // given: below 64rem the header's Log out, after success and after 401
  for (const answer of [
    () => new Response(null, { status: 200 }),
    () => problem(401, 'UNAUTHENTICATED'),
  ]) {
    backend('STUDENT', { 'auth/logout': answer })
    const view = open('/student')
    fireEvent.click(
      await screen.findByRole('button', { name: en.header.logout }),
    )
    const login = await heading(en.login.title)
    await waitFor(() => expect(document.activeElement).toBe(login))
    view.unmount()
  }
})

test('[web-client/R36-S11] A failed Log out shows an error and keeps the person in place', async () => {
  const failures: Array<[string, Handler]> = [
    ['network error', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['500', () => problem(500, 'INTERNAL_ERROR')],
  ]
  for (const [path, title] of [
    ['/teacher', en.cabinet.teacher],
    ['/profile', en.profile.title],
    ['/admin', en.cabinet.admin],
  ]) {
    for (const [name, fail] of failures) {
      // given
      const role = path === '/admin' ? 'ADMIN' : 'TEACHER'
      backend(role, { 'auth/logout': fail })
      const view = open(path, true)
      const trigger = await profileButton()
      const menu = await openMenu()

      // when
      fireEvent.click(
        within(menu).getByRole('menuitem', { name: en.header.logout }),
      )

      // then
      const main = screen.getByRole('main')
      const alert = await within(main).findByRole('alert')
      expect(alert.textContent, name).toBe(en.header.logoutError)
      const h1 = within(main).getByRole('heading', { name: title })
      expect(
        h1.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(menu.hidden).toBe(true)
      expect(document.activeElement).toBe(trigger)

      // when a second attempt starts, the banner is hidden first and success shows login
      const held = pending()
      backend(role, { 'auth/logout': () => held.promise })
      fireEvent.click(await openMenuItem(en.header.logout))
      expect(within(main).queryByRole('alert')).toBeNull()
      held.finish(new Response(null, { status: 200 }))
      expect(await heading(en.login.title)).toBeTruthy()
      view.unmount()
    }
  }
})

async function openMenuItem(name: string) {
  fireEvent.click(await profileButton())
  return within(screen.getByRole('menu')).getByRole('menuitem', { name })
}

test('[web-client/R36-S15] Space opens the Profile link', async () => {
  // given
  backend('TEACHER')
  open('/teacher', true)
  await heading(en.cabinet.teacher)
  const menu = await openMenu()
  const link = within(menu).getByRole('menuitem', { name: en.header.profile })
  expect(document.activeElement).toBe(link)
  const clicks = watchClicks()

  // when
  fireEvent.keyDown(link, { key: ' ' })

  // then
  expect(await heading(en.profile.title)).toBe(document.activeElement)
  expect(menu.hidden).toBe(true)
  expect(calls('me')).toHaveLength(1)
  expect(clicks.defaultPrevented).toEqual([true])
  clicks.stop()
})

test('[web-client/R36-S16] A failed Log out banner does not outlive its view', async () => {
  // given: the banner on /teacher
  backend('TEACHER', { 'auth/logout': () => problem(500, 'INTERNAL_ERROR') })
  const view = open('/teacher', true)
  fireEvent.click(await openMenuItem(en.header.logout))
  expect(await screen.findByRole('alert')).toBeTruthy()

  // when Profile is chosen from the menu
  fireEvent.click(await openMenuItem(en.header.profile))

  // then
  await heading(en.profile.title)
  expect(screen.queryByRole('alert')).toBeNull()
  view.unmount()

  // given: the banner again
  backend('TEACHER', { 'auth/logout': () => problem(500, 'INTERNAL_ERROR') })
  open('/teacher', true)
  fireEvent.click(await openMenuItem(en.header.logout))
  expect(await screen.findByRole('alert')).toBeTruthy()

  // when the viewport crosses 64rem
  act(() => setWide(false))

  // then
  expect(screen.queryByRole('alert')).toBeNull()
  act(() => setWide(true))
  expect(screen.queryByRole('alert')).toBeNull()
})

test('[web-client/R36-S17] Redirects and first load do not move focus, and the page mounts once', async () => {
  for (const path of ['/admin', '/teacher', '/student', '/profile']) {
    // given
    backend('STUDENT')
    fetchMock.mockClear()
    const view = open(path, true)

    // then
    await screen.findByRole('navigation', { name: en.rail.label })
    const title = await screen.findByRole('heading', {
      name: path === '/profile' ? en.profile.title : en.cabinet.student,
    })
    expect(document.activeElement, path).toBe(document.body)
    expect(document.activeElement).not.toBe(title)
    expect(calls('me'), path).toHaveLength(1)
    view.unmount()
  }
})

test('[web-client/R36-S17] A page sends each request once although the rail appears after the startup check', async () => {
  // given
  backend('ADMIN')

  // when
  open('/admin', true)
  await screen.findByRole('navigation', { name: en.rail.label })
  await screen.findByRole('button', { name: en.adminTeachers.add })

  // then
  expect(calls('me')).toHaveLength(1)
  expect(calls('admin/teachers')).toHaveLength(1)
})

test('[web-client/R36-S17] StrictMode does not move focus on first load, and Log out still focuses the login h1', async () => {
  // given
  backend('STUDENT')
  setWide(true)
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/profile']}>
        <App />
      </MemoryRouter>
    </StrictMode>,
  )

  // then: first load
  const title = await heading(en.profile.title)
  expect(document.activeElement).toBe(document.body)

  // when
  fireEvent.click(await openMenuItem(en.header.logout))

  // then
  const login = await heading(en.login.title)
  await waitFor(() => expect(document.activeElement).toBe(login))
  expect(title.isConnected).toBe(false)
})

test('[web-client/R36-S18] Resizing across 64rem closes an open menu and keeps focus on Profile', async () => {
  // given: the menu is open at 64rem and wider
  backend('TEACHER')
  open('/teacher', true)
  await openMenu()

  // when
  act(() => setWide(false))

  // then
  const header = await screen.findByRole('banner')
  expect(screen.queryByRole('menu', { hidden: true })).toBeNull()
  expect(document.activeElement).toBe(
    within(header).getByRole('button', { name: en.header.profile }),
  )

  // when it widens again, with focus on the header's Profile button
  act(() => setWide(true))

  // then
  expect(document.activeElement).toBe(
    within(
      screen.getByRole('navigation', { name: en.rail.label }).parentElement!,
    ).getByRole('button', { name: en.header.profile }),
  )
  expect(screen.getByRole('menu', { hidden: true }).hidden).toBe(true)
})

const railProfile = () =>
  within(
    screen.getByRole('navigation', { name: en.rail.label }).parentElement!,
  ).getByRole('button', { name: en.header.profile })

test('[web-client/R36-S18] Focus on another frame control moves to the Profile button of the new layout', async () => {
  // narrow to wide: the header's Log out, language select and Back to cabinet
  for (const [path, title, control] of [
    [
      '/teacher',
      en.cabinet.teacher,
      () => screen.getByRole('button', { name: en.header.logout }),
    ],
    [
      '/teacher',
      en.cabinet.teacher,
      () => screen.getByRole('combobox', { name: 'Language' }),
    ],
    [
      '/profile',
      en.profile.title,
      () => screen.getByRole('button', { name: en.header.backToCabinet }),
    ],
  ] as const) {
    // given
    backend('TEACHER')
    const view = open(path)
    await heading(title)
    control().focus()
    expect(document.activeElement).toBe(control())

    // when
    act(() => setWide(true))

    // then
    expect(document.activeElement).toBe(railProfile())
    act(() => setWide(false))
    view.unmount()
  }

  // wide to narrow: the rail item link, with the menu closed
  for (const [path, title, label] of [
    ['/teacher', en.cabinet.teacher, en.header.profile],
    ['/profile', en.profile.title, en.header.backToCabinet],
  ] as const) {
    // given
    backend('TEACHER')
    const view = open(path, true)
    await heading(title)
    const link = screen.getByRole('link', { name: en.cabinet.teacher })
    link.focus()
    expect(document.activeElement).toBe(link)

    // when
    act(() => setWide(false))

    // then
    expect(document.activeElement).toBe(
      within(await screen.findByRole('banner')).getByRole('button', {
        name: label,
      }),
    )
    view.unmount()
  }

  // wide to narrow: the rail's Profile button without the menu
  backend('TEACHER')
  open('/teacher', true)
  await heading(en.cabinet.teacher)
  railProfile().focus()
  act(() => setWide(false))
  expect(document.activeElement).toBe(
    within(await screen.findByRole('banner')).getByRole('button', {
      name: en.header.profile,
    }),
  )
})

test('[web-client/R36-S18] Closing the Add teacher dialog after a layout switch focuses the new Add teacher button', async () => {
  for (const [from, closeDialog] of [
    [
      false,
      (dialog: HTMLElement) =>
        fireEvent.click(
          within(dialog).getByRole('button', {
            name: en.adminTeachers.create.cancel,
          }),
        ),
    ],
    [
      true,
      (dialog: HTMLElement) =>
        fireEvent(dialog, new Event('cancel', { cancelable: true })),
    ],
  ] as const) {
    // given: the dialog is open
    backend('ADMIN')
    const view = open('/admin', from)
    const opener = await screen.findByRole('button', {
      name: en.adminTeachers.add,
    })
    fireEvent.click(opener)
    const dialog = await screen.findByRole('dialog')

    // when the layout switches, and the dialog is closed
    act(() => setWide(!from))
    const added = screen.getByRole('button', {
      name: en.adminTeachers.add,
      hidden: true,
    })
    expect(added).not.toBe(opener)
    expect(opener.isConnected).toBe(false)
    closeDialog(dialog)

    // then
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: en.adminTeachers.add }),
    )
    view.unmount()
  }
})

test('[web-client/R36-S18] Focus on the Add teacher button moves to the new layout Add teacher button', async () => {
  for (const from of [false, true]) {
    // given: focus is on the Add teacher button
    backend('ADMIN')
    const view = open('/admin', from)
    const opener = await screen.findByRole('button', {
      name: en.adminTeachers.add,
    })
    opener.focus()
    expect(document.activeElement).toBe(opener)

    // when the layout switches
    act(() => setWide(!from))

    // then focus is on the new bar's button, not on <body>
    const added = screen.getByRole('button', { name: en.adminTeachers.add })
    expect(added).not.toBe(opener)
    expect(opener.isConnected).toBe(false)
    expect(document.activeElement).toBe(added)
    view.unmount()
  }
})

test('[web-client/R36-S1] The Profile button has a chevron right of its icon, hidden from assistive technology', async () => {
  // given
  backend('TEACHER')
  open('/teacher', true)

  // then: the icon row holds the profile icon, then the chevron; the word follows
  const trigger = await profileButton()
  const svgs = trigger.querySelectorAll('svg')
  expect(svgs).toHaveLength(2)
  for (const svg of svgs) expect(svg.getAttribute('aria-hidden')).toBe('true')
  const row = svgs[0].parentElement!
  expect(svgs[1].parentElement).toBe(row)
  expect(row.nextElementSibling?.textContent).toBe(en.header.profile)
  expect(trigger.textContent).toBe(en.header.profile)
  expect(screen.getByRole('button', { name: en.header.profile })).toBe(trigger)
})

test('[web-client/R20-S7] A failed Log out banner keeps its language when the language changes', async () => {
  for (const wide of [true, false]) {
    // given: the banner is on screen in English
    backend('TEACHER', { 'auth/logout': () => problem(500, 'INTERNAL_ERROR') })
    const view = open('/teacher', wide)
    if (wide) fireEvent.click(await openMenuItem(en.header.logout))
    else
      fireEvent.click(
        await screen.findByRole('button', { name: en.header.logout }),
      )
    expect((await screen.findByRole('alert')).textContent).toBe(
      en.header.logoutError,
    )

    // when the language changes
    await act(() => setUiLanguage('ru'))
    await heading(ru.cabinet.teacher)

    // then the banner is unchanged
    expect(screen.getByRole('alert').textContent).toBe(en.header.logoutError)
    view.unmount()
    await setUiLanguage('en')
  }
})

test('[web-client/R36-S19] The Create teacher action stays in the admin page', async () => {
  // given
  backend('ADMIN')
  const view = open('/admin', true)

  // then: at 64rem and wider it is inside main, above the list
  const action = await screen.findByRole('button', {
    name: en.adminTeachers.add,
  })
  const main = screen.getByRole('main')
  expect(main.contains(action)).toBe(true)
  const title = within(main).getByRole('heading')
  expect(
    action.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  view.unmount()

  // then: below 64rem it sits between the header and main, as before
  backend('ADMIN')
  open('/admin')
  const narrowAction = await screen.findByRole('button', {
    name: en.adminTeachers.add,
  })
  expect(screen.getByRole('main').contains(narrowAction)).toBe(false)
  expect(
    screen.getByRole('banner').compareDocumentPosition(narrowAction) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
})

test('[web-client/R36-S20] Signing in does not move focus to the cabinet h1', async () => {
  for (const wide of [true, false]) {
    // given
    let signedIn = false
    backend('TEACHER', {
      me: () =>
        signedIn ? userResponse('TEACHER') : problem(401, 'UNAUTHENTICATED'),
      'auth/login': () => {
        signedIn = true
        return userResponse('TEACHER')
      },
    })
    const view = open('/login', wide)
    fireEvent.change(await screen.findByLabelText(en.login.email), {
      target: { value: 'anna@example.com' },
    })
    fireEvent.change(
      screen.getByLabelText(en.login.password, { exact: true }),
      {
        target: { value: 'secret-pass-1' },
      },
    )

    // when
    fireEvent.click(screen.getByRole('button', { name: en.login.submit }))

    // then
    const title = await heading(en.cabinet.teacher)
    expect(document.activeElement).not.toBe(title)
    view.unmount()
  }
})

test('[web-client/R36-S21] The header readings are checked below 64rem', async () => {
  await setUiLanguage('ru')
  // given / when: below 64rem
  backend('TEACHER', {}, 'Анна')
  const narrow = open('/teacher')

  // then
  expect((await screen.findByRole('banner')).textContent).toContain(
    'Анна (учитель)',
  )
  narrow.unmount()

  // when: at 64rem and wider with the menu open
  backend('TEACHER', {}, 'Анна')
  open('/teacher', true)
  fireEvent.click(
    await screen.findByRole('button', { name: ru.header.profile }),
  )

  // then
  const menu = screen.getByRole('menu')
  const head = document.getElementById(menu.getAttribute('aria-labelledby')!)!
  expect(Array.from(head.children).map((part) => part.textContent)).toEqual([
    'Анна',
    'учитель',
  ])
})

test('[web-profile/R1-S8] The rail item replaces Back to cabinet at 64rem and wider', async () => {
  for (const [role, target, title] of [
    ['STUDENT', '/student', en.cabinet.student],
    ['ADMIN', '/admin', en.cabinet.admin],
  ] as const) {
    // given
    backend(role)
    const view = open('/profile', true)
    const nav = await screen.findByRole('navigation', { name: en.rail.label })

    // then
    expect(screen.queryByRole('banner')).toBeNull()
    expect(
      screen.queryByRole('button', { name: en.header.backToCabinet }),
    ).toBeNull()
    const item = within(nav).getByRole('link')
    expect(item.getAttribute('href')).toBe(target)

    // when
    fireEvent.click(item)

    // then
    expect(await heading(title)).toBeTruthy()
    view.unmount()
  }
})

test('[web-auth/R3-S1] At 64rem and wider the Profile menu shows the name, Profile and Log out', async () => {
  // given
  backend('TEACHER')
  open('/teacher', true)

  // when
  await heading(en.cabinet.teacher)
  const menu = await openMenu()

  // then
  const head = document.getElementById(menu.getAttribute('aria-labelledby')!)!
  expect(head.textContent).toContain('Anna Smith')
  expect(
    within(menu).getByRole('menuitem', { name: en.header.profile }),
  ).toBeTruthy()
  expect(
    within(menu).getByRole('menuitem', { name: en.header.logout }),
  ).toBeTruthy()
})

test('[web-auth/R3-S2] At 64rem and wider the Profile menu opens the profile', async () => {
  // given
  backend('ADMIN')
  open('/admin', true)
  await heading(en.cabinet.admin)

  // when
  fireEvent.click(await openMenuItem(en.header.profile))

  // then
  expect(await heading(en.profile.title)).toBeTruthy()
})

test('[web-auth/R4-S1] Log out in the Profile menu ends the session', async () => {
  // given
  let loggedOut = false
  backend('STUDENT', {
    me: () =>
      loggedOut ? problem(401, 'UNAUTHENTICATED') : userResponse('STUDENT'),
    'auth/logout': () => {
      loggedOut = true
      return new Response(null, { status: 200 })
    },
  })
  const view = open('/student', true)
  await heading(en.cabinet.student)

  // when
  fireEvent.click(await openMenuItem(en.header.logout))

  // then
  expect(await heading(en.login.title)).toBeTruthy()
  view.unmount()
  open('/student', true)
  expect(await heading(en.login.title)).toBeTruthy()
})

test('[web-auth/R4-S2] Log out with an ended session from the Profile menu', async () => {
  // given
  backend('STUDENT', { 'auth/logout': () => problem(401, 'UNAUTHENTICATED') })
  open('/student', true)
  await heading(en.cabinet.student)

  // when
  fireEvent.click(await openMenuItem(en.header.logout))

  // then
  const title = await heading(en.login.title)
  expect(screen.queryByText(en.login.sessionEnded)).toBeNull()
  expect(screen.queryByText(en.header.logoutError)).toBeNull()
  await waitFor(() => expect(document.activeElement).toBe(title))
})

test('[web-auth/R4-S3] Log out that fails for another reason, from the Profile menu', async () => {
  // given
  backend('STUDENT', { 'auth/logout': () => problem(500, 'INTERNAL_ERROR') })
  open('/student', true)
  await heading(en.cabinet.student)

  // when
  fireEvent.click(await openMenuItem(en.header.logout))

  // then
  expect(await screen.findByText(en.header.logoutError)).toBeTruthy()
  expect(screen.getByRole('heading', { name: en.cabinet.student })).toBeTruthy()
})
