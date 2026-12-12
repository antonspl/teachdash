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
import { waitForFocus } from './test-focus'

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
    'admin/teachers': () => Response.json({ items: [], total: 0 }),
    'teacher/courses': () => Response.json({ items: [], total: 0 }),
    'teacher/students': () => Response.json({ items: [], total: 0 }),
    'student/courses': () => Response.json([]),
    ...routes,
  }
  fetchMock.mockImplementation((url: string) => {
    const handler = all[url.replace('/api/', '').split('?')[0]]
    return Promise.resolve(
      handler ? handler() : problem(401, 'UNAUTHENTICATED'),
    )
  })
}

function calls(path: string) {
  return fetchMock.mock.calls.filter(
    (call) => String(call[0]).split('?')[0] === `/api/${path}`,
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

// The role item's label and the page h1 (the student's rail says Home, the h1 stays the cabinet).
const cabinets = [
  [
    'ADMIN',
    '/admin',
    en.rail.teachers,
    ru.rail.teachers,
    en.rail.teachers,
    ru.rail.teachers,
  ],
  [
    'TEACHER',
    '/teacher',
    en.rail.courses,
    ru.rail.courses,
    en.rail.courses,
    ru.rail.courses,
  ],
  [
    'STUDENT',
    '/student',
    en.rail.home,
    ru.rail.home,
    en.cabinet.student,
    ru.cabinet.student,
  ],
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
        screen.queryByRole('button', { name: /^(Back|Назад):/ }),
      ).toBeNull()
      const wordmark = screen.getByText('teachdash')
      expect(wordmark.getAttribute('translate')).toBe('no')
      expect(wordmark.closest('a')).toBeNull()
      const links = within(nav).getAllByRole('link')
      const first =
        language === 'en' ? item : cabinets.find((c) => c[0] === role)![3]
      expect(links.map((link) => link.textContent)).toEqual(
        role === 'TEACHER'
          ? [first, copy.rail.students]
          : role === 'STUDENT'
            ? [first, copy.rail.teachers]
            : [first],
      )
      expect(links[0].getAttribute('href')).toBe(path)
      if (role === 'TEACHER') {
        expect(links[1].getAttribute('href')).toBe('/teacher/students')
      }
      if (role === 'STUDENT') {
        expect(links[1].getAttribute('href')).toBe('/student/teachers')
      }
      for (const link of links) expect(link.querySelector('svg')).toBeTruthy()
      const rail = nav.parentElement!
      expect(rail.dataset.frameLayout).toBe('rail')
      expect(nav.previousElementSibling).toBe(wordmark)
      expect(nav.contains(wordmark)).toBe(false)
      const buttons = within(rail).getAllByRole('button')
      expect(buttons.map((button) => button.textContent)).toEqual([
        copy.header.profile,
      ])
      expect(nav.contains(buttons[0])).toBe(true)
      expect(links.at(-1)!.nextElementSibling).toBe(buttons[0])
      expect(screen.getAllByRole('main')).toHaveLength(1)
      view.unmount()
    }
  }
})

