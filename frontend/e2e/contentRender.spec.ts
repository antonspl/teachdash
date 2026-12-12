import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { contentBuild, mountContent } from './fixtures/mountContent'

// Playwright runs this test in Node. This is the only Node API it needs.
declare const process: { platform: string }

const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 360, height: 800 }

// The policy of web-client R8-S1: these are all its directives.
const POLICY_DIRECTIVES = [
  'default-src',
  'object-src',
  'base-uri',
  'form-action',
  'frame-ancestors',
]

// The value a design token has for one CSS property, as the browser computes it.
async function token(page: Page, property: string, name: string, extra = '') {
  return page.evaluate(
    ([property, name, extra]) => {
      const probe = document.createElement('div')
      probe.style.cssText = extra
      probe.style.setProperty(property, `var(${name})`)
      document.body.append(probe)
      const value = getComputedStyle(probe).getPropertyValue(property)
      probe.remove()
      return value
    },
    [property, name, extra],
  )
}

function root(page: Page) {
  return page.getByTestId('column').locator('> :first-child')
}

async function expectNoViolations(
  page: Page,
  mounted: Awaited<ReturnType<typeof mountContent>>,
) {
  expect(await mounted.violations()).toEqual([])
  expect(mounted.consoleErrors).toEqual([])
  void page
}

async function expectPageNotScrolling(page: Page, width: number) {
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth: window.innerWidth,
    scale: window.visualViewport?.scale ?? 1,
  }))
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth)
  expect(layout.innerWidth).toBe(width)
  expect(layout.clientWidth).toBe(width)
  expect(layout.scale).toBe(1)
}

// The box of a region and of what it holds, when it is scrolled to its end.
async function scrollToEnd(region: Locator, inner: string) {
  return region.evaluate((element, inner) => {
    const before = {
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }
    element.scrollLeft = element.scrollWidth
    const box = element.getBoundingClientRect()
    const content = element.matches(inner)
      ? element
      : [...element.querySelectorAll(inner)].pop()!
    const end = content.getBoundingClientRect()
    return { ...before, regionRight: box.right, contentRight: end.right }
  }, inner)
}

// ---------------------------------------------------------------------------------------
// web-client R8-S2
// ---------------------------------------------------------------------------------------

test('[web-client/R8-S2] Rendered content with formulas works under the unchanged policy', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)

  // given a page with an inline and a display formula, served with the policy of the stack
  const mounted = await mountContent(page, {
    text: String.raw`The ratio $\frac{a}{b}$ is inline.

$$E = mc^2$$`,
  })

  // then the browser reports no policy violation and logs no console error
  await expect(page.locator('.katex')).toHaveCount(2)
  await expectNoViolations(page, mounted)

  // and the formulas are laid out: the fraction line is drawn, the numerator is above
  const line = await page
    .locator('.katex-html .frac-line')
    .first()
    .boundingBox()
  expect(line!.height).toBeGreaterThan(0)
  const numerator = await page
    .locator('.katex-html .mfrac')
    .getByText('a', { exact: true })
    .first()
    .boundingBox()
  const denominator = await page
    .locator('.katex-html .mfrac')
    .getByText('b', { exact: true })
    .first()
    .boundingBox()
  expect(numerator!.y + numerator!.height).toBeLessThanOrEqual(line!.y + 1)
  expect(denominator!.y).toBeGreaterThanOrEqual(line!.y - 1)
  expect(numerator!.y).toBeLessThan(denominator!.y)

  // and the policy has no 'unsafe-inline' and no directive R8-S1's policy did not have
  expect(mounted.policy).not.toContain('unsafe-inline')
  const directives = mounted.policy
    .split(';')
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean)
  for (const directive of directives) {
    expect(POLICY_DIRECTIVES).toContain(directive)
  }
  for (const absent of ['style-src', 'style-src-attr', 'font-src']) {
    expect(directives).not.toContain(absent)
  }
})

// ---------------------------------------------------------------------------------------
// R5: formulas in the layout
// ---------------------------------------------------------------------------------------

test('[web-content-items/R5-S1] An inline formula sits on the line of the text around it', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await mountContent(page, {
    text: String.raw`The root is $x = \frac{-b}{2a}$ here.`,
  })

  const paragraph = root(page).locator('p')
  const formula = paragraph.locator('.katex').first()
  const geometry = await paragraph.evaluate((element) => {
    const rangeOf = (node: Node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getBoundingClientRect()
    }
    const before = rangeOf(element.firstChild!)
    const after = rangeOf(element.lastChild!)
    const formulaBox = element.querySelector('.katex')!.getBoundingClientRect()
    return {
      before: { top: before.top, bottom: before.bottom, right: before.right },
      after: { top: after.top, bottom: after.bottom, left: after.left },
      formula: {
        top: formulaBox.top,
        bottom: formulaBox.bottom,
        left: formulaBox.left,
        right: formulaBox.right,
      },
      paragraph: element.getBoundingClientRect().height,
      before_text: element.firstChild!.textContent,
      after_text: element.lastChild!.textContent,
      display: getComputedStyle(element.querySelector('[data-formula]')!)
        .display,
      shown: [...element.cloneNode(true).childNodes]
        .map((node) =>
          node instanceof Element
            ? ((node.querySelector('.katex-mathml')?.remove(),
              node.textContent) ?? '')
            : node.textContent,
        )
        .join(''),
    }
  })

  // the paragraph holds the text, one formula and the text
  expect(geometry.before_text).toBe('The root is ')
  expect(geometry.after_text).toBe(' here.')
  await expect(paragraph.locator('.katex')).toHaveCount(1)
  await expect(formula.locator('.frac-line')).toHaveCount(1)
  // inline, on the same line: the vertical extents overlap and the order is left to right
  expect(geometry.display).toBe('inline-flex')
  for (const text of [geometry.before, geometry.after]) {
    expect(text.top).toBeLessThan(geometry.formula.bottom)
    expect(text.bottom).toBeGreaterThan(geometry.formula.top)
  }
  expect(geometry.before.right).toBeLessThanOrEqual(geometry.formula.left + 1)
  expect(geometry.formula.right).toBeLessThanOrEqual(geometry.after.left + 1)
  // one line: the paragraph is not taller than the formula plus a line of leading
  expect(geometry.paragraph).toBeLessThan(
    (geometry.formula.bottom - geometry.formula.top) * 1.6,
  )
  // the TeX source is not shown as text
  expect(geometry.shown).not.toContain('\\frac')
  expect(geometry.shown).not.toContain('$')
})

test('[web-content-items/R5-S9] A broken formula is a wavy underlined source in the danger colour, without a title', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await mountContent(page, { sample: 'errors' })

  const nodes = root(page).locator('[data-formula] > span:not(.katex)')
  await expect(nodes).toHaveCount(2)
  const danger = await token(page, 'color', '--color-danger-text')
  for (let index = 0; index < 2; index++) {
    const node = nodes.nth(index)
    const style = await node.evaluate((element) => {
      const computed = getComputedStyle(element)
      return {
        style: computed.textDecorationStyle,
        line: computed.textDecorationLine,
        color: computed.color,
        title: element.closest('[title]') !== null,
      }
    })
    expect(style.style).toBe('wavy')
    expect(style.line).toBe('underline')
    expect(style.color).toBe(danger)
    expect(style.title).toBe(false)
  }
})

