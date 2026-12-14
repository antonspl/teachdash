import { expect, test, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/en.json' with { type: 'json' }
import ru from '../src/i18n/ru.json' with { type: 'json' }
import { contentBuild, mountContent } from './fixtures/mountContent'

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

// ---------------------------------------------------------------------------------------
// R5: the display formula's group and its one reference gap
// ---------------------------------------------------------------------------------------

// The gap rule of R5-S2, the same for every place a display formula may stand: the gap from
// the group's box to a neighbouring box is the larger of `--space-block` and that
// neighbour's own margin on the side facing the group (its computed style), within 1 px.
// A box is an element's border box; text with no element of its own (an item of a tight
// list) is measured by the box of its lines. The neighbours of a group are the boxes just
// before and after it in the order of the text, whatever holds them. A group with no box
// before (or after) it lies at an edge of the root: there the root's own first-child (or
// last-child) rule puts a child of the root on the root's edge, and a nested group keeps the
// reference gap inside the root (R5-S17). With the group focused, its ring is whole (no
// ancestor clips it), overlaps no other box, and lies at least `--space-block` minus
// (`--focus-offset` plus `--border-width-strong`) from each neighbouring box: exactly from an
// element's border box, and within 1 px from the box of lines, which is estimated from the
// lines with half the leading on each side. Nothing the formula draws is clipped.

const FRAC = '$$\\frac{a}{b}$$'

// How far the drawn parts of each display formula reach past an edge that clips them, in px
// (above 0: cut), in the order of the text. The drawn parts are the ink of its glyphs (the
// outline bounds the font gives for the text, placed on the baseline of the text's own box,
// not the font's taller content area), its svg drawings and its rules (a box with a border or
// a fill). Each element from the formula's placeholder up to its group that does not show
// vertical overflow gives an edge, its padding box. An `overflow-y: clip` among them is lifted
// while the parts are measured (it does not move them) and put back after.
function drawnBeyondClip(element: Element) {
  const placeholders = element.querySelectorAll<HTMLElement>(
    '[data-formula="display"]',
  )
  return [...placeholders].map((display) => {
    const clippers: HTMLElement[] = []
    for (
      let node: HTMLElement | null = display;
      node && element.contains(node);
      node = node.parentElement
    ) {
      if (getComputedStyle(node).overflowY !== 'visible') clippers.push(node)
      if (node.matches('[role="group"]')) break
    }
    const edges = clippers.map((node) => {
      const box = node.getBoundingClientRect()
      const style = getComputedStyle(node)
      return {
        top: box.top + parseFloat(style.borderTopWidth),
        bottom: box.bottom - parseFloat(style.borderBottomWidth),
      }
    })
    const lifted = clippers
      .filter((node) => getComputedStyle(node).overflowY === 'clip')
      .map((node) => [node, node.style.overflowY] as const)
    for (const [node] of lifted) node.style.overflowY = 'visible'

    const parts: { top: number; bottom: number }[] = []
    let fontsLoaded = true
    const shown = (node: Element) =>
      !node.closest('.katex-mathml') &&
      getComputedStyle(node).visibility === 'visible'
    const context = document.createElement('canvas').getContext('2d')!
    const walker = document.createTreeWalker(display, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent!
      if (!text.trim() || !shown(node.parentElement!)) continue
      const style = getComputedStyle(node.parentElement!)
      context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      if (!document.fonts.check(context.font, text)) fontsLoaded = false
      const metrics = context.measureText(text)
      const ascent = metrics.fontBoundingBoxAscent
      const descent = metrics.fontBoundingBoxDescent
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) {
        // the text's box is the font's content area: ascent above the baseline, descent below
        const baseline = rect.top + (rect.height * ascent) / (ascent + descent)
        parts.push({
          top: baseline - metrics.actualBoundingBoxAscent,
          bottom: baseline + metrics.actualBoundingBoxDescent,
        })
      }
    }
    for (const node of display.querySelectorAll('*')) {
      // an svg counts by its own box, so the shapes inside it are not visited
      if (!shown(node) || node.parentElement?.closest('svg')) continue
      const style = getComputedStyle(node)
      const sides = ['top', 'right', 'bottom', 'left']
      const ruled = sides.some(
        (side) =>
          parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
          !['none', 'hidden'].includes(
            style.getPropertyValue(`border-${side}-style`),
          ),
      )
      const filled = !['transparent', 'rgba(0, 0, 0, 0)'].includes(
        style.backgroundColor,
      )
      if (node.localName !== 'svg' && !ruled && !filled) continue
      const box = node.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      parts.push({ top: box.top, bottom: box.bottom })
    }

    for (const [node, value] of lifted) node.style.overflowY = value
    return {
      edges: edges.length,
      parts: parts.length,
      fontsLoaded,
      beyond: Math.max(
        ...edges.flatMap((edge) =>
          parts.flatMap((part) => [
            edge.top - part.top,
            part.bottom - edge.bottom,
          ]),
        ),
      ),
    }
  })
}