test('[web-client/R36-S2] The tab bar follows main and changes to the rail at 64rem', async () => {
  for (const language of ['en', 'ru'] as const) {
    const copy = language === 'en' ? en : ru
    await setUiLanguage(language)
    for (const [role, path, enLabel, ruLabel, enTitle, ruTitle] of cabinets) {
      backend(role)
      const view = open(path)
      const label = language === 'en' ? enLabel : ruLabel
      const headingName = language === 'en' ? enTitle : ruTitle
      const title = await heading(headingName)
      const nav = screen.getByRole('navigation', { name: copy.rail.label })
      const main = screen.getByRole('main')

      expect(nav.dataset.frameLayout).toBe('tabs')
      expect(
        main.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      const link = within(nav).getByRole('link', { name: label })
      const menuButton = within(nav).getByRole('button', {
        name: copy.header.profile,
      })
      expect(link.querySelector('svg')).toBeTruthy()
      expect(menuButton.querySelector('svg')).toBeTruthy()
      expect(menuButton.getAttribute('aria-haspopup')).toBe('menu')
      const links = within(nav).getAllByRole('link')
      expect(links).toHaveLength(role === 'ADMIN' ? 1 : 2)
      expect(links[0]).toBe(link)
      expect(nav.dataset.columns).toBe(role === 'ADMIN' ? '2' : '3')
      expect(within(nav).getAllByRole('button')).toEqual([menuButton])
      expect(screen.queryByRole('banner')).toBeNull()
      expect(screen.queryByText('teachdash')).toBeNull()
      expect(
        screen.queryByRole('combobox', { name: copy.uiLanguage.label }),
      ).toBeNull()
      expect(screen.getAllByRole('main')).toEqual([main])

      act(() => setWide(true))
      const rail = screen.getByRole('navigation', { name: copy.rail.label })
      expect(rail.parentElement?.dataset.frameLayout).toBe('rail')
      expect(
        rail.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(screen.getByRole('heading', { name: headingName })).toBe(title)

      act(() => setWide(false))
      const tabs = screen.getByRole('navigation', { name: copy.rail.label })
      expect(tabs.dataset.frameLayout).toBe('tabs')
      expect(screen.getByRole('heading', { name: headingName })).toBe(title)
      view.unmount()
    }
  }
})

test('[web-client/R36-S3] The current item uses the matched route in both layouts', async () => {
  const cases = [
    ['/teacher', 'courses'],
    ['/teacher/students', 'students'],
    ['/teacher/courses/c1', 'courses'],
    ['/teacher/courses/c1/lessons/l1', 'courses'],
    ['/profile', 'profile'],
    ['/Profile/', 'profile'],
  ] as const
  for (const wide of [false, true]) {
    for (const [path, current] of cases) {
      backend('TEACHER', {
        'teacher/courses/c1': () => problem(404, 'NOT_FOUND'),
        'teacher/courses/c1/lessons': () => problem(404, 'NOT_FOUND'),
        'teacher/courses/c1/lessons/l1/parts': () => problem(404, 'NOT_FOUND'),
      })
      const view = open(path, wide)
      const profile = await profileButton()
      const nav = within(
        screen.getByRole('navigation', { name: en.rail.label }),
      )
      const courses = nav.getByRole('link', { name: en.rail.courses })
      const students = nav.getByRole('link', { name: en.rail.students })
      const states = () => ({
        courses: courses.getAttribute('aria-current'),
        students: students.getAttribute('aria-current'),
        profile: profile.getAttribute('aria-current'),
      })
      const expected = {
        courses: current === 'courses' ? 'page' : null,
        students: current === 'students' ? 'page' : null,
        profile: current === 'profile' ? 'page' : null,
      }
      expect(states(), path).toEqual(expected)
      fireEvent.click(profile)
      expect(profile.getAttribute('aria-expanded')).toBe('true')
      expect(states(), path).toEqual(expected)
      view.unmount()
    }
  }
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
    const labelId = menu.getAttribute('aria-labelledby')!
    const head = document.getElementById(labelId)!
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

test.each([false, true])(
  '[web-client/R36-S5] Arrow keys visit the radios and Escape returns to the Profile button (wide=%s)',
  async (wide) => {
    // given
    backend('TEACHER')
    open('/profile', wide)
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
  },
)

test.each([false, true])(
  '[web-client/R36-S6] Choosing a language closes the menu and keeps the person on the page (wide=%s)',
  async (wide) => {
    // given
    backend('TEACHER')
    open('/teacher', wide)
    const menu = await openMenu()

    // when
    fireEvent.click(
      within(menu).getByRole('menuitemradio', { name: 'Русский' }),
    )

    // then
    expect(menu.hidden).toBe(true)
    expect(
      await screen.findByRole('heading', { name: ru.rail.courses }),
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
      await screen.findByRole('heading', { name: en.rail.courses }),
    ).toBeTruthy()
    expect(localStorage.getItem('teachdash.lang')).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  },
)

test.each([false, true])(
  '[web-client/R36-S7] The interface language cannot be mistaken for the native language (wide=%s)',
  async (wide) => {
    // given
    backend('TEACHER')
    open('/profile', wide)

    // when
    await heading(en.profile.title)
    const menu = await openMenu()

    // then
    expect(screen.queryByRole('combobox', { name: 'Language' })).toBeNull()
    const native = screen.getByRole<HTMLSelectElement>('combobox', {
      name: en.profile.nativeLanguage,
    })
    expect(native.value).toBe('en')
    expect(native.selectedOptions[0]?.textContent).toBe('English')
    expect(within(menu).getByText(en.uiLanguage.menuLabel)).toBeTruthy()
    expect(within(menu).getAllByRole('menuitemradio')).toHaveLength(2)
  },
)

test.each([false, true])(
  '[web-client/R36-S8] The Profile item is a link that keeps the app running (wide=%s)',
  async (wide) => {
    // given
    backend('TEACHER')
    open('/teacher', wide)
    await heading(en.rail.courses)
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
    expect(screen.getByRole('heading', { name: en.rail.courses })).toBeTruthy()

    // when: a plain click
    fireEvent.click(await openMenuLink())

    // then
    expect(link.getAttribute('href')).toBe('/profile')
    expect(await heading(en.profile.title)).toBe(document.activeElement)
    expect(menu.hidden).toBe(true)
    expect(calls('me')).toHaveLength(1)
    clicks.stop()
  },
)

async function openMenuLink() {
  const menu = screen.getByRole('menu', { hidden: true })
  if (menu.hidden) fireEvent.click(await profileButton())
  return within(menu).getByRole('menuitem', { name: en.header.profile })
}

test.each([false, true])(
  '[web-client/R36-S9] A view change moves focus to the new page h1 (wide=%s)',
  async (wide) => {
    // given
    backend('STUDENT')
    open('/profile', wide)
    const profileTitle = await heading(en.profile.title)

    // then: a first load does not focus the h1, which is not a tab stop
    expect(document.activeElement).not.toBe(profileTitle)
    expect(profileTitle.getAttribute('tabindex')).toBe('-1')

    // when
    fireEvent.click(
      within(screen.getByRole('navigation', { name: en.rail.label })).getByRole(
        'link',
        { name: en.rail.home },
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
  },
)

test('[web-client/R36-S9] Below 64rem the Profile menu link and Back button focus the new page h1', async () => {
  // given
  backend('STUDENT')
  open('/student')
  await heading(en.cabinet.student)
  expect(document.activeElement).toBe(document.body)

  // when
  fireEvent.click(await openMenuItem(en.header.profile))

  // then
  expect(document.activeElement).toBe(await heading(en.profile.title))

  // when
  fireEvent.click(screen.getByRole('button', { name: /^Back:/ }))

  // then
  expect(document.activeElement).toBe(await heading(en.cabinet.student))
})

test('[web-client/R36-S10] Log out from the menu ends the session and focuses the login h1', async () => {
  for (const wide of [true, false]) {
    for (const [name, answer] of [
      ['success', () => new Response(null, { status: 200 })],
      ['401', () => problem(401, 'UNAUTHENTICATED')],
    ] as const) {
      // given
      const held = pending()
      backend('STUDENT', { 'auth/logout': () => held.promise })
      const view = open('/student', wide)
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
      expect(
        screen.queryByRole('navigation', { name: en.rail.label }),
      ).toBeNull()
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
  }
})

test('[web-client/R36-S10] A session that ended elsewhere does not focus the login h1, and Log out from the tab bar menu does', async () => {
  // given: an admin whose teacher list answers 401
  backend('ADMIN', { 'admin/teachers': () => problem(401, 'UNAUTHENTICATED') })
  const first = open('/admin', true)

  // then
  const title = await heading(en.login.title)
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
  expect(document.activeElement).not.toBe(title)
  first.unmount()

  // given: below 64rem the tab bar menu Log out, after success and after 401
  for (const answer of [
    () => new Response(null, { status: 200 }),
    () => problem(401, 'UNAUTHENTICATED'),
  ]) {
    backend('STUDENT', { 'auth/logout': answer })
    const view = open('/student')
    fireEvent.click(await openMenuItem(en.header.logout))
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
  for (const wide of [true, false]) {
    for (const [path, title] of [
      ['/teacher', en.rail.courses],
      ['/profile', en.profile.title],
      ['/admin', en.rail.teachers],
    ]) {
      for (const [name, fail] of failures) {
        // given
        const role = path === '/admin' ? 'ADMIN' : 'TEACHER'
        backend(role, { 'auth/logout': fail })
        const view = open(path, wide)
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
  }
})

async function openMenuItem(name: string) {
  fireEvent.click(await profileButton())
  return within(screen.getByRole('menu')).getByRole('menuitem', { name })
}

test.each([false, true])(
  '[web-client/R36-S15] Space opens the Profile link (wide=%s)',
  async (wide) => {
    // given
    backend('TEACHER')
    open('/teacher', wide)
    await heading(en.rail.courses)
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
  },
)

test.each([false, true])(
  '[web-client/R36-S16] A failed Log out banner does not outlive its view (wide=%s)',
  async (wide) => {
    // given: the banner on /teacher
    backend('TEACHER', { 'auth/logout': () => problem(500, 'INTERNAL_ERROR') })
    const view = open('/teacher', wide)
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
    open('/teacher', wide)
    fireEvent.click(await openMenuItem(en.header.logout))
    expect(await screen.findByRole('alert')).toBeTruthy()

    // when the viewport crosses 64rem
    act(() => setWide(!wide))

    // then
    expect(screen.queryByRole('alert')).toBeNull()
    act(() => setWide(wide))
    expect(screen.queryByRole('alert')).toBeNull()
  },
)

test.each([false, true])(
  '[web-client/R36-S17] Redirects and first load do not move focus, and the page mounts once (wide=%s)',
  async (wide) => {
    for (const path of ['/admin', '/teacher', '/student', '/profile']) {
      // given
      backend('STUDENT')
      fetchMock.mockClear()
      const view = open(path, wide)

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
  },
)

test.each([false, true])(
  '[web-client/R36-S17] A page sends each request once although navigation appears after the startup check (wide=%s)',
  async (wide) => {
    // given
    backend('ADMIN')

    // when
    open('/admin', wide)
    await screen.findByRole('navigation', { name: en.rail.label })
    await screen.findByRole('button', { name: en.adminTeachers.add })

    // then
    expect(calls('me')).toHaveLength(1)
    expect(calls('admin/teachers')).toHaveLength(1)
  },
)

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
  for (const wide of [false, true]) {
    backend('TEACHER')
    const view = open('/teacher', wide)
    await openMenu()
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: en.header.profile }),
    )

    act(() => setWide(!wide))

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(railProfile())
    expect(railProfile().getAttribute('aria-expanded')).toBe('false')
    view.unmount()
  }
})

const railProfile = () =>
  within(screen.getByRole('navigation', { name: en.rail.label })).getByRole(
    'button',
    { name: en.header.profile },
  )

test('[web-client/R36-S18] Focus on another frame control moves to the Profile button of the new layout', async () => {
  for (const wide of [false, true]) {
    for (const name of [en.rail.courses, en.header.profile]) {
      backend('TEACHER')
      const view = open('/teacher', wide)
      await heading(en.rail.courses)
      const nav = screen.getByRole('navigation', { name: en.rail.label })
      const control = within(nav).getByRole(
        name === en.header.profile ? 'button' : 'link',
        { name },
      )
      control.focus()
      expect(document.activeElement).toBe(control)

      act(() => setWide(!wide))

      expect(document.activeElement).toBe(railProfile())
      expect(railProfile()).not.toBe(control)
      view.unmount()
    }
  }

  backend('TEACHER')
  open('/profile')
  const back = await screen.findByRole('button', { name: /^Back:/ })
  back.focus()
  act(() => setWide(true))
  expect(document.activeElement).toBe(railProfile())
  expect(screen.queryByRole('button', { name: /^Back:/ })).toBeNull()
})

test('[web-client/R36-S18] Resizing the open Add teacher dialog preserves its focus and opener', async () => {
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

    const email = within(dialog).getByLabelText(en.adminTeachers.create.email)
    email.focus()

    // when the layout switches, the same dialog and control keep focus
    act(() => setWide(!from))
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(document.activeElement).toBe(email)
    expect(opener.isConnected).toBe(true)

    // then dismissal returns to the same opener
    closeDialog(dialog)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitForFocus(opener)
    expect(document.activeElement).toBe(opener)
    view.unmount()
  }
})

test('[web-client/R36-S18] The focused Add teacher button stays focused across layouts', async () => {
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

    // then focus stays on the same connected button
    expect(screen.getByRole('button', { name: en.adminTeachers.add })).toBe(
      opener,
    )
    expect(opener.isConnected).toBe(true)
    expect(document.activeElement).toBe(opener)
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
    fireEvent.click(await openMenuItem(en.header.logout))
    expect((await screen.findByRole('alert')).textContent).toBe(
      en.header.logoutError,
    )

    // when the language changes
    await act(() => setUiLanguage('ru'))
    await heading(ru.rail.courses)

    // then the banner is unchanged
    expect(screen.getByRole('alert').textContent).toBe(en.header.logoutError)
    view.unmount()
    await setUiLanguage('en')
  }
})

test('[web-client/R36-S19] The Add teacher action stays in the admin page', async () => {
  for (const wide of [true, false]) {
    backend('ADMIN')
    const view = open('/admin', wide)

    const action = await screen.findByRole('button', {
      name: en.adminTeachers.add,
    })
    const main = within(screen.getByRole('main'))
    const title = main.getByRole('heading', { name: en.rail.teachers })
    expect(
      within(title.closest('main')!).getByRole('button', {
        name: en.adminTeachers.add,
      }),
    ).toBe(action)

    fireEvent.click(action)
    expect(
      await screen.findByRole('dialog', {
        name: en.adminTeachers.create.title,
      }),
    ).toBeTruthy()
    view.unmount()
  }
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
    const title = await heading(en.rail.courses)
    expect(document.activeElement).not.toBe(title)
    view.unmount()
  }
})

test('[web-client/R36-S21] The menu head shows the Russian name and role on separate lines', async () => {
  await setUiLanguage('ru')
  for (const wide of [false, true]) {
    backend('TEACHER', {}, 'Анна')
    const view = open('/teacher', wide)
    fireEvent.click(
      await screen.findByRole('button', { name: ru.header.profile }),
    )

    const menu = screen.getByRole('menu')
    const labelId = menu.getAttribute('aria-labelledby')!
    const head = document.getElementById(labelId)!
    expect(Array.from(head.children).map((part) => part.textContent)).toEqual([
      'Анна',
      'учитель',
    ])
    view.unmount()
  }
})

test('[web-client/R36-S27] Public and unresolved pages omit signed-in navigation', async () => {
  for (const [path, title] of [
    ['/login', en.login.title],
    ['/set-password', en.setPassword.title],
    ['/missing', en.notFound.title],
  ]) {
    fetchMock.mockResolvedValue(problem(401, 'UNAUTHENTICATED'))
    const view = open(path)
    await heading(title)
    expect(screen.queryByRole('navigation', { name: en.rail.label })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Back:/ })).toBeNull()
    if (path !== '/missing') {
      expect(
        screen.getByRole('combobox', { name: en.uiLanguage.label }),
      ).toBeTruthy()
    }
    view.unmount()
  }

  // the not-found page for a signed-in user is not in this list (R44-S1)
  backend('TEACHER')
  const signedIn = open('/missing')
  await heading(en.notFound.title)
  expect(
    await screen.findByRole('navigation', { name: en.rail.label }),
  ).toBeTruthy()
  signedIn.unmount()

  fetchMock.mockReturnValue(new Promise(() => undefined))
  const loading = open('/teacher')
  expect(screen.getByText(en.ui.loading)).toBeTruthy()
  expect(screen.queryByRole('navigation', { name: en.rail.label })).toBeNull()
  loading.unmount()

  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  open('/teacher')
  expect(await screen.findByText(en.startup.error)).toBeTruthy()
  expect(screen.queryByRole('navigation', { name: en.rail.label })).toBeNull()
})

test('[web-profile/R1-S8] The rail item replaces Back to cabinet at 64rem and wider', async () => {
  for (const [role, target, label, title] of [
    ['STUDENT', '/student', en.rail.home, en.cabinet.student],
    ['ADMIN', '/admin', en.rail.teachers, en.rail.teachers],
  ] as const) {
    // given
    backend(role)
    const view = open('/profile', true)
    const nav = await screen.findByRole('navigation', { name: en.rail.label })

    // then
    expect(screen.queryByRole('banner')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Back:/ })).toBeNull()
    const item = within(nav).getByRole('link', { name: label })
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
  await heading(en.rail.courses)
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
  await heading(en.rail.teachers)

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

const deadPath = '/no-such-page'

// No in-app link leads to an unknown path, so the test pushes the dead path through the router.
async function goToDeadPath(title = en.notFound.title) {
  act(() => void navigateTo(deadPath))
  return heading(title)
}

test.each([false, true])(
  '[web-client/R44-S1] A signed-in user sees not found inside the frame (wide=%s)',
  async (wide) => {
    for (const language of ['en', 'ru'] as const) {
      const text = language === 'en' ? en : ru
      await setUiLanguage(language)

      // direct open: the frame, the h1, the message and the link, no select
      backend('TEACHER')
      const direct = open(deadPath, wide)
      const title = await heading(text.notFound.title)
      expect(
        await screen.findByRole('navigation', { name: text.rail.label }),
      ).toBeTruthy()
      const main = screen.getByRole('main')
      expect(within(main).getAllByRole('heading')).toEqual([title])
      expect(within(main).getByText(text.notFound.message)).toBeTruthy()
      expect(
        within(main)
          .getByRole('link', { name: text.notFound.home })
          .getAttribute('href'),
      ).toBe('/')
      expect(screen.queryByRole('combobox')).toBeNull()
      expect(screen.queryByRole('banner')).toBeNull()
      expect(document.activeElement).toBe(document.body)
      direct.unmount()

      // in-app navigation: focus lands on the h1
      backend('TEACHER')
      const inApp = open('/teacher', wide)
      await heading(text.rail.courses)
      const dead = await goToDeadPath(text.notFound.title)
      await waitFor(() => expect(document.activeElement).toBe(dead))
      expect(dead.getAttribute('tabindex')).toBe('-1')
      inApp.unmount()
    }
  },
)

test.each([false, true])(
  '[web-client/R44-S2] A failed Log out shows an alert on the signed-in not-found page (wide=%s)',
  async (wide) => {
    // given
    backend('TEACHER', { 'auth/logout': () => problem(500, 'INTERNAL_ERROR') })
    open(deadPath, wide)
    const title = await heading(en.notFound.title)

    // when
    fireEvent.click(await openMenuItem(en.header.logout))

    // then
    const alert = await within(screen.getByRole('main')).findByRole('alert')
    expect(alert.textContent).toBe(en.header.logoutError)
    expect(
      title.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: en.notFound.title })).toBe(title)
  },
)