test('[web-content-items/R5-S2] A display formula is its own block, centred in the column', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await mountContent(page, {
    text: String.raw`$$E = mc^2$$

Before $$a^2 + b^2 = c^2$$ after`,
  })

  const column = await root(page).boundingBox()
  const displays = root(page).locator('.katex-display')
  await expect(displays).toHaveCount(2)
  for (let index = 0; index < 2; index++) {
    const formula = await displays
      .nth(index)
      .locator('.katex')
      .first()
      .boundingBox()
    // its centre is the centre of the column
    expect(
      Math.abs(
        formula!.x + formula!.width / 2 - (column!.x + column!.width / 2),
      ),
    ).toBeLessThan(2)
  }

  // the text before and after it are in separate blocks, above and below
  const second = await displays.nth(1).locator('.katex').first().boundingBox()
  const block = parseFloat(await token(page, 'margin-top', '--space-block'))
  expect(block).toBeGreaterThan(0)
  const around = await root(page)
    .locator('p')
    .last()
    .evaluate((paragraph) => {
      const rangeOf = (node: Node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        const box = range.getBoundingClientRect()
        return { top: box.top, bottom: box.bottom, text: node.textContent }
      }
      return {
        before: rangeOf(paragraph.firstChild!),
        after: rangeOf(paragraph.lastChild!),
      }
    })
  expect(around.before.text).toBe('Before ')
  expect(around.after.text).toBe(' after')
  // with at least the block space between the text and the formula's ink (the region's own
  // padding and the font's leading come on top, so the font does not decide the result)
  expect(second!.y - around.before.bottom).toBeGreaterThanOrEqual(block - 1)
  expect(
    around.after.top - (second!.y + second!.height),
  ).toBeGreaterThanOrEqual(block - 1)
  // and no dollar sign is shown
  expect(
    await root(page).evaluate((element) => {
      const copy = element.cloneNode(true) as HTMLElement
      copy.querySelectorAll('.katex-mathml').forEach((node) => node.remove())
      return copy.textContent
    }),
  ).not.toContain('$')
})

// The matrix of positions and contexts of a display formula, one test per row, measured the
// same way. The reference is a formula alone in a top-level paragraph between two
// paragraphs: its text-to-ink gap above and below. Every other row must give the same gaps
// (within 1px) between a block of text and a formula, and `--space-block` between two
// formula-only paragraphs, whatever the position (alone, first, last, in the middle, two in
// a row, in emphasis or a link) and the context (top level, loose or tight list item, block
// quote, heading, the start and the end of the text, the middle of it). The root's box
// starts on the content edge of the page and ends where the next element starts (a margin
// that collapses through the root moves the root's own box, so the root is not measured
// against its own children), the ink is inside the group, and the focus ring of each group
// is shown, is not clipped by an ancestor and covers no text beside it.

async function measure(page: Page, text: string) {
  await mountContent(page, { text })
  const result = await root(page).evaluate((element) => {
    const host = document.querySelector('main')!
    const style = getComputedStyle(host)
    const column = document.querySelector('[data-testid="column"]')!
    const after = document.createElement('div')
    column.after(after)
    const box = element.getBoundingClientRect()
    const edge = {
      top:
        box.top -
        (host.getBoundingClientRect().top + parseFloat(style.paddingTop)),
      bottom: after.getBoundingClientRect().top - box.bottom,
    }
    after.remove()
    // text blocks and display formulas, top to bottom
    const items: {
      kind: 'text' | 'ink'
      top: number
      bottom: number
      left: number
      right: number
    }[] = []
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!
      if (
        parent.closest('[data-formula], [class*="visuallyHidden"]') ||
        !node.textContent!.trim()
      ) {
        continue
      }
      const range = document.createRange()
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect()
      items.push({
        kind: 'text',
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
      })
    }
    // a formula group (a link around a display formula is dropped, so each has its own)
    const groups = [...element.querySelectorAll<HTMLElement>('[role="group"]')]
    let clipped = false
    let ringOutside = false
    let ringMissing = false
    const rings: {
      top: number
      bottom: number
      left: number
      right: number
    }[] = []
    for (const group of groups) {
      const ink = group.querySelector('.katex')!.getBoundingClientRect()
      const region = group.getBoundingClientRect()
      items.push({
        kind: 'ink',
        top: ink.top,
        bottom: ink.bottom,
        left: ink.left,
        right: ink.right,
      })
      if (
        ink.top < region.top - 0.5 ||
        ink.bottom > region.bottom + 0.5 ||
        group.scrollHeight > group.clientHeight
      ) {
        clipped = true
      }
      // nothing between the group and the page clips its ring
      for (
        let up: HTMLElement | null = group.parentElement;
        up && up !== host;
        up = up.parentElement
      ) {
        if (getComputedStyle(up).overflow !== 'visible') ringOutside = true
      }
      // the ring of the focused group: its width and offset come from the focus style
      group.focus({ preventScroll: true })
      const focused = getComputedStyle(group)
      if (document.activeElement !== group || focused.outlineStyle === 'none') {
        ringMissing = true
      }
      const ring =
        parseFloat(focused.outlineWidth) + parseFloat(focused.outlineOffset)
      rings.push({
        top: region.top - ring,
        bottom: region.bottom + ring,
        left: region.left - ring,
        right: region.right + ring,
      })
      group.blur()
    }
    // The ring covers no text beside the formula. The box of a text is the font's content
    // area, which holds every glyph, descenders and the marks of Ё and Й too, so the ring
    // must stay out of the box itself, without a margin.
    for (const ring of rings) {
      for (const item of items) {
        if (
          item.kind === 'text' &&
          item.top < ring.bottom &&
          item.bottom > ring.top &&
          item.left < ring.right &&
          item.right > ring.left
        ) {
          ringOutside = true
        }
      }
    }
    items.sort((x, y) => x.top - y.top)
    return {
      ...edge,
      items,
      clipped,
      ringOutside,
      ringMissing,
      inkTop:
        Math.min(...items.filter((i) => i.kind === 'ink').map((i) => i.top)) -
        box.top,
      inkBottom:
        box.bottom -
        Math.max(...items.filter((i) => i.kind === 'ink').map((i) => i.bottom)),
    }
  })
  return result
}

type Row = {
  name: string
  text: string
  pairs: string[]
  items?: boolean
  // indexes of the pairs that cross from one list item to the next
  across?: number[]
  // the gaps to the text belong to the heading's own rhythm: only the edges are compared
  edgesOnly?: boolean
}