const lines = (...parts: string[]) => parts.join('\n')

type Gap = {
  side: 'above' | 'below'
  // what the neighbouring box is, for the failure message
  neighbour: string
  gap: number
  // the neighbour's margin on the side facing the group; null at the root's edge
  facing: number | null
  // the group is a child of the root
  atRoot: boolean
  // the distance from the focus ring to the neighbouring box
  ringClearance: number | null
}

async function measure(page: Page, text: string, content?: string) {
  await mountContent(page, { text, content })
  const result = await root(page).evaluate((element) => {
    const host = document.querySelector('main')!
    const column = document.querySelector('[data-testid="column"]')!
    const after = document.createElement('div')
    column.after(after)
    const rootBox = element.getBoundingClientRect()
    // a margin that collapsed out of the root would move the root's own box off the host's
    // content edges, so the root is measured against the host and the next element
    const edge = {
      top:
        rootBox.top -
        (host.getBoundingClientRect().top +
          parseFloat(getComputedStyle(host).paddingTop)),
      bottom: after.getBoundingClientRect().top - rootBox.bottom,
    }
    after.remove()

    // The boxes of the text, top to bottom: each block element that holds no other block
    // (a paragraph, a heading, a rule, a code, table or formula region) by its border box,
    // and each run of text with no block element of its own by the box of its lines (the
    // range of a text gives the font's content area; the half-leading of the line height
    // on each side makes it the line box).
    type Placed = {
      top: number
      bottom: number
      left: number
      right: number
      element: HTMLElement | null
      marginTop: number
      marginBottom: number
    }
    const LEAF = 'p, h1, h2, h3, h4, h5, h6, hr, [role="group"]'
    const boxes: Placed[] = []
    let run: Placed | null = null
    const flush = () => {
      if (run) boxes.push(run)
      run = null
    }
    const extend = (rect: {
      top: number
      bottom: number
      left: number
      right: number
    }) => {
      run = run
        ? {
            ...run,
            top: Math.min(run.top, rect.top),
            bottom: Math.max(run.bottom, rect.bottom),
            left: Math.min(run.left, rect.left),
            right: Math.max(run.right, rect.right),
          }
        : { ...rect, element: null, marginTop: 0, marginBottom: 0 }
    }
    const visit = (parent: Node) => {
      for (const node of parent.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (!node.textContent!.trim()) continue
          const lineHeight = parseFloat(
            getComputedStyle(node.parentElement!).lineHeight,
          )
          const range = document.createRange()
          range.selectNodeContents(node)
          for (const rect of range.getClientRects()) {
            const leading = (lineHeight - rect.height) / 2
            extend({
              top: rect.top - leading,
              bottom: rect.bottom + leading,
              left: rect.left,
              right: rect.right,
            })
          }
          continue
        }
        if (!(node instanceof HTMLElement)) continue
        const style = getComputedStyle(node)
        if (style.position === 'absolute') continue
        if (node.matches(LEAF)) {
          flush()
          const box = node.getBoundingClientRect()
          boxes.push({
            top: box.top,
            bottom: box.bottom,
            left: box.left,
            right: box.right,
            element: node,
            marginTop: parseFloat(style.marginTop),
            marginBottom: parseFloat(style.marginBottom),
          })
        } else if (style.display === 'inline') {
          visit(node)
        } else if (style.display.startsWith('inline')) {
          extend(node.getBoundingClientRect())
        } else {
          flush()
          visit(node)
          flush()
        }
      }
    }
    visit(element)
    flush()

    const describe = (box: Placed) =>
      box.element
        ? box.element.matches('[role="group"]')
          ? `group "${box.element.getAttribute('aria-label')}"`
          : box.element.localName
        : 'lines'
    const groups = boxes.flatMap((box, index) => {
      const group = box.element
      if (!group?.querySelector('[data-formula="display"]')) return []
      const ink = group.querySelector('.katex')!.getBoundingClientRect()
      // the ring of the focused group: its width and offset come from the focus style
      group.focus({ preventScroll: true })
      const focused = getComputedStyle(group)
      const ringShown =
        document.activeElement === group && focused.outlineStyle !== 'none'
      const ring =
        parseFloat(focused.outlineWidth) + parseFloat(focused.outlineOffset)
      group.blur()
      const ringBox = {
        top: box.top - ring,
        bottom: box.bottom + ring,
        left: box.left - ring,
        right: box.right + ring,
      }
      // nothing between the group and the page clips its ring
      let ringClipped = false
      for (
        let up: HTMLElement | null = group.parentElement;
        up && up !== host;
        up = up.parentElement
      ) {
        if (getComputedStyle(up).overflow !== 'visible') ringClipped = true
      }
      // the ring overlaps no other box of the text
      const ringOverlaps = boxes
        .filter(
          (other) =>
            other !== box &&
            other.top < ringBox.bottom &&
            other.bottom > ringBox.top &&
            other.left < ringBox.right &&
            other.right > ringBox.left,
        )
        .map(describe)
      const atRoot = group.parentElement === element
      const listItems: string[] = []
      for (
        let item = group.closest('li');
        item && element.contains(item);
        item = item.parentElement!.closest('li')
      ) {
        listItems.push(getComputedStyle(item).display)
      }
      const before = boxes[index - 1]
      const next = boxes[index + 1]
      const gaps = [
        before
          ? {
              side: 'above',
              neighbour: describe(before),
              gap: box.top - before.bottom,
              facing: before.marginBottom,
              atRoot,
              ringClearance: ringBox.top - before.bottom,
            }
          : {
              side: 'above',
              neighbour: 'the root edge',
              gap: box.top - rootBox.top,
              facing: null,
              atRoot,
              ringClearance: null,
            },
        next
          ? {
              side: 'below',
              neighbour: describe(next),
              gap: next.top - box.bottom,
              facing: next.marginTop,
              atRoot,
              ringClearance: next.top - ringBox.bottom,
            }
          : {
              side: 'below',
              neighbour: 'the root edge',
              gap: rootBox.bottom - box.bottom,
              facing: null,
              atRoot,
              ringClearance: null,
            },
      ] as Gap[]
      return [
        {
          gaps,
          // the formula's box is inside the group's box and the group does not scroll
          // vertically (what the formula draws past a clip edge is `drawn` below)
          clipped:
            ink.top < box.top - 0.5 ||
            ink.bottom > box.bottom + 0.5 ||
            group.scrollHeight > group.clientHeight,
          ringShown,
          ringClipped,
          ringOverlaps,
          // every list item that holds the group keeps its marker
          listItems,
        },
      ]
    })
    const copy = element.cloneNode(true) as HTMLElement
    copy.querySelectorAll('.katex-mathml').forEach((node) => node.remove())
    return { ...edge, groups, shown: copy.textContent ?? '' }
  })
  return { ...result, drawn: await root(page).evaluate(drawnBeyondClip) }
}