test.each([false, true])(
  '[web-client/R44-S3] An anonymous user and a failed session check see the bare page (wide=%s)',
  async (wide) => {
    for (const language of ['en', 'ru'] as const) {
      const text = language === 'en' ? en : ru
      await setUiLanguage(language)
      for (const answer of [
        () => Promise.resolve(problem(401, 'UNAUTHENTICATED')),
        () => Promise.reject(new TypeError('Failed to fetch')),
      ]) {
        fetchMock.mockReset()
        fetchMock.mockImplementation(answer)
        const view = open(deadPath, wide)
        await heading(text.notFound.title)
        const main = screen.getByRole('main')
        expect(within(main).getByText(text.notFound.message)).toBeTruthy()
        expect(
          within(main)
            .getByRole('link', { name: text.notFound.home })
            .getAttribute('href'),
        ).toBe('/')
        expect(screen.queryByRole('banner')).toBeNull()
        expect(screen.queryByRole('navigation')).toBeNull()
        expect(screen.queryByRole('combobox')).toBeNull()
        expect(
          screen.queryByRole('link', { name: text.frame.skipToMain }),
        ).toBeNull()
        // only the session check was asked
        expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual([
          '/api/me',
        ])
        view.unmount()
      }
    }
  },
)

test.each(['en', 'ru'] as const)(
  '[web-client/R44-S4] Not found waits for the session check (%s)',
  async (language) => {
    const text = language === 'en' ? en : ru
    await setUiLanguage(language)

    // given a held current-user request
    const held = pending()
    fetchMock.mockReturnValue(held.promise)
    open(deadPath)

    // then plain loading text and nothing else
    const loading = screen.getByText(text.ui.loading)
    expect(loading.closest('[role="status"], [role="alert"]')).toBeNull()
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByText(text.notFound.message)).toBeNull()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('banner')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(
      screen.queryByRole('link', { name: text.frame.skipToMain }),
    ).toBeNull()

    // when the request returns, the signed-in version replaces it
    held.finish(userResponse('TEACHER'))
    await heading(text.notFound.title)
    expect(
      await screen.findByRole('navigation', { name: text.rail.label }),
    ).toBeTruthy()
    expect(screen.queryByText(text.ui.loading)).toBeNull()
  },
)