const MATRIX: Row[] = [
  // top level
  {
    name: 'first with text after, mid-text',
    text: 'Intro\n\n$$a$$ after',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'last with text before, mid-text',
    text: 'before $$b$$\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'in the middle of text',
    text: 'Before $$a$$ after',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'in the middle of a line, mid-text',
    text: 'Intro\n\nBefore $$a$$ after\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'two formula-only paragraphs in a row',
    text: 'Intro\n\n$$a$$\n\n$$b$$\n\nNext',
    pairs: ['text-ink', 'ink-ink', 'ink-text'],
  },
  // the root edges
  {
    name: 'alone at both edges',
    text: '$$a$$\n\nBetween\n\n$$b$$',
    pairs: ['ink-text', 'text-ink'],
  },
  {
    name: 'first at the start',
    text: '$$a$$ after\n\nNext',
    pairs: ['ink-text'],
  },
  {
    name: 'last at the end',
    text: 'Intro\n\nbefore $$b$$',
    pairs: ['text-ink'],
  },
  {
    name: 'first at the start, with text',
    text: '$$a$$ after',
    pairs: ['ink-text'],
  },
  {
    name: 'last at the end, with text',
    text: 'before $$b$$',
    pairs: ['text-ink'],
  },
  {
    name: 'first and last at the edges',
    text: '$$a$$ after\n\nBetween\n\nbefore $$b$$',
    pairs: ['ink-text', 'text-ink'],
  },
  {
    name: 'two in a row at the start',
    text: '$$a$$\n\n$$b$$\n\nNext',
    pairs: ['ink-ink', 'ink-text'],
  },
  {
    name: 'two in a row at the end',
    text: 'Intro\n\n$$a$$\n\n$$b$$',
    pairs: ['text-ink', 'ink-ink'],
  },
  // a loose list item
  {
    name: 'list: alone, mid-text',
    text: 'Intro\n\n- one\n\n  $$a$$\n\n  two\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'list: first with text after, mid-text',
    text: 'Intro\n\n- one\n\n  $$a$$ after\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'list: last with text before, mid-text',
    text: 'Intro\n\n- before $$b$$\n\n  two\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'list: two in a row',
    text: 'Intro\n\n- one\n\n  $$a$$\n\n  $$b$$\n\n  two',
    pairs: ['text-ink', 'ink-ink', 'ink-text'],
  },
  {
    name: 'list: alone at both edges',
    text: '- $$a$$\n\n- $$b$$',
    pairs: ['ink-ink'],
    items: true,
  },
  {
    name: 'list: first at the start',
    text: '- $$a$$ after\n\n- next',
    pairs: ['ink-text'],
  },
  {
    name: 'list: last at the end',
    text: '- one\n\n- before $$b$$',
    pairs: ['text-ink'],
  },
  // a block quote
  {
    name: 'quote: alone, mid-text',
    text: 'Intro\n\n> one\n>\n> $$a$$\n>\n> two\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'quote: first with text after, mid-text',
    text: 'Intro\n\n> $$a$$ after\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'quote: last with text before, mid-text',
    text: 'Intro\n\n> before $$b$$\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'quote: two in a row',
    text: '> one\n>\n> $$a$$\n>\n> $$b$$\n>\n> two',
    pairs: ['text-ink', 'ink-ink', 'ink-text'],
  },
  {
    name: 'quote: alone at both edges',
    text: '> $$a$$\n\nBetween\n\n> $$b$$',
    pairs: ['ink-text', 'text-ink'],
  },
  {
    name: 'quote: first at the start',
    text: '> $$a$$ after',
    pairs: ['ink-text'],
  },
  {
    name: 'quote: last at the end',
    text: 'Intro\n\n> before $$b$$',
    pairs: ['text-ink'],
  },
  // nested
  {
    name: 'list in a quote at both edges',
    text: '> - $$a$$\n>\n> - $$b$$',
    pairs: ['ink-ink'],
    items: true,
  },
  {
    name: 'quote in a list at both edges',
    text: '- > $$a$$\n\n  > $$b$$',
    pairs: ['ink-ink'],
  },
  {
    name: 'quote in a list, first with text',
    text: '- > $$a$$ after',
    pairs: ['ink-text'],
  },
  {
    name: 'list in a quote, last with text',
    text: '> - one\n>\n> - before $$b$$',
    pairs: ['text-ink'],
  },
  // a tight list: no paragraph inside the item, the formula group is the item's child
  {
    name: 'tight, one item: alone',
    text: '- $$a$$',
    pairs: [],
  },
  {
    name: 'tight, one item: first with text after',
    text: '- $$a$$ after',
    pairs: ['ink-text'],
  },
  {
    name: 'tight, one item: last with text before',
    text: '- before $$b$$',
    pairs: ['text-ink'],
  },
  {
    name: 'tight, one item: in the middle',
    text: '- before $$a$$ after',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'tight, one item: mid-text',
    text: 'Intro\n\n- $$a$$ after\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'tight, one item: last, mid-text',
    text: 'Intro\n\n- before $$b$$\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'tight, several items: alone in the middle one',
    text: '- one\n- $$a$$\n- two',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'tight, several items: first with text after, at the start',
    text: '- $$a$$ after\n- two',
    pairs: ['ink-text'],
  },
  {
    name: 'tight, several items: last with text before, at the end',
    text: '- one\n- before $$b$$',
    pairs: ['text-ink'],
  },
  {
    name: 'tight, several items: in the middle of the middle one',
    text: '- one\n- before $$a$$ after\n- two',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'tight, several items: first with text after, in the middle one',
    text: '- one\n- $$a$$ after\n- two',
    pairs: ['text-ink', 'ink-text'],
    across: [0],
  },
  {
    name: 'tight, several items: last with text before, in the middle one',
    text: '- one\n- before $$b$$\n- two',
    pairs: ['text-ink', 'ink-text'],
    across: [1],
  },
  {
    name: 'tight, several items: alone at the start',
    text: '- $$a$$\n- two',
    pairs: ['ink-text'],
    across: [0],
  },
  {
    name: 'tight, several items: alone at the end',
    text: '- one\n- $$a$$',
    pairs: ['text-ink'],
    across: [0],
  },
  {
    name: 'tight, numbered, several items: alone in the middle one',
    text: '1. one\n2. $$a$$\n3. two',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'tight, in a quote: alone',
    text: '> - $$a$$',
    pairs: [],
  },
  {
    name: 'tight, in a quote: first with text after',
    text: '> - $$a$$ after',
    pairs: ['ink-text'],
  },
  {
    name: 'tight, in a quote: last with text before',
    text: '> - before $$b$$',
    pairs: ['text-ink'],
  },
  {
    name: 'tight, in a quote: in the middle',
    text: '> - before $$a$$ after',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'tight, in a quote, several items: alone in the middle one',
    text: 'Intro\n\n> - one\n> - $$a$$\n> - two\n\nNext',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'tight, in a quote, several items: first and last at the edges',
    text: '> - $$a$$ after\n> - before $$b$$',
    pairs: ['ink-text', 'text-ink'],
  },
  // a display formula in emphasis or a link is alone or first or last all the same
  {
    name: 'strong: alone at both edges',
    text: '**$$a$$**',
    pairs: [],
  },
  {
    name: 'strong: alone, mid-text',
    text: 'Intro\n\n**$$a$$**\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'emphasis: alone, mid-text',
    text: 'Intro\n\n*$$a$$*\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'strong in emphasis: alone, mid-text',
    text: 'Intro\n\n***$$a$$***\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'dropped link: alone at both edges',
    text: '[$$a$$](https://x)',
    pairs: [],
  },
  {
    name: 'dropped link: alone, mid-text',
    text: 'Intro\n\n[$$a$$](https://x)\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'strong: first with text after',
    text: 'Intro\n\n**$$a$$** after\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'strong: last with text before',
    text: 'Intro\n\nbefore **$$b$$**\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'dropped link: first with text after, at the start',
    text: '[$$a$$](https://x) after',
    pairs: ['ink-text'],
  },
  {
    name: 'strong: two in a row',
    text: 'Intro\n\n**$$a$$**\n\n[$$b$$](https://x)\n\nNext',
    pairs: ['text-ink', 'ink-ink', 'ink-text'],
  },
  {
    name: 'strong in a loose list item: alone',
    text: 'Intro\n\n- one\n\n  **$$a$$**\n\n  two\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'strong in a quote: alone',
    text: 'Intro\n\n> **$$a$$**\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'strong in a quote: alone at both edges',
    text: '> **$$a$$**',
    pairs: [],
  },
  {
    name: 'strong in a tight list item: alone',
    text: '- **$$a$$**',
    pairs: [],
  },
  {
    name: 'strong in a tight list: alone in the middle one',
    text: '- one\n- **$$a$$**\n- two',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'dropped link in a tight list: first with text after',
    text: '- [$$a$$](https://x) after\n- two',
    pairs: ['ink-text'],
  },
  // neighbouring items with descenders and Ё/Й marks: the ring stays out of their text boxes
  {
    name: 'tight, descenders and Ё around: alone in the middle one',
    text: '1. gypsy jug\n2. $$a$$\n3. Ёлка Йод',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'loose, descenders and Ё around: alone in the middle one',
    text: '- gypsy jug\n\n- $$a$$\n\n- Ёлка Йод',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'tight, descenders and Ё around: strong in the middle one',
    text: '- gypsy jug\n- **$$a$$**\n- Ёлка Йод',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'tight, descenders and Ё around: dropped link in the middle one',
    text: '- gypsy jug\n- [$$a$$](https://x)\n- Ёлка Йод',
    pairs: ['text-ink', 'ink-text'],
    across: [0, 1],
  },
  {
    name: 'tight, descenders and Ё around: first with text after',
    text: '- gypsy jug\n- $$a$$ after\n- Ёлка Йод',
    pairs: ['text-ink', 'ink-text'],
    across: [0],
  },
  {
    name: 'tight, descenders and Ё around: last with text before',
    text: '- gypsy jug\n- before $$b$$\n- Ёлка Йод',
    pairs: ['text-ink', 'ink-text'],
    across: [1],
  },
  {
    name: 'nested list, descenders and Ё around: alone in the nested item',
    text: '- gypsy jug\n  - $$a$$\n- Ёлка Йод',
    pairs: ['text-ink', 'ink-text'],
    // the nested list has its own gap to the text above; the ring check is what counts
    edgesOnly: true,
  },
  // an image with no text to show is no content
  {
    name: 'empty image after: alone',
    text: 'Intro\n\n$$a$$ ![](x)\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  {
    name: 'empty image before: alone',
    text: 'Intro\n\n![](x) $$a$$\n\nNext',
    pairs: ['text-ink', 'ink-text'],
  },
  // a heading keeps its own rhythm; only its edges are asserted
  {
    name: 'heading: alone at both edges',
    text: '# $$a$$',
    pairs: [],
    edgesOnly: true,
  },
  {
    name: 'heading: at the start',
    text: '# $$a$$\n\nNext',
    pairs: ['ink-text'],
    edgesOnly: true,
  },
  {
    name: 'heading: at the end',
    text: 'Intro\n\n## $$a$$',
    pairs: ['text-ink'],
    edgesOnly: true,
  },
  {
    name: 'heading: with text on both sides',
    text: '### before $$a$$ after',
    pairs: ['text-ink', 'ink-text'],
    edgesOnly: true,
  },
  {
    name: 'heading: in strong, alone at both edges',
    text: '# **$$a$$**',
    pairs: [],
    edgesOnly: true,
  },
]
type Measured = Awaited<ReturnType<typeof measure>>