// Nothing a display formula draws is cut by its placeholder or its group.
function expectDrawnUnclipped(
  drawn: ReturnType<typeof drawnBeyondClip>,
  label: string,
) {
  for (const formula of drawn) {
    expect(formula.fontsLoaded, label).toBe(true)
    expect(formula.edges, label).toBeGreaterThan(0)
    expect(formula.parts, label).toBeGreaterThan(0)
    expect(formula.beyond, label).toBeLessThanOrEqual(0)
  }
}

type Measured = Awaited<ReturnType<typeof measure>>

// Checks a measured text against the one rule above; every `$$` pair of the text must be a
// display formula in its own group.
async function expectReferenceGaps(page: Page, text: string, result: Measured) {
  const block = parseFloat(await token(page, 'margin-top', '--space-block'))
  const offset = parseFloat(await token(page, 'margin-top', '--focus-offset'))
  const strong = parseFloat(
    await token(page, 'margin-top', '--border-width-strong'),
  )
  expect(block).toBeGreaterThan(0)
  const label = JSON.stringify(text)
  expect(result.groups.length, label).toBe((text.split('$$').length - 1) / 2)
  expect(result.groups.length, label).toBeGreaterThan(0)
  for (const group of result.groups) {
    for (const gap of group.gaps) {
      const where = `${label}: ${gap.side}, ${gap.neighbour}`
      const expected =
        gap.facing === null
          ? gap.atRoot
            ? 0
            : block
          : Math.max(block, gap.facing)
      expect(
        Math.abs(gap.gap - expected),
        `${where}: ${gap.gap}`,
      ).toBeLessThanOrEqual(1)
      if (gap.ringClearance !== null) {
        // exact from an element's border box; the box of lines is an estimate (see above)
        const tolerance = gap.neighbour === 'lines' ? 1 : 0
        expect(gap.ringClearance, where).toBeGreaterThanOrEqual(
          block - (offset + strong) - tolerance,
        )
      }
    }
    expect(group.clipped, label).toBe(false)
    expect(group.ringShown, label).toBe(true)
    expect(group.ringClipped, label).toBe(false)
    expect(group.ringOverlaps, label).toEqual([])
    for (const display of group.listItems) {
      expect(display, label).toContain('list-item')
    }
  }
  expect(result.drawn.length, label).toBe(result.groups.length)
  expectDrawnUnclipped(result.drawn, label)
  // no margin escapes the root, and no dollar sign is shown
  expect(result.top, label).toBe(0)
  expect(result.bottom, label).toBe(0)
  expect(result.shown, label).not.toContain('$')
}