test.each([false, true])(
  '[web-client/R44-S5] Log out success or session end leaves the signed-in not-found page (wide=%s)',
  async (wide) => {
    for (const answer of [
      () => new Response(null, { status: 200 }),
      () => problem(401, 'UNAUTHENTICATED'),
    ]) {
      // given a page reached after /teacher, so Back has somewhere to go
      backend('TEACHER', { 'auth/logout': answer })
      const view = open('/teacher', wide)
      await heading(en.rail.courses)
      await goToDeadPath()

      // when
      fireEvent.click(await openMenuItem(en.header.logout))

      // then
      const login = await heading(en.login.title)
      await waitFor(() => expect(document.activeElement).toBe(login))
      expect(
        screen.queryByRole('navigation', { name: en.rail.label }),
      ).toBeNull()
      expect(
        screen.queryByRole('heading', { name: en.notFound.title }),
      ).toBeNull()

      // and the entry of the dead path was replaced: Back does not return to it
      fireEvent.click(screen.getByRole('button', { name: 'test-back' }))
      await waitFor(() =>
        expect(
          screen.queryByRole('heading', { name: en.notFound.title }),
        ).toBeNull(),
      )
      view.unmount()
    }
  },
)

test('[web-client/R44-S5] A session that ends elsewhere leaves the signed-in not-found page without moving focus', async () => {
  // given the dead path reached after /teacher; the session ends through a request that answers 401
  backend('TEACHER')
  open('/teacher')
  await heading(en.rail.courses)
  await goToDeadPath()
  await heading(en.notFound.title)
  // when the unauthorized handler fires (any request of the frame answering 401)
  fetchMock.mockImplementation(() =>
    Promise.resolve(problem(401, 'UNAUTHENTICATED')),
  )
  const { apiRequest } = await import('./api/client')
  await act(async () => {
    await apiRequest('languages').catch(() => undefined)
  })

  // then
  const login = await heading(en.login.title)
  expect(await screen.findByText(en.login.sessionEnded)).toBeTruthy()
  expect(document.activeElement).not.toBe(login)
  expect(screen.queryByRole('heading', { name: en.notFound.title })).toBeNull()

  // and the entry of the dead path was replaced: Back does not return to it
  fireEvent.click(screen.getByRole('button', { name: 'test-back' }))
  await waitFor(() =>
    expect(
      screen.queryByRole('heading', { name: en.notFound.title }),
    ).toBeNull(),
  )
})