function gapsOf(items: Measured['items']) {
  return items.slice(1).map((item, index) => ({
    pair: `${items[index].kind}-${item.kind}`,
    gap: item.top - items[index].bottom,
  }))
}

// The reference gaps are the same for every row of a worker (one viewport), so the first
// row measures them and the rest reuse them.
let references:
  | Promise<{
      block: number
      adjacent: number
      above: number
      below: number
      acrossAbove: number
      acrossBelow: number
    }>
  | undefined

function referencesOf(page: Page) {
  references ??= (async () => {
    const reference = gapsOf(
      (await measure(page, 'Intro\n\n$$a$$\n\nNext')).items,
    )
    const block = parseFloat(await token(page, 'margin-top', '--space-block'))
    const adjacent = parseFloat(
      await token(page, 'margin-top', '--space-adjacent'),
    )
    expect(reference.map((gap) => gap.pair)).toEqual(['text-ink', 'ink-text'])
    const [above, below] = reference.map((gap) => gap.gap)
    // the gap is the block space and the font's own leading, not more
    expect(above).toBeGreaterThanOrEqual(block - 1)
    expect(above).toBeLessThan(block + 8)
    expect(below).toBeGreaterThanOrEqual(block - 1)
    expect(below).toBeLessThan(block + 8)
    // the same formula in a loose list item, next to the text of the neighbouring item: the
    // gaps a tight list must give across items too
    const loose = gapsOf(
      (await measure(page, '- one\n\n- $$a$$\n\n- two')).items,
    ).filter((gap) => gap.pair !== 'text-text')
    expect(loose.map((gap) => gap.pair)).toEqual(['text-ink', 'ink-text'])
    return {
      block,
      adjacent,
      above,
      below,
      acrossAbove: loose[0].gap,
      acrossBelow: loose[1].gap,
    }
  })()
  references.catch(() => {
    references = undefined
  })
  return references
}