type Row = { id: string; name: string; text: string; content?: string }

// Every allowed place of a display formula, one test per text, all checked by the one rule
// (no list of gaps per place): the inputs of the place scenarios, the cases the reviewers
// of PR #404 found (design.md "PR #404 reviewer cases") and the block rows of the earlier
// matrix.
const MATRIX: Row[] = [
  // R5-S14: a block that interrupts a paragraph
  {
    id: 'R5-S14',
    name: 'interrupting a paragraph, the $$ lines alone',
    text: lines('before', '$$', 'E = mc^2', '$$', 'after'),
  },
  {
    id: 'R5-S14',
    name: 'interrupting a paragraph, source on the $$ lines',
    text: lines(
      'before',
      '$$\\begin{aligned}',
      'a &= b \\\\',
      '- c &= d',
      '\\end{aligned}$$',
      'after',
    ),
  },
  // R5-S17: the start and the end of the content
  { id: 'R5-S17', name: 'alone', text: FRAC },
  { id: 'R5-S17', name: 'first', text: `${FRAC}\n\ngypsy jug` },
  { id: 'R5-S17', name: 'last', text: `gypsy jug\n\n${FRAC}` },
  { id: 'R5-S17', name: 'a list as the whole text', text: `- ${FRAC}` },
  { id: 'R5-S17', name: 'a quote as the whole text', text: `> ${FRAC}` },
  {
    id: 'R5-S17',
    name: 'alone at both edges',
    text: '$$a$$\n\nBetween\n\n$$b$$',
  },
  { id: 'R5-S17', name: 'tight, one item: alone', text: '- $$a$$' },
  { id: 'R5-S17', name: 'tight, in a quote: alone', text: '> - $$a$$' },
  // R5-S18: next to a heading
  {
    id: 'R5-S18',
    name: 'between two headings',
    text: `## Ёлка Йод\n\n${FRAC}\n\n## Gypsy jug\n\ngypsy jug`,
  },
  // R5-S19: next to a code block, a table or a thematic break
  {
    id: 'R5-S19',
    name: 'code, table and thematic break',
    text: [
      'gypsy jug',
      FRAC,
      '```\ngypsy jug\n```',
      FRAC,
      '| Ёлка | Йод |\n|---|---|\n| a | b |',
      FRAC,
      '---',
      FRAC,
    ].join('\n\n'),
  },
  {
    id: 'R5-S19',
    name: 'a code block after it in a tight item (cg-5 F25)',
    text: lines(`- ${FRAC}`, '  ```', '  gypsy jug', '  ```', '- Ёлка Йод'),
  },
  // R5-S20: two in a row
  {
    id: 'R5-S20',
    name: 'with and without a blank line',
    text: 'gypsy jug\n\n$$a$$\n$$b$$\n\n$$c$$\n\nЁлка Йод',
  },
  {
    id: 'R5-S20',
    name: 'two formula-only paragraphs in a row',
    text: 'Intro\n\n$$a$$\n\n$$b$$\n\nNext',
  },
  {
    id: 'R5-S20',
    name: 'two in a row at the start',
    text: '$$a$$\n\n$$b$$\n\nNext',
  },
  {
    id: 'R5-S20',
    name: 'two in a row at the end',
    text: 'Intro\n\n$$a$$\n\n$$b$$',
  },
  // R5-S21: a block of a list item
  {
    id: 'R5-S21',
    name: 'tight, numbered, the middle item',
    text: lines('1. gypsy jug', `2. ${FRAC}`, '3. Ёлка Йод'),
    content: 'ru',
  },
  {
    id: 'R5-S21',
    name: 'loose, the middle item',
    text: `- gypsy jug\n\n- ${FRAC}\n\n- Ёлка Йод`,
    content: 'ru',
  },
  {
    id: 'R5-S21',
    name: 'tight, first in its item, then text',
    text: lines(`- ${FRAC}`, '  gypsy jug', '- Ёлка Йод'),
    content: 'ru',
  },
  {
    id: 'R5-S21',
    name: "tight, between the item's text lines",
    text: lines('- gypsy jug', `  ${FRAC}`, '  Ёлка Йод'),
    content: 'ru',
  },
  {
    id: 'R5-S21',
    name: 'tight, last in its item',
    text: lines('- gypsy jug', `  ${FRAC}`, '- Ёлка Йод'),
    content: 'ru',
  },
  {
    id: 'R5-S21',
    name: 'loose: alone, mid-text',
    text: 'Intro\n\n- one\n\n  $$a$$\n\n  two\n\nNext',
  },
  {
    id: 'R5-S21',
    name: 'loose: two in a row',
    text: 'Intro\n\n- one\n\n  $$a$$\n\n  $$b$$\n\n  two',
  },
  {
    id: 'R5-S21',
    name: 'loose: alone at both edges',
    text: '- $$a$$\n\n- $$b$$',
  },
  {
    id: 'R5-S21',
    name: 'tight, several items: alone in the middle one',
    text: '- one\n- $$a$$\n- two',
  },
  {
    id: 'R5-S21',
    name: 'tight, several items: alone at the start',
    text: '- $$a$$\n- two',
  },
  {
    id: 'R5-S21',
    name: 'tight, several items: alone at the end',
    text: '- one\n- $$a$$',
  },
  {
    id: 'R5-S21',
    name: 'tight, numbered, several items: alone in the middle one',
    text: '1. one\n2. $$a$$\n3. two',
  },
  {
    id: 'R5-S21',
    name: 'tight, descenders and Ё around: alone in the middle one',
    text: '1. gypsy jug\n2. $$a$$\n3. Ёлка Йод',
  },
  {
    id: 'R5-S21',
    name: 'loose, descenders and Ё around: alone in the middle one',
    text: '- gypsy jug\n\n- $$a$$\n\n- Ёлка Йод',
  },
  // R5-S22: followed by a nested list in the same item
  {
    id: 'R5-S22',
    name: 'then a nested list, between items (vr-8 F19)',
    text: lines('- gypsy jug', `- ${FRAC}`, '  - Ёлка Йод', '- three'),
  },
  {
    id: 'R5-S22',
    name: 'then a nested list (cg-3 F19)',
    text: '- $$a$$\n  - gypsy jug',
  },
  {
    id: 'R5-S22',
    name: 'then a nested list, loose (vr-8 F19)',
    text: '- $$a$$\n\n  - Ёлка',
  },
  {
    id: 'R5-S22',
    name: 'then a nested ordered list (vr-8 F19)',
    text: '- $$a$$\n  1. gypsy jug',
  },
  // R5-S23: the first block of a nested item
  {
    id: 'R5-S23',
    name: 'under a loose parent (cg-3 F18)',
    text: '- gypsy jug\n\n  - $$a$$\n- Ёлка Йод',
  },
  {
    id: 'R5-S23',
    name: 'under a tight parent',
    text: '- gypsy jug\n  - $$a$$\n- Ёлка Йод',
  },
  // R5-S24: the end of a list, then a paragraph
  {
    id: 'R5-S24',
    name: 'the last item, then a paragraph',
    text: `- gypsy jug\n- ${FRAC}\n\nЁлка Йод`,
  },
  // R5-S25: in a block quote
  {
    id: 'R5-S25',
    name: 'first in the quote',
    text: `gypsy jug\n\n> ${FRAC}\n> Ёлка Йод`,
  },
  {
    id: 'R5-S25',
    name: 'between two paragraphs of the quote',
    text: lines('> gypsy jug', `> ${FRAC}`, '> Ёлка Йод'),
  },
  {
    id: 'R5-S25',
    name: 'alone, mid-text',
    text: 'Intro\n\n> one\n>\n> $$a$$\n>\n> two\n\nNext',
  },
  {
    id: 'R5-S25',
    name: 'two in a row',
    text: '> one\n>\n> $$a$$\n>\n> $$b$$\n>\n> two',
  },
  {
    id: 'R5-S25',
    name: 'alone at both edges',
    text: '> $$a$$\n\nBetween\n\n> $$b$$',
  },
  {
    id: 'R5-S25',
    name: 'a list in a quote at both edges',
    text: '> - $$a$$\n>\n> - $$b$$',
  },
  {
    id: 'R5-S25',
    name: 'a quote in a list at both edges',
    text: '- > $$a$$\n\n  > $$b$$',
  },
  {
    id: 'R5-S25',
    name: 'tight, in a quote, several items: alone in the middle one',
    text: 'Intro\n\n> - one\n> - $$a$$\n> - two\n\nNext',
  },
  // R5-S33: after a nested list in the same item
  {
    id: 'R5-S33',
    name: 'after a nested list (the mirror of cg-3 F19)',
    text: lines('- gypsy jug', '  - Ёлка Йод', `  ${FRAC}`, '- three'),
  },
  {
    id: 'R5-S33',
    name: 'after a nested list, the $$ lines alone (bug-hunt B1)',
    text: lines(
      '- gypsy jug',
      '  - Ёлка Йод',
      '  $$',
      '  \\frac{a}{b}',
      '  $$',
      '- three',
    ),
  },
]