test('[web-content-structure/R4-S3] The skip link is the first focusable element and targets main', async () => {
  backend('TEACHER')
  open('/teacher', true)
  await screen.findByRole('heading', { level: 1 })
  const main = screen.getByRole('main')
  const link = screen.getByRole('link', { name: en.frame.skipToMain })
  expect(link.getAttribute('href')).toBe(`#${main.id}`)
  expect(main.getAttribute('tabindex')).toBe('-1')
  const rail = screen.getByRole('navigation', { name: en.rail.label })
  const following = Node.DOCUMENT_POSITION_FOLLOWING
  expect(link.compareDocumentPosition(rail) & following).toBeTruthy()
  expect(link.compareDocumentPosition(main) & following).toBeTruthy()
  fireEvent.click(link)
  expect(document.activeElement).toBe(main)
  await act(() => setUiLanguage('ru'))
  expect(screen.getByRole('link', { name: ru.frame.skipToMain })).toBeTruthy()
})

// A backend with 60 teachers that answers every page with 20 rows.
function sixtyTeachers() {
  return backend('ADMIN', {
    'admin/teachers': () =>
      Response.json({
        items: Array.from({ length: 20 }, (_, index) => ({
          id: String(100 + index),
          name: `Person ${index + 1}`,
          email: `person${index + 1}@example.com`,
          role: 'TEACHER',
          timeZone: 'UTC',
          active: true,
          hasPassword: true,
        })),
        total: 60,
      }),
  })
}