for (const { name, text, pairs, items, across, edgesOnly } of MATRIX) {
  test(`[web-content-items/R5-S2] A display formula keeps its spacing: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    const { block, adjacent, above, below, acrossAbove, acrossBelow } =
      await referencesOf(page)
    const result = await measure(page, text)
    const label = JSON.stringify(text)
    const gaps = gapsOf(result.items).filter((gap) => gap.pair !== 'text-text')
    expect(
      gaps.map((gap) => gap.pair),
      label,
    ).toEqual(pairs)
    for (const [index, { pair, gap }] of edgesOnly ? [] : gaps.entries()) {
      const crossing = across?.includes(index) ?? false
      const expected =
        pair === 'text-ink'
          ? crossing
            ? acrossAbove
            : above
          : pair === 'ink-text'
            ? crossing
              ? acrossBelow
              : below
            : undefined
      if (expected === undefined) {
        // two formula-only blocks: the block space from ink to ink, or, between two items,
        // the list's own gap and the room for the ring on each side
        const space = items ? adjacent * 3 : block
        expect(gap, label).toBeGreaterThanOrEqual(space - 1)
        expect(gap, label).toBeLessThanOrEqual(space + 1)
      } else {
        expect(Math.abs(gap - expected), label).toBeLessThanOrEqual(1)
      }
    }
    // no margin escapes the root
    expect(result.top, label).toBe(0)
    expect(result.bottom, label).toBe(0)
    // the ink is inside the box of the text, the group does not clip it, the ring is whole
    expect(result.inkTop, label).toBeGreaterThanOrEqual(-0.5)
    expect(result.inkBottom, label).toBeGreaterThanOrEqual(-0.5)
    expect(result.clipped, label).toBe(false)
    expect(result.ringMissing, label).toBe(false)
    expect(result.ringOutside, label).toBe(false)
  })
}

test('[web-content-items/R4-S16] A link whose label holds a display formula is shown as its label, and the formula keeps its group', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await mountContent(page, {
    text: 'Before.\n\n[$$\\frac{a}{b}$$](https://example.com)\n\nAfter.',
    width: 'narrow',
  })
  await expect(root(page).getByRole('link')).toHaveCount(0)
  const group = root(page).getByRole('group')
  await expect(group).toHaveCount(1)
  await expect(group).toHaveAttribute('tabindex', '0')
  await group.focus()
  await expect(group).toBeFocused()
  await expect(group).toHaveCSS('outline-style', 'solid')
  expect(
    await group.evaluate((element) => {
      const ink = element.querySelector('.katex')!.getBoundingClientRect()
      const box = element.getBoundingClientRect()
      return ink.top >= box.top - 0.5 && ink.bottom <= box.bottom + 0.5
    }),
  ).toBe(true)
  await mountContent(page, {
    text: 'See [the proof $$a$$ here](https://example.com).',
    width: 'narrow',
  })
  await expect(root(page).getByRole('link')).toHaveCount(0)
  await expect(root(page).getByRole('group')).toHaveCount(1)
  await expect(root(page).locator('p')).toContainText('the proof')
  await expect(root(page).locator('p')).toContainText('here')
})

test('[web-content-items/R6-S3] The group of a display formula that was in a link is reached by Tab and scrolls with the arrow keys', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize(PHONE)
  await mountContent(page, {
    text: `[$$${'x+'.repeat(120)}x$$](https://example.com)`,
  })
  const tab =
    browserName === 'webkit' && process.platform === 'darwin'
      ? 'Alt+Tab'
      : 'Tab'
  const group = root(page).getByRole('group')
  await expect(group).toHaveCount(1)
  await page.keyboard.press(tab)
  await expect(group).toBeFocused()
  expect(
    await group.evaluate(
      (element) => element.scrollWidth > element.clientWidth,
    ),
  ).toBe(true)
  await expect
    .poll(async () => {
      await page.keyboard.press('ArrowRight')
      return group.evaluate((element) => element.scrollLeft)
    })
    .toBeGreaterThan(0)
})

test('[web-content-items/R5-S2] A paragraph with a display formula keeps text-wrap pretty unless the formula is wrapped in emphasis', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  const wrap = async (text: string) => {
    await mountContent(page, { text })
    return root(page)
      .locator('p')
      .first()
      .evaluate((p) => ({
        wrap:
          getComputedStyle(p).textWrapMode +
          '/' +
          getComputedStyle(p).textWrapStyle,
        flow: getComputedStyle(p).display,
      }))
  }
  const supported = await page.evaluate(() =>
    CSS.supports('text-wrap', 'pretty'),
  )
  const plain = await wrap('Before $$a$$ after the formula.')
  expect(plain.flow).toBe('flow-root')
  if (supported) expect(plain.wrap).toBe('wrap/pretty')
  for (const text of ['**$$a$$**', '*$$a$$*', 'x **$$a$$** y']) {
    const wrapped = await wrap(text)
    expect(wrapped.flow, text).toBe('flow-root')
    expect(wrapped.wrap, text).toBe('wrap/auto')
  }
})

test('[web-content-items/R5-S2] A tight list item that holds a formula is still a list item', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  // an item that holds its formula as a block formatting context keeps its marker
  await mountContent(page, { text: '- before $$b$$\n- two' })
  const marker = await root(page)
    .locator('li')
    .first()
    .evaluate((item) => ({
      display: getComputedStyle(item).display,
      type: getComputedStyle(item).listStyleType,
    }))
  expect(marker.display).toContain('list-item')
  expect(marker.type).toBe('disc')
})

test('[web-content-items/R5-S8] A huge rule or space is limited to 10em and does not widen the page', async ({
  page,
}) => {
  await page.setViewportSize(PHONE)
  await mountContent(page, {
    text: String.raw`$\rule{1000em}{1em}$

$\hspace{1000em}x$`,
  })

  const sizes = await root(page)
    .locator('[data-formula]')
    .evaluateAll((wrappers) =>
      wrappers.map((wrapper) => {
        const formula = wrapper.querySelector('.katex')!
        const fontSize = parseFloat(getComputedStyle(formula).fontSize)
        const html = formula
          .querySelector('.katex-html')!
          .getBoundingClientRect()
        const rule = formula
          .querySelector('.katex-rule')
          ?.getBoundingClientRect()
        // the space is the distance from the formula's start to the glyph after it
        const glyph = [...formula.querySelectorAll('.katex-html .mord')]
          .pop()
          ?.getBoundingClientRect()
        return {
          fontSize,
          rule: rule ? rule.width / fontSize : undefined,
          space: glyph ? (glyph.left - html.left) / fontSize : undefined,
        }
      }),
    )
  expect(sizes).toHaveLength(2)
  expect(sizes[0].rule).toBeGreaterThan(0)
  expect(sizes[0].rule).toBeLessThanOrEqual(10.01)
  expect(sizes[1].space).toBeGreaterThan(0)
  expect(sizes[1].space).toBeLessThanOrEqual(10.01)
  await expectPageNotScrolling(page, PHONE.width)
})

test('[web-content-items/R5-S11] Cyrillic words inside a formula use the body font', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  const mounted = await mountContent(page, {
    lang: 'ru',
    text: String.raw`$v = \frac{\text{путь}}{\text{время}}$`,
  })

  const words = root(page).locator('.katex-html .text')
  await expect(words).toHaveCount(2)
  await expect(words).toHaveText(['время', 'путь'])
  await expect(root(page).locator('[class*="formulaError"]')).toHaveCount(0)
  const body = await token(page, 'font-family', '--font-body')
  for (const index of [0, 1]) {
    await expect(words.nth(index)).toHaveCSS('font-family', body)
  }
  await expectNoViolations(page, mounted)
})