for (const { id, name, text, content } of MATRIX) {
  test(`[web-content-items/${id}] A display formula keeps the reference gap: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    await expectReferenceGaps(page, text, await measure(page, text, content))
  })
}

// The rule takes the gap next to a heading or a thematic break from that element's computed
// margin; R5-S18 and R5-S19 also name the tokens those margins and gaps are.
async function spaceTokens(page: Page) {
  const value = async (name: string) =>
    parseFloat(await token(page, 'margin-top', name))
  const space = {
    group: await value('--space-group'),
    block: await value('--space-block'),
    section: await value('--space-section'),
  }
  expect(space.group).toBeLessThan(space.block)
  expect(space.block).toBeLessThan(space.section)
  return space
}

test('[web-content-items/R5-S18] Between two headings the gap is --space-block above the group and --space-section below it', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  const text = `## Ёлка Йод\n\n${FRAC}\n\n## Gypsy jug\n\ngypsy jug`
  const result = await measure(page, text)
  const space = await spaceTokens(page)
  const headings = root(page).locator('h1, h2, h3, h4, h5, h6')
  await expect(headings).toHaveText(['Ёлка Йод', 'Gypsy jug'])
  const margins = await headings.evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element)
      return {
        top: parseFloat(style.marginTop),
        bottom: parseFloat(style.marginBottom),
      }
    }),
  )
  // the heading above has the smaller bottom margin, --space-group, below --space-block;
  // the heading below has the larger top margin, --space-section
  expect(margins[0].bottom).toBe(space.group)
  expect(margins[0].bottom).toBeLessThan(space.block)
  expect(margins[1].top).toBe(space.section)
  expect(result.groups).toHaveLength(1)
  const [above, below] = result.groups[0].gaps
  expect(above.neighbour).toMatch(/^h[1-6]$/)
  expect(below.neighbour).toMatch(/^h[1-6]$/)
  expect(Math.abs(above.gap - space.block), `${above.gap}`).toBeLessThanOrEqual(
    1,
  )
  expect(
    Math.abs(below.gap - space.section),
    `${below.gap}`,
  ).toBeLessThanOrEqual(1)
})