const pagerNext = async () =>
  within(
    (
      await screen.findAllByRole('navigation', {
        name: en.adminTeachers.pager.label,
      })
    )[0],
  ).getByRole<HTMLButtonElement>('button', {
    name: en.adminTeachers.pager.next,
  })

test.each([true, false])(
  '[web-client/R36-S9] A query-only change by a page control, and Back or Forward between such states, does not move focus (wide=%s)',
  async (wide) => {
    // given an admin on /admin with the pager's Next focused
    sixtyTeachers()
    open('/admin', wide)
    const title = await heading(en.rail.teachers)
    const next = await pagerNext()
    next.focus()

    // when Next is pressed
    fireEvent.click(next)

    // then the h1 does not take focus and the button keeps it
    await screen.findAllByText('Page 2 of 3', { exact: false })
    expect(document.activeElement).not.toBe(title)
    expect(document.activeElement).toBe(await pagerNext())

    // when Back, then Forward
    fireEvent.click(screen.getByRole('button', { name: 'test-back' }))
    await screen.findAllByText('Page 1 of 3', { exact: false })
    expect(document.activeElement).not.toBe(title)
    fireEvent.click(screen.getByRole('button', { name: 'test-forward' }))
    await screen.findAllByText('Page 2 of 3', { exact: false })

    // then still no h1 focus
    expect(document.activeElement).not.toBe(title)
  },
)