test('[web-content-items/R5-S12] KaTeX comes from the application build and every request is same-origin', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)

  // the build holds the KaTeX code, the style sheet and the fonts
  const build = await contentBuild()
  expect(build.script).toContain('katex')
  expect(build.css).toContain('.katex')
  const fonts = [...build.assets.keys()].filter((path) => /KaTeX_/.test(path))
  expect(fonts.length).toBeGreaterThan(0)

  // the page loads them from its own origin and from nowhere else
  const mounted = await mountContent(page, {
    text: String.raw`An inline $\frac{a}{b}$ and a display formula:

$$\sum_{i=1}^{n} i$$`,
  })
  const origin = new URL(page.url()).origin
  expect(mounted.requests.length).toBeGreaterThan(0)
  for (const url of mounted.requests) {
    expect(new URL(url).origin, url).toBe(origin)
  }
  expect(
    mounted.requests.filter((url) => /KaTeX_/.test(url)).length,
  ).toBeGreaterThan(0)
})

test('[web-content-items/R5-S13] A formula of 990 nested brace pairs renders within one second', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  // The single `innerHTML` point of the renderer is set just before the formulas are drawn,
  // in the same task; the first mutation callback runs after that task.
  await page.addInitScript(() => {
    const target = window as unknown as { __start?: number; __end?: number }
    const descriptor = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'innerHTML',
    )!
    Object.defineProperty(Element.prototype, 'innerHTML', {
      ...descriptor,
      set(value: string) {
        if (target.__start === undefined && value.includes('data-formula')) {
          target.__start = performance.now()
          new MutationObserver((_records, observer) => {
            target.__end = performance.now()
            observer.disconnect()
          }).observe(document, { subtree: true, childList: true })
        }
        descriptor.set!.call(this, value)
      },
    })
  })
  const deep = `${'{'.repeat(990)}x${'}'.repeat(990)}`
  const mounted = await mountContent(page, { text: `Before $${deep}$ after` })

  // as a drawn formula or as the error node, and the page did not break
  await expect(root(page)).toContainText('Before')
  await expect(root(page)).toContainText('after')
  expect(mounted.consoleErrors).toEqual([])
  const elapsed = await page.evaluate(() => {
    const target = window as unknown as { __start?: number; __end?: number }
    return target.__start === undefined || target.__end === undefined
      ? undefined
      : target.__end - target.__start
  })
  expect(elapsed).toBeDefined()
  test
    .info()
    .annotations.push({ type: 'elapsed ms', description: String(elapsed) })
  expect(elapsed!).toBeLessThan(1000)
})

test('[web-content-items/R5-S7] [web-content-items/R5-S15] Recursive macros and formulas at the cap draw within one second', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await page.addInitScript(() => {
    const target = window as unknown as { __start?: number; __end?: number }
    const descriptor = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'innerHTML',
    )!
    Object.defineProperty(Element.prototype, 'innerHTML', {
      ...descriptor,
      set(value: string) {
        if (target.__start === undefined && value.includes('data-formula')) {
          target.__start = performance.now()
          new MutationObserver((_records, observer) => {
            target.__end = performance.now()
            observer.disconnect()
          }).observe(document, { subtree: true, childList: true })
        }
        descriptor.set!.call(this, value)
      },
    })
  })
  const at = 'x'.repeat(2000)
  const mounted = await mountContent(page, {
    text: String.raw`$\def\a{\a\a}\a$

$\def\a{\a}\a$

e $${at}$ f

$$${at}$$

after`,
  })
  await expect(root(page)).toContainText('after')
  expect(mounted.consoleErrors).toEqual([])
  const elapsed = await page.evaluate(() => {
    const target = window as unknown as { __start?: number; __end?: number }
    return target.__start === undefined || target.__end === undefined
      ? undefined
      : target.__end - target.__start
  })
  expect(elapsed).toBeDefined()
  expect(elapsed!).toBeLessThan(1000)
})

// ---------------------------------------------------------------------------------------
// R4: links, empty text, table alignment
// ---------------------------------------------------------------------------------------

for (const [uiLang, bundle] of [
  ['en', en],
  ['ru', ru],
] as const) {
  test(`[web-content-items/R4-S5] An http or https link opens in a new tab, says so and is accent coloured and underlined (${uiLang})`, async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    const mounted = await mountContent(page, {
      lang: uiLang,
      content: 'en',
      text: '[the page](https://example.com/a?b=1)\n\n[plain](http://example.com)',
    })

    const hint = bundle.content.opensInNewTab
    const accent = await token(page, 'color', '--color-accent')
    for (const [label, href] of [
      ['the page', 'https://example.com/a?b=1'],
      ['plain', 'http://example.com'],
    ]) {
      // the accessible name is the label, a space and the hint, as the browser computes it
      const link = root(page).getByRole('link', {
        name: `${label} ${hint}`,
        exact: true,
      })
      await expect(link).toHaveCount(1)
      await expect(link).toHaveAttribute('href', href)
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      // the added words are not visible, and the span carries the UI language
      const span = link.locator('span')
      await expect(span).toHaveAttribute('lang', uiLang)
      const box = await span.boundingBox()
      expect(box!.width).toBeLessThanOrEqual(1)
      expect(box!.height).toBeLessThanOrEqual(1)
      // accent coloured and underlined at rest
      await expect(link).toHaveCSS('color', accent)
      await expect(link).toHaveCSS('text-decoration-line', 'underline')
    }

    // a visited link has the same colour: the rule is in the style sheet (a computed style
    // never reveals :visited, by design)
    const visited = await page.evaluate(() =>
      [...document.styleSheets]
        .flatMap((sheet) => [...sheet.cssRules])
        .filter(
          (rule): rule is CSSStyleRule =>
            rule instanceof CSSStyleRule &&
            rule.selectorText.includes(':visited'),
        )
        .map((rule) => rule.style.getPropertyValue('color')),
    )
    expect(visited).toEqual(['var(--color-accent)'])
    await expectNoViolations(page, mounted)
  })
}

test('[web-content-items/R4-S10] Empty text renders nothing and has no height', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await mountContent(page, { sample: 'empty' })
  const slot = page.getByTestId('slot')
  const content = slot.locator('> div')
  await expect(content).toHaveCount(1)
  expect(await content.evaluate((element) => element.childNodes.length)).toBe(0)
  expect(
    await content.evaluate((element) => element.getBoundingClientRect().height),
  ).toBe(0)
  await expect(slot).toContainText('Before the text')
  await expect(slot).toContainText('After the text')

  // a text of spaces and line breaks, and a text that gives no output
  for (const text of ['  \n\n   \n', '[ref]: https://example.com']) {
    await page.goto('about:blank')
    await mountContent(page, { text })
    const result = await root(page).evaluate((element) => ({
      children: element.childNodes.length,
      height: element.getBoundingClientRect().height,
    }))
    expect(result).toEqual({ children: 0, height: 0 })
  }
})

