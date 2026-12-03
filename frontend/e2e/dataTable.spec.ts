import { expect, test, type Page } from '@playwright/test'
import { mountDataTable } from './fixtures/mountDataTable'

// A token resolved the way the page resolves it, as the computed value of a probe.
function tokenOf(page: Page, property: string, token: string) {
  return page.evaluate(
    ([prop, name]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(prop, `var(${name})`)
      document.body.append(probe)
      const value = getComputedStyle(probe).getPropertyValue(prop)
      probe.remove()
      return value
    },
    [property, token],
  )
}

async function px(page: Page, token: string) {
  return parseFloat(await tokenOf(page, 'margin-top', token))
}

// The y of the text baseline of an element's first line, from an empty inline-block placed
// on it (its bottom edge sits on the baseline).
function baselineOf(page: Page, selector: string) {
  return page.evaluate((query) => {
    const node = document.querySelector(query)!
    const probe = document.createElement('span')
    probe.style.display = 'inline-block'
    node.append(probe)
    const bottom = probe.getBoundingClientRect().bottom
    probe.remove()
    return bottom
  }, selector)
}

async function box(locator: ReturnType<Page['locator']>) {
  const rect = await locator.boundingBox()
  if (!rect) throw new Error('Expected a visible element')
  return rect
}

test.describe('Data table fixture', () => {
  test('The fixture mounts with the real styles and no CSP change', async ({
    page,
  }) => {
    await mountDataTable(page)
    await expect(page.getByRole('table', { name: 'Teachers' })).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Teachers' }),
    ).toBeVisible()
    // The size comes from `Title.module.css` and `tokens.css`, so both are loaded.
    const size = await page
      .getByRole('heading', { level: 1 })
      .evaluate((node) => getComputedStyle(node).fontSize)
    expect(size).toBe(await tokenOf(page, 'font-size', '--text-title'))
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en')
    expect(
      await page.evaluate(
        () => !!document.querySelector('meta[name=viewport]'),
      ),
    ).toBe(true)
  })
})

test.describe('Page header, wide', () => {
  test.skip(({ isMobile }) => isMobile, 'Wide runs set their own viewport')

  for (const width of [1280, 1920]) {
    test(`[web-client/R42-S2] The header lines up with the table and is capped at ${width} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 })
      await mountDataTable(page)
      const title = page.getByRole('heading', { level: 1 })
      const count = page.getByText('12', { exact: true })
      const action = page.getByRole('button', { name: 'Add teacher' })
      const firstCell = page.getByRole('cell').first()

      const titleBox = await box(title)
      const countBox = await box(count)
      const actionBox = await box(action)
      const rail = await px(page, '--rail-width')
      const gutter = await px(page, '--space-page')
      const cap = await px(page, '--list-width')

      // The title and the count share a line, the count after the title.
      expect(countBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width)
      expect(countBox.y).toBeLessThan(titleBox.y + titleBox.height)
      expect(countBox.y + countBox.height).toBeGreaterThan(titleBox.y)
      expect(
        Math.abs(
          (await baselineOf(page, 'h1')) -
            (await baselineOf(page, 'h1 ~ span')),
        ),
      ).toBeLessThanOrEqual(1)

      // The action is at the right end and centred on the title.
      expect(actionBox.x).toBeGreaterThan(countBox.x + countBox.width)
      expect(
        Math.abs(
          actionBox.y +
            actionBox.height / 2 -
            (titleBox.y + titleBox.height / 2),
        ),
      ).toBeLessThanOrEqual(1)

      // The same left edge as the table, and the cap.
      expect(titleBox.x).toBeCloseTo((await box(firstCell)).x, 0)
      expect(titleBox.x).toBeCloseTo(rail + gutter, 0)
      const right = actionBox.x + actionBox.width
      expect(right - titleBox.x).toBeLessThanOrEqual(cap + 0.5)
      if (width === 1920) {
        expect(right - titleBox.x).toBeCloseTo(cap, 0)
      } else {
        expect(right).toBeCloseTo(width - gutter, 0)
      }

      // The count is muted and in base-size type.
      const countStyle = await count.evaluate((node) => {
        const style = getComputedStyle(node)
        return { color: style.color, size: style.fontSize }
      })
      expect(countStyle.color).toBe(
        await tokenOf(page, 'color', '--color-text-muted'),
      )
      expect(countStyle.size).toBe(
        await tokenOf(page, 'font-size', '--text-base'),
      )
    })
  }
})

test.describe('Page header, below 64rem', () => {
  const longEn = 'Add a new teacher and send them a first invitation link'
  const longRu =
    'Добавить нового учителя и отправить ему первую ссылку-приглашение'
  const cases = [
    {
      name: '360 short',
      width: 360,
      lang: 'en',
      action: 'Add teacher',
      wraps: false,
    },
    {
      name: '360 long en',
      width: 360,
      lang: 'en',
      action: longEn,
      wraps: true,
    },
    {
      name: '360 long ru',
      width: 360,
      lang: 'ru',
      action: longRu,
      wraps: true,
    },
    {
      name: '600 short',
      width: 600,
      lang: 'en',
      action: 'Add teacher',
      wraps: false,
    },
  ] as const

  for (const { name, width, lang, action, wraps } of cases) {
    test(`[web-client/R42-S3] The h1 keeps its line and the action ${wraps ? 'wraps' : 'stays on the count line'} (${name})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 })
      await mountDataTable(page, { lang, action })
      const title = page.getByRole('heading', { level: 1 })
      const count = page.getByText('12', { exact: true })
      const button = page.getByRole('button', { name: action })
      await expect(title).toBeVisible()

      const titleBox = await box(title)
      const countBox = await box(count)
      const actionBox = await box(button)
      // The h1 is on its own line, above the count.
      expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(countBox.y)
      if (wraps) {
        expect(actionBox.y).toBeGreaterThanOrEqual(countBox.y + countBox.height)
      } else {
        expect(actionBox.y).toBeLessThan(countBox.y + countBox.height)
        expect(actionBox.x).toBeGreaterThanOrEqual(countBox.x + countBox.width)
      }

      // The same left edge as the rows' text, one group space from the column edge.
      const group = await px(page, '--space-group')
      const rowText = page.getByRole('cell').first()
      expect(titleBox.x).toBeCloseTo(group, 0)
      expect((await box(rowText)).x).toBeCloseTo(group, 0)

      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true)
    })
  }
})

test('[web-client/R42-S4] A title without the new option keeps its bottom margin', async ({
  page,
}) => {
  await mountDataTable(page, { plainTitle: true })
  const block = await tokenOf(page, 'margin-top', '--space-block')
  const plain = page.locator('[data-plain-title] h1')
  const inHeader = page.locator('main > div:not([data-plain-title]) > h1')
  const header = page.locator('main > div:not([data-plain-title])').first()

  expect(
    await plain.evaluate((node) => getComputedStyle(node).marginBottom),
  ).toBe(block)
  expect(
    await inHeader.evaluate((node) => getComputedStyle(node).marginBottom),
  ).toBe('0px')
  const headerStyle = await header.evaluate((node) => {
    const style = getComputedStyle(node)
    return { margin: style.marginBottom, padding: style.paddingBottom }
  })
  expect(headerStyle.margin).toBe('0px')
  expect(headerStyle.padding).toBe(block)
})
