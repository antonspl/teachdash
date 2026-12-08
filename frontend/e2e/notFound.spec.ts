import { expect, test, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { createTeacherAndLoginInUi, logOut } from './accounts'

const STORAGE_KEY = 'teachdash.lang'
const WIDE = 1280
const NARROW = 360
const deadPath = '/no-such-page'

function problem(status: number, code: string) {
  return {
    status,
    contentType: 'application/problem+json',
    body: JSON.stringify({ status, code }),
  }
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(overflow, 'no horizontal scrolling').toBeLessThanOrEqual(0)
}

async function setLanguage(page: Page, code: 'en' | 'ru') {
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, code],
  )
}

const copyOf = { en, ru }

test('[web-client/R44-S1] A signed-in user sees not found inside the frame', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: WIDE, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
  for (const code of ['en', 'ru'] as const) {
    const text = copyOf[code]
    await setLanguage(page, code)
    for (const width of [WIDE, NARROW]) {
      await page.setViewportSize({ width, height: 800 })

      // opened directly
      await page.goto(deadPath)
      const title = page.getByRole('heading', { name: text.notFound.title })
      await expect(title).toBeVisible()
      const navigation = page.getByRole('navigation', {
        name: text.rail.label,
      })
      await expect(navigation).toBeVisible()
      const navigationBox = (await navigation.boundingBox())!
      if (width === WIDE) {
        // the rail at the left
        expect(navigationBox.x).toBe(0)
        expect(navigationBox.width).toBeLessThan(width / 2)
      } else {
        // the fixed tab bar at the bottom
        expect(navigationBox.y + navigationBox.height).toBeGreaterThan(700)
        // the title bar: rail fill, at least --topbar-height high, across the width
        const bar = title.locator('xpath=../..')
        const look = await bar.evaluate((el) => {
          const probe = document.createElement('div')
          probe.style.background = 'var(--color-rail)'
          probe.style.height = 'var(--topbar-height)'
          document.body.append(probe)
          const rail = getComputedStyle(probe).backgroundColor
          const height = probe.getBoundingClientRect().height
          probe.remove()
          return {
            rail,
            height,
            background: getComputedStyle(el).backgroundColor,
          }
        })
        const barBox = (await bar.boundingBox())!
        expect(barBox.height).toBeGreaterThanOrEqual(look.height)
        expect(look.background).toBe(look.rail)
        expect(Math.round(barBox.x)).toBe(0)
        expect(Math.round(barBox.width)).toBe(width)
      }
      await expect(page.getByRole('combobox')).toHaveCount(0)
      await expect(page.getByRole('banner')).toHaveCount(0)
      await expect(page.getByRole('main').getByRole('heading')).toHaveCount(1)
      await expect(page.getByText(text.notFound.message)).toBeVisible()
      await expect(
        page.getByRole('link', { name: text.notFound.home }),
      ).toHaveAttribute('href', '/')
      const main = (await page.getByRole('main').boundingBox())!
      const contentWidth = await page.evaluate(() => {
        const probe = document.createElement('div')
        probe.style.width = 'var(--content-width)'
        document.body.append(probe)
        const value = probe.getBoundingClientRect().width
        probe.remove()
        return value
      })
      expect(main.width).toBeLessThanOrEqual(contentWidth + 1)
      await noHorizontalScroll(page)

      // reached by in-app navigation: a history push followed by popstate
      await page.goto('/profile')
      await expect(
        page.getByRole('heading', { name: text.profile.title }),
      ).toBeVisible()
      await page.evaluate((path) => {
        // A router entry has its own key; a null state would repeat the key of the last page.
        window.history.pushState({ usr: null, key: 'dead', idx: 99 }, '', path)
        window.dispatchEvent(new PopStateEvent('popstate'))
      }, deadPath)
      await expect(title).toBeVisible()
      await expect(title).toBeFocused()
      await noHorizontalScroll(page)
    }
  }
})