test('[web-content-items/R5-S19] Next to a thematic break the gap is the rule own margin, --space-section', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  // the first run of the scenario: the thematic break stands between the last two groups
  const text = [
    'gypsy jug',
    FRAC,
    '```\ngypsy jug\n```',
    FRAC,
    '| Ёлка | Йод |\n|---|---|\n| a | b |',
    FRAC,
    '---',
    FRAC,
  ].join('\n\n')
  const result = await measure(page, text)
  const space = await spaceTokens(page)
  const rule = root(page).locator('hr')
  await expect(rule).toHaveCount(1)
  const margins = await rule.evaluate((element) => {
    const style = getComputedStyle(element)
    return [parseFloat(style.marginTop), parseFloat(style.marginBottom)]
  })
  expect(margins).toEqual([space.section, space.section])
  expect(result.groups).toHaveLength(4)
  const gaps = [result.groups[2].gaps[1], result.groups[3].gaps[0]]
  for (const gap of gaps) {
    expect(gap.neighbour).toBe('hr')
    expect(
      Math.abs(gap.gap - space.section),
      `${gap.side}: ${gap.gap}`,
    ).toBeLessThanOrEqual(1)
  }
})

test('[web-content-items/R5-S2] A display formula is its own block, centred in the column', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  for (const text of [`gypsy jug\n\n${FRAC}\n\nЁлка Йод`, '$$E = mc^2$$']) {
    const result = await measure(page, text)
    // the reference gap, the ink inside the group, the ring whole and clear, no dollar sign
    await expectReferenceGaps(page, text, result)
    // a KaTeX display element in its own named scroll group
    const group = root(page).getByRole('group', {
      name: 'Formula, scrolls sideways',
      exact: true,
    })
    await expect(group).toHaveCount(1)
    await expect(group).toHaveAttribute('tabindex', '0')
    await expect(group.locator('.katex-display')).toHaveCount(1)
    // centred: its centre is within 2 px of the centre of the column
    const column = await root(page).boundingBox()
    const formula = await group.locator('.katex').first().boundingBox()
    expect(
      Math.abs(
        formula!.x + formula!.width / 2 - (column!.x + column!.width / 2),
      ),
    ).toBeLessThan(2)
  }
  // in the first text the paragraphs are separate blocks above and below the group
  await mountContent(page, { text: `gypsy jug\n\n${FRAC}\n\nЁлка Йод` })
  const shape = await root(page).evaluate((element) =>
    [...element.children].map((child) =>
      child.localName === 'p' ? child.textContent : child.getAttribute('role'),
    ),
  )
  expect(shape).toEqual(['gypsy jug', 'group', 'Ёлка Йод'])
})