test('[web-content-items/R4-S14] Table alignment classes align the cells under the policy', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  const mounted = await mountContent(page, {
    text: '| A | B | C | D |\n|:--|--:|:-:|--|\n| 1 | 2 | 3 | 4 |',
  })

  await expect(root(page).locator('[style]')).toHaveCount(0)
  for (const row of ['th', 'td']) {
    const cells = root(page).locator(row)
    await expect(cells).toHaveCount(4)
    await expect(cells.nth(0)).toHaveCSS('text-align', 'start')
    await expect(cells.nth(1)).toHaveCSS('text-align', 'end')
    await expect(cells.nth(2)).toHaveCSS('text-align', 'center')
    await expect(cells.nth(3)).toHaveCSS('text-align', 'start')
  }
  // the text of the end cell touches the end padding, the centred one is in the middle
  const placed = await root(page)
    .locator('td')
    .evaluateAll((cells) =>
      cells.map((cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell)
        const text = range.getBoundingClientRect()
        const box = cell.getBoundingClientRect()
        return { left: text.left - box.left, right: box.right - text.right }
      }),
    )
  expect(placed[0].left).toBeLessThan(placed[0].right)
  expect(placed[1].right).toBeLessThan(placed[1].left)
  expect(Math.abs(placed[2].left - placed[2].right)).toBeLessThan(2)
  await expectNoViolations(page, mounted)
})

// ---------------------------------------------------------------------------------------
// R6: the look
// ---------------------------------------------------------------------------------------

test('[web-content-items/R6-S1] Prose uses the reading typography', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await mountContent(page)

  const reading = await token(page, 'font-size', '--text-reading')
  const large = await token(page, 'font-size', '--text-large')
  const lineHeight = await token(
    page,
    'line-height',
    '--line-height-reading',
    'font-size: var(--text-reading)',
  )
  const paragraph = root(page).locator('p').first()
  await expect(paragraph).toHaveCSS('font-size', reading)
  await expect(paragraph).toHaveCSS('line-height', lineHeight)
  await expect(paragraph).toHaveCSS('text-align', 'start')
  const width = await root(page).evaluate(
    (element) => element.getBoundingClientRect().width,
  )
  const readingWidth = parseFloat(await token(page, 'width', '--reading-width'))
  expect(width).toBeLessThanOrEqual(readingWidth + 0.5)

  // headings: Markdown level 1 and 2 are large, 3 to 6 are reading size, all weight 600
  const headings = root(page).locator('h2, h3, h4, h5, h6')
  const found = await headings.evaluateAll((elements) =>
    elements.map((element) => ({
      text: element.textContent,
      size: getComputedStyle(element).fontSize,
      weight: getComputedStyle(element).fontWeight,
    })),
  )
  expect(found.length).toBeGreaterThanOrEqual(3)
  for (const heading of found) {
    expect(heading.weight).toBe('600')
    expect(heading.size).toBe(
      heading.text === 'Fractions and ratios' ? large : reading,
    )
  }

  // the link is underlined
  await expect(root(page).getByRole('link').first()).toHaveCSS(
    'text-decoration-line',
    'underline',
  )

  // the block quote has a rule on its start side in the tree guide colour, no accent bar
  const guide = await token(page, 'color', '--color-tree-guide')
  const accent = await token(page, 'color', '--color-accent')
  const quote = root(page).locator('blockquote')
  await expect(quote).toHaveCSS('border-left-color', guide)
  await expect(quote).not.toHaveCSS('border-left-color', accent)
  expect(
    await quote.evaluate((element) => {
      const style = getComputedStyle(element)
      return [
        style.borderLeftWidth,
        style.borderRightWidth,
        style.borderTopWidth,
        style.borderBottomWidth,
      ]
    }),
  ).toEqual(['2px', '0px', '0px', '0px'])
})

test('[web-content-items/R6-S2] Code uses the body font, the sunken fill, a divider edge and the page radius', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  await mountContent(page, { sample: 'maths' })

  const body = await token(page, 'font-family', '--font-body')
  const fill = await token(page, 'color', '--color-surface-sunken')
  const edge = await token(page, 'color', '--color-divider')
  const radius = await token(page, 'border-radius', '--radius')
  const inline = root(page).locator('p code')
  const block = root(page).locator('pre')
  const blockBox = block.locator('xpath=..')
  for (const [element, box] of [
    [inline, inline],
    [block, blockBox],
  ] as const) {
    await expect(element).toHaveCSS('font-family', body)
    await expect(box).toHaveCSS('background-color', fill)
    await expect(box).toHaveCSS('border-top-color', edge)
    await expect(box).toHaveCSS('border-top-width', '1px')
    await expect(box).toHaveCSS('border-top-left-radius', radius)
  }

  // the block keeps its line breaks and spaces and does not wrap: four lines, one box each
  await expect(block).toHaveCSS('white-space', 'pre')
  const lines = await block.evaluate((element) => {
    const style = getComputedStyle(element)
    const content =
      element.getBoundingClientRect().height -
      parseFloat(style.paddingTop) -
      parseFloat(style.paddingBottom)
    return {
      count: (element.textContent ?? '').trimEnd().split('\n').length,
      rows: Math.round(content / parseFloat(style.lineHeight)),
    }
  })
  expect(lines.count).toBe(4)
  expect(lines.rows).toBe(lines.count)
})

const REGION_NAMES = {
  en: [
    en.content.scroll.formula,
    en.content.scroll.table,
    en.content.scroll.code,
  ],
  ru: [
    ru.content.scroll.formula,
    ru.content.scroll.table,
    ru.content.scroll.code,
  ],
}

for (const lang of ['en', 'ru'] as const) {
  test(`[web-content-items/R6-S3] Tables, code blocks and display formulas are keyboard-reachable scroll regions (${lang})`, async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize(PHONE)
    await mountContent(page, { sample: 'overflow', lang, content: lang })

    // in the order of the text: the display formula, the table, the code block
    const names = REGION_NAMES[lang]
    // macOS WebKit needs Option+Tab to visit all controls and links.
    const tab =
      browserName === 'webkit' && process.platform === 'darwin'
        ? 'Alt+Tab'
        : 'Tab'
    for (const name of names) {
      const region = page.getByRole('group', { name, exact: true })
      await expect(region).toHaveCount(1)
      await expect(region).toHaveAttribute('tabindex', '0')
      await expect(region).toHaveCSS('overflow-x', 'auto')
    }
    for (const name of names) {
      await page.keyboard.press(tab)
      const region = page.getByRole('group', { name, exact: true })
      await expect(region).toBeFocused()
      await expect(region).toHaveCSS('outline-style', 'solid')
      await expect(region).toHaveCSS('outline-width', '2px')
      // the arrow keys scroll it (WebKit drops the first key right after Alt+Tab, so
      // the key is pressed again until the region has moved)
      await expect
        .poll(async () => {
          await page.keyboard.press('ArrowRight')
          return region.evaluate((element) => element.scrollLeft)
        })
        .toBeGreaterThan(0)
    }
    // Tab does not visit an inline formula, and nothing else in the content has a stop
    await page.keyboard.press(tab)
    expect(
      await page.evaluate(() =>
        document.activeElement?.closest('[data-testid=column]'),
      ),
    ).toBeNull()
    await expect(root(page).locator('[data-formula=inline]')).toHaveAttribute(
      'tabindex',
      '-1',
    )
  })
}