test('[web-client/R44-S2] A failed Log out shows an alert on the signed-in not-found page', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
  await page.setViewportSize({ width: WIDE, height: 800 })
  await page.goto(deadPath)
  await expect(
    page.getByRole('heading', { name: en.notFound.title }),
  ).toBeVisible()
  await page.route('**/api/auth/logout', (route) =>
    route.fulfill(problem(500, 'INTERNAL_ERROR')),
  )

  await logOut(page)

  const alert = page.getByRole('main').getByRole('alert')
  await expect(alert).toHaveText(en.header.logoutError)
  await expect(page).toHaveURL(new RegExp(`${deadPath}$`))
  const title = (await page
    .getByRole('heading', { name: en.notFound.title })
    .boundingBox())!
  expect((await alert.boundingBox())!.y).toBeGreaterThan(title.y)
})

test('[web-client/R44-S3] An anonymous user and a failed session check see the bare page', async ({
  page,
}) => {
  for (const code of ['en', 'ru'] as const) {
    const text = copyOf[code]
    for (const width of [WIDE, NARROW]) {
      await page.setViewportSize({ width, height: 800 })
      for (const answer of ['anonymous', 'unreachable'] as const) {
        await page.route('**/api/**', (route) =>
          answer === 'anonymous'
            ? route.fulfill(problem(401, 'UNAUTHENTICATED'))
            : route.abort(),
        )
        await page.goto(deadPath)
        await setLanguage(page, code)
        await page.reload()
        await expect(
          page.getByRole('heading', { name: text.notFound.title }),
        ).toBeVisible()
        await expect(page.getByText(text.notFound.message)).toBeVisible()
        await expect(
          page.getByRole('main').getByRole('link', {
            name: text.notFound.home,
          }),
        ).toHaveAttribute('href', '/')
        await expect(page.getByRole('banner')).toHaveCount(0)
        await expect(page.getByRole('navigation')).toHaveCount(0)
        await expect(page.getByRole('combobox')).toHaveCount(0)
        await noHorizontalScroll(page)
        await page.unroute('**/api/**')
      }
    }
  }
})

test('[web-client/R44-S4] Not found waits for the session check', async ({
  page,
  playwright,
  baseURL,
}) => {
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
  for (const code of ['en', 'ru'] as const) {
    const text = copyOf[code]
    await setLanguage(page, code)
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/api/me', async (route) => {
      await gate
      await route.fallback()
    })
    await page.goto(deadPath)
    await expect(page.getByText(text.ui.loading)).toBeVisible()
    await expect(page.getByRole('heading')).toHaveCount(0)
    await expect(page.getByText(text.notFound.message)).toHaveCount(0)
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(page.getByRole('banner')).toHaveCount(0)
    await expect(page.getByRole('combobox')).toHaveCount(0)
    await expect(page.getByRole('status')).toHaveCount(0)

    release()
    await expect(
      page.getByRole('heading', { name: text.notFound.title }),
    ).toBeVisible()
    await expect(
      page.getByRole('navigation', { name: text.rail.label }),
    ).toBeVisible()
    await page.unroute('**/api/me')
  }
})

test('[web-client/R44-S5] Log out leaves the signed-in not-found page and Back does not return', async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.setViewportSize({ width: WIDE, height: 800 })
  await createTeacherAndLoginInUi(page, playwright, baseURL, 'Anna Smith')
  await page.evaluate((path) => {
    // A router entry has its own key; a null state would repeat the key of the last page.
    window.history.pushState({ usr: null, key: 'dead', idx: 99 }, '', path)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, deadPath)
  await expect(
    page.getByRole('heading', { name: en.notFound.title }),
  ).toBeVisible()

  await logOut(page)

  const login = page.getByRole('heading', { name: en.login.title })
  await expect(login).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
  await expect(login).toBeFocused()
  await expect(page.getByRole('navigation')).toHaveCount(0)

  await page.goBack()
  await expect(page).not.toHaveURL(new RegExp(`${deadPath}$`))
  await expect(
    page.getByRole('heading', { name: en.notFound.title }),
  ).toHaveCount(0)
})