test('[web-content-items/R5-S21] Neighbouring items with no formula between them stay --space-adjacent apart', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  const text = lines(`- ${FRAC}`, '  gypsy jug', '- Ёлка Йод')
  await expectReferenceGaps(page, text, await measure(page, text, 'ru'))
  const adjacent = parseFloat(
    await token(page, 'margin-top', '--space-adjacent'),
  )
  // the first item ends with its text "gypsy jug", the second is "Ёлка Йод": two
  // neighbouring items with no formula between them
  const items = root(page).locator('li')
  await expect(items).toHaveCount(2)
  const first = await items.nth(0).boundingBox()
  const second = await items.nth(1).boundingBox()
  expect(
    Math.abs(second!.y - (first!.y + first!.height) - adjacent),
  ).toBeLessThanOrEqual(1)
  for (let index = 0; index < 2; index++) {
    await expect(items.nth(index)).toHaveCSS('display', 'list-item')
  }
})

test('[web-content-items/R5-S25] The quote rule runs alongside a display formula in a block quote', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  for (const text of [
    `gypsy jug\n\n> ${FRAC}\n> Ёлка Йод`,
    lines('> gypsy jug', `> ${FRAC}`, '> Ёлка Йод'),
  ]) {
    await mountContent(page, { text })
    const quote = root(page).locator('blockquote')
    const group = quote.getByRole('group')
    await expect(group).toHaveCount(1)
    const rule = await quote.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        width: parseFloat(style.borderInlineStartWidth),
        style: style.borderInlineStartStyle,
      }
    })
    expect(rule.width, text).toBeGreaterThan(0)
    expect(rule.style, text).toBe('solid')
    const quoteBox = await quote.boundingBox()
    const groupBox = await group.boundingBox()
    expect(quoteBox!.y, text).toBeLessThanOrEqual(groupBox!.y + 0.5)
    expect(quoteBox!.y + quoteBox!.height, text).toBeGreaterThanOrEqual(
      groupBox!.y + groupBox!.height - 0.5,
    )
  }
})

// The visible text nodes and the inline formula wrappers of a paragraph, with their line
// boxes, to show that the paragraph is one line.
async function lineOf(paragraph: Locator) {
  return paragraph.evaluate((element) => {
    const texts: {
      text: string
      rects: number
      top: number
      bottom: number
    }[] = []
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (
        !node.textContent!.trim() ||
        node.parentElement!.closest('[data-formula], [class*="visuallyHidden"]')
      ) {
        continue
      }
      const range = document.createRange()
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect()
      texts.push({
        text: node.textContent!,
        rects: [...range.getClientRects()].filter((box) => box.width > 0)
          .length,
        top: rect.top,
        bottom: rect.bottom,
      })
    }
    const formulas = [
      ...element.querySelectorAll<HTMLElement>('[data-formula]'),
    ].map((formula) => {
      const box = formula.getBoundingClientRect()
      return {
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
      }
    })
    return { texts, formulas }
  })
}

function expectOneLine(
  line: Awaited<ReturnType<typeof lineOf>>,
  label: string,
) {
  expect(line.formulas.length, label).toBe(1)
  const [formula] = line.formulas
  for (const text of line.texts) {
    // each text is on one line, and that line is the formula's
    expect(text.rects, `${label}: ${text.text}`).toBe(1)
    expect(text.top, `${label}: ${text.text}`).toBeLessThan(formula.bottom)
    expect(text.bottom, `${label}: ${text.text}`).toBeGreaterThan(formula.top)
  }
}

test('[web-content-items/R5-S26] A $$ formula inside paragraph text sits on the line of the text around it', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP)
  for (const [text, before, after] of [
    ['Before $$a^2 + b^2 = c^2$$ after', 'Before ', ' after'],
    ['gypsy $$\\frac{a}{b}$$ jug', 'gypsy ', ' jug'],
    ['a $$x +\ny$$ b', 'a ', ' b'],
  ]) {
    await mountContent(page, { text })
    const label = JSON.stringify(text)
    // one paragraph with the text before, one inline formula and the text after
    await expect(root(page).locator('> *')).toHaveCount(1)
    const paragraph = root(page).locator('> p')
    await expect(paragraph).toHaveCount(1)
    await expect(root(page).getByRole('group')).toHaveCount(0)
    await expect(paragraph.locator('.katex-display')).toHaveCount(0)
    const formula = paragraph.locator('[data-formula="inline"]')
    await expect(formula).toHaveCount(1)
    await expect(formula).toHaveAttribute('tabindex', '-1')
    const ends = await paragraph.evaluate((element) => [
      element.firstChild!.textContent,
      element.lastChild!.textContent,
    ])
    expect(ends, label).toEqual([before, after])
    // on the line of the text, left to right, and the paragraph is a single line
    const line = await lineOf(paragraph)
    expectOneLine(line, label)
    const [first, last] = await paragraph.evaluate((element) =>
      [element.firstChild!, element.lastChild!].map((node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        const box = range.getBoundingClientRect()
        return { left: box.left, right: box.right }
      }),
    )
    expect(first.right, label).toBeLessThanOrEqual(line.formulas[0].left + 1)
    expect(line.formulas[0].right, label).toBeLessThanOrEqual(last.left + 1)
    // no dollar sign is shown
    expect(
      await root(page).evaluate((element) => {
        const copy = element.cloneNode(true) as HTMLElement
        copy.querySelectorAll('.katex-mathml').forEach((node) => node.remove())
        return copy.textContent
      }),
      label,
    ).not.toContain('$')
  }
})