test('[web-client/R36-S28] A link to the same path with a different query focuses the h1', async () => {
  // given an admin on /admin?page=3 reached by the pager, with focus on Next
  sixtyTeachers()
  open('/admin', true)
  const title = await heading(en.rail.teachers)
  let next = await pagerNext()
  next.focus()
  fireEvent.click(next)
  await screen.findAllByText('Page 2 of 3', { exact: false })
  next = await pagerNext()
  fireEvent.click(next)
  await screen.findAllByText('Page 3 of 3', { exact: false })
  expect(document.activeElement).not.toBe(title)

  // when the rail link "Teachers" opens /admin
  fireEvent.click(
    within(screen.getByRole('navigation', { name: en.rail.label })).getByRole(
      'link',
      { name: en.rail.teachers },
    ),
  )

  // then the h1 is focused and page 1 shows
  await screen.findAllByText('Page 1 of 3', { exact: false })
  expect(document.activeElement).toBe(title)

  // and a pager press from there leaves focus on the pager button
  next = await pagerNext()
  next.focus()
  fireEvent.click(next)
  await screen.findAllByText('Page 2 of 3', { exact: false })
  expect(document.activeElement).toBe(await pagerNext())
})

test('[web-client/R36-S9] A path change, Back to another path and a replace follow the old rule', async () => {
  // given an admin on /admin?page=2 (a replace-free entry) and then /profile
  sixtyTeachers()
  open('/admin?page=2', true)
  const title = await heading(en.rail.teachers)
  await screen.findAllByText('Page 2 of 3', { exact: false })
  expect(document.activeElement).not.toBe(title)

  // when the Profile page is opened and the person goes Back
  fireEvent.click(await openMenuItem(en.header.profile))
  expect(document.activeElement).toBe(await heading(en.profile.title))
  fireEvent.click(screen.getByRole('button', { name: 'test-back' }))

  // then the path changed, so /admin's h1 is focused
  expect(document.activeElement).toBe(await heading(en.rail.teachers))
})