for (const lang of ['en', 'ru'] as const) {
  test(`[web-content-items/R6-S4] A wide table, code line and formula do not scroll the page at 360 px (${lang})`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE)
    await mountContent(page, {
      sample: 'overflowFar',
      lang,
      content: lang,
    })

    // no page scrolling, laid out at the phone's own width
    await expectPageNotScrolling(page, PHONE.width)
    // a link and a formula in the far column are inside the table's region, not outside it
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(PHONE.width)
    // only the table region is positioned; the code region has a fill and stays static, so its
    // fill cannot paint over the ring of an earlier group
    const positions = await root(page).evaluate((element) => {
      const of = (selector: string) =>
        getComputedStyle(
          element.querySelector(selector)!.parentElement as HTMLElement,
        ).position
      return { table: of('table'), code: of('pre') }
    })
    expect(positions).toEqual({ table: 'relative', code: 'static' })
    // no element outside a scroll region is wider than the screen
    const wide = await root(page).evaluate((element, limit) => {
      const out: string[] = []
      for (const node of [element, ...element.querySelectorAll('*')]) {
        if (node.parentElement?.closest('[role=group], [data-formula]'))
          continue
        if (node.getBoundingClientRect().right > limit + 0.5) {
          out.push(node.tagName)
        }
      }
      return out
    }, PHONE.width)
    expect(wide).toEqual([])

    // each of the four scrolls in its own region and shows its whole content when scrolled
    const regions: [Locator, string][] = [
      [root(page).locator('[data-formula=inline]').first(), '.katex'],
      [
        root(page)
          .locator('.katex-display')
          .locator('xpath=ancestor::*[@role="group"]'),
        '.katex',
      ],
      [
        root(page).locator('table').locator('xpath=ancestor::*[@role="group"]'),
        'td',
      ],
      [
        root(page).locator('pre').locator('xpath=ancestor::*[@role="group"]'),
        'pre',
      ],
    ]
    for (const [region, inner] of regions) {
      await expect(region).toHaveCount(1)
      const result = await scrollToEnd(region, inner)
      expect(result.scrollWidth).toBeGreaterThan(result.clientWidth)
      expect(result.contentRight).toBeLessThanOrEqual(result.regionRight + 1)
    }
    await expectPageNotScrolling(page, PHONE.width)
  })
}

for (const [lang, sample] of [
  ['en', 'overflow'],
  ['ru', 'tableRussian'],
] as const) {
  test(`[web-content-items/R6-S5] Table cells keep their words whole (${lang})`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE)
    await mountContent(page, { sample, lang })

    const text = await token(page, 'font-size', '--text-base')
    const divider = await token(page, 'color', '--color-divider')
    const cells = root(page).locator('th, td')
    expect(await cells.count()).toBeGreaterThanOrEqual(10)
    const broken = await cells.evaluateAll((elements) => {
      const out: string[] = []
      for (const cell of elements) {
        for (const word of (cell.textContent ?? '')
          .split(/\s+/)
          .filter(Boolean)) {
          // a word is whole when its range has a single line box
          const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const at = node.textContent!.indexOf(word)
            if (at < 0) continue
            const range = document.createRange()
            range.setStart(node, at)
            range.setEnd(node, at + word.length)
            const lines = new Set(
              [...range.getClientRects()].map((rect) => Math.round(rect.top)),
            )
            if (lines.size > 1) out.push(word)
          }
        }
      }
      return out
    })
    expect(broken).toEqual([])
    const widths = await cells.evaluateAll((elements) =>
      elements.map((cell) => {
        const probe = document.createElement('span')
        probe.style.cssText = 'position:absolute;visibility:hidden;width:8ch'
        cell.append(probe)
        const eight = probe.getBoundingClientRect().width
        probe.remove()
        return cell.getBoundingClientRect().width - eight
      }),
    )
    for (const slack of widths) expect(slack).toBeGreaterThanOrEqual(-0.5)

    // the cells use --text-base, header cells weight 600, rows have divider lines only
    for (const index of [0, 5]) {
      await expect(cells.nth(index)).toHaveCSS('font-size', text)
    }
    await expect(root(page).locator('th').first()).toHaveCSS(
      'font-weight',
      '600',
    )
    const cell = root(page).locator('td').first()
    await expect(cell).toHaveCSS('border-bottom-color', divider)
    await expect(cell).toHaveCSS('border-bottom-width', '1px')
    await expect(cell).toHaveCSS('border-bottom-style', 'solid')
    await expect(cell).toHaveCSS('border-left-width', '0px')
    await expect(cell).toHaveCSS('border-right-width', '0px')
    await expectPageNotScrolling(page, PHONE.width)
  })
}

test('[web-content-items/R6-S6] KaTeX fonts come from the application own domain only', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)

  // the built style sheet holds no data: address for a font, and every font file is emitted
  const build = await contentBuild()
  expect(build.css).not.toMatch(/data:/)
  const urls = [...build.css.matchAll(/url\(([^)]+)\)/g)].map((match) =>
    match[1].replace(/["']/g, ''),
  )
  const fontUrls = urls.filter((url) => /KaTeX_/.test(url))
  expect(fontUrls.length).toBeGreaterThan(0)
  for (const url of fontUrls) {
    expect(url).not.toMatch(/^data:/)
    expect(build.assets.has(new URL(url, 'http://x/').pathname), url).toBe(true)
  }
  // the smallest font file is a separate file, too
  const smallest = [...build.assets.entries()]
    .filter(([path]) => /KaTeX_/.test(path))
    .sort((a, b) => a[1].body.length - b[1].body.length)[0]
  expect(smallest).toBeDefined()
  expect(
    fontUrls.some((url) => url.endsWith(smallest[0].split('/').pop()!)),
  ).toBe(true)

  // the page requests every font from its own origin and the browser reports no violation
  const mounted = await mountContent(page, {
    text: String.raw`Inline $\frac{a}{b}$ and $\mathbb{R}$, display:

$$\sum_{i=1}^{n} \mathcal{F}(i)$$`,
  })
  const origin = new URL(page.url()).origin
  const fonts = mounted.requests.filter((url) =>
    /KaTeX_|\.(woff2?|ttf)/.test(url),
  )
  expect(fonts.length).toBeGreaterThan(0)
  for (const url of fonts) {
    expect(url).not.toMatch(/^data:/)
    expect(new URL(url).origin, url).toBe(origin)
  }
  expect(
    await page.evaluate(() => document.fonts.check('1em KaTeX_Main')),
  ).toBe(true)
  await expectNoViolations(page, mounted)
})