test('[web-content-items/R4-S16] A link whose label holds a $$ formula stays a link, with a formula-wide rule in its colour', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize(DESKTOP)
  const tab =
    browserName === 'webkit' && process.platform === 'darwin'
      ? 'Alt+Tab'
      : 'Tab'
  const F20 =
    'Read the gypsy jug [proof that $$\\frac{a}{b}$$ holds](https://example.com) Ёлка Йод now.'
  for (const text of [
    'Before.\n\n[$$\\frac{a}{b}$$](https://example.com)\n\nAfter.',
    'See [the proof $$a$$ here](https://example.com).',
    F20,
    '[the $a$ link](https://example.com)',
  ]) {
    await mountContent(page, { text })
    const border = await token(
      page,
      'border-top-width',
      '--border-width',
      'border-top-style: solid',
    )
    const ringWidth = await token(
      page,
      'outline-width',
      '--border-width-strong',
      'outline-style: solid',
    )
    const ringColour = await token(page, 'color', '--color-focus-ring')
    const label = JSON.stringify(text)
    // one link, no group: the link is the only tab stop
    const link = root(page).getByRole('link')
    await expect(link).toHaveCount(1)
    await expect(link).toHaveAttribute('href', 'https://example.com')
    await expect(root(page).getByRole('group')).toHaveCount(0)
    const formula = link.locator('[data-formula="inline"]')
    await expect(formula).toHaveCount(1)
    // the link's text keeps its underline; the formula carries a rule as wide as its
    // wrapper, `--border-width` thick, in the link's text colour
    const look = await link.evaluate((element) => {
      const wrapper = element.querySelector<HTMLElement>('[data-formula]')!
      const style = getComputedStyle(wrapper)
      const linkStyle = getComputedStyle(element)
      return {
        underline: linkStyle.textDecorationLine,
        linkColour: linkStyle.color,
        linkBorder: linkStyle.borderBottomStyle,
        width: style.borderBottomWidth,
        style: style.borderBottomStyle,
        colour: style.borderBottomColor,
        start:
          style.borderTopStyle + style.borderLeftStyle + style.borderRightStyle,
      }
    })
    expect(look.underline, label).toContain('underline')
    expect(look.linkBorder, label).toBe('none')
    expect(look.width, label).toBe(border)
    expect(look.style, label).toBe('solid')
    expect(look.colour, label).toBe(look.linkColour)
    expect(look.start, label).toBe('nonenonenone')
    // focused by Tab, the link shows the global focus ring
    await page.keyboard.press(tab)
    await expect(link).toBeFocused()
    await expect(link).toHaveCSS('outline-style', 'solid')
    await expect(link).toHaveCSS('outline-width', ringWidth)
    await expect(link).toHaveCSS('outline-color', ringColour)
  }
  // at 1280 px the paragraph of the third text is a single line with the link inline
  await mountContent(page, { text: F20 })
  const paragraph = root(page).locator('p')
  await expect(paragraph).toHaveCount(1)
  expectOneLine(await lineOf(paragraph), F20)
  await expect(paragraph).toContainText('Read the gypsy jug proof that')
  await expect(paragraph.getByRole('link')).toContainText('holds')
  await expect(paragraph).toContainText('Ёлка Йод now.')
  // a $$ line inside a label that spans lines is a block: no link, the markers show as text
  const split = '[see\n$$a$$\nhere](https://example.com)'
  await mountContent(page, { text: split })
  await expect(root(page).getByRole('link')).toHaveCount(0)
  await expect(root(page).getByRole('group')).toHaveCount(1)
  const shape = await root(page).evaluate((element) =>
    [...element.children].map((child) =>
      child.localName === 'p' ? child.textContent : child.getAttribute('role'),
    ),
  )
  expect(shape).toEqual(['[see', 'group', 'here](https://example.com)'])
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
    // and nothing the display formula draws is cut at its top or bottom
    const drawn = await root(page).evaluate(drawnBeyondClip)
    expect(drawn).toHaveLength(1)
    expectDrawnUnclipped(drawn, lang)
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
