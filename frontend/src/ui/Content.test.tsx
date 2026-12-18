import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import katex from 'katex'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import { Content } from './Content'
import styles from './Content.module.css'
import { renderContentHtml, type HeadingLevel } from './contentMarkdown'

declare global {
  interface Window {
    __injected?: boolean
  }
}

beforeEach(async () => {
  window.__injected = undefined
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

function show(text: string, lang = 'en', headingLevel: HeadingLevel = 2) {
  const { container } = render(
    <Content text={text} lang={lang} headingLevel={headingLevel} />,
  )
  return container.firstElementChild as HTMLElement
}

function activate(root: HTMLElement) {
  for (const el of root.querySelectorAll('*')) fireEvent.click(el)
}

// jsdom is slow at building KaTeX's tree, so a wall-clock bound is set only on the Markdown
// step here; the formula time is bounded in a browser (contentRender.spec.ts).
function markdownMs(text: string) {
  const labels = {
    uiLang: 'en',
    opensInNewTab: 'opens',
    scrollTable: 'table',
    scrollCode: 'code',
    scrollFormula: 'formula',
  }
  const started = performance.now()
  renderContentHtml(labels, text, 2)
  return performance.now() - started
}

const esc = (s: string) => s.replace(/[()]/g, '\\$&')
const SHOWN = (root: HTMLElement) => root.textContent ?? ''

test('[web-content-items/R4-S1] The Markdown subset is rendered as elements', () => {
  const root = show(
    [
      'A **bold**, *italic* and `code`',
      'second line.',
      '',
      '- one',
      '  - nested',
      '- two',
      '',
      '1. first',
      '2. second',
      '',
      '> quoted',
      '',
      '---',
      '',
      '```',
      'let x = 1',
      '```',
      '',
      '| a | b |',
      '| - | - |',
      '| 1 | 2 |',
      '| 3 | 4 |',
    ].join('\n'),
  )
  expect(root.querySelector('p strong')?.textContent).toBe('bold')
  expect(root.querySelector('p em')?.textContent).toBe('italic')
  expect(root.querySelector('p code')?.textContent).toBe('code')
  expect(root.querySelectorAll('ul')).toHaveLength(2)
  expect(root.querySelectorAll('ul ul')).toHaveLength(1)
  expect(root.querySelectorAll('ol')).toHaveLength(1)
  expect(root.querySelector('blockquote')).not.toBeNull()
  expect(root.querySelector('hr')).not.toBeNull()
  expect(root.querySelector('pre code')?.textContent).toBe('let x = 1\n')
  expect(root.querySelectorAll('table thead tr')).toHaveLength(1)
  expect(root.querySelectorAll('table tbody tr')).toHaveLength(2)
  expect(root.querySelectorAll('table tbody td')).toHaveLength(4)
  expect(root.querySelector('br')).toBeNull()
  expect(root.querySelector('p')?.textContent).toMatch(/code\s+second line\./)
})

test('[web-content-items/R4-S2] Features outside the subset stay as text', () => {
  const text =
    '~~old~~ and see https://example.com/page and "quoted" -- dash (c)'
  const root = show(text)
  expect(root.querySelector('del, s')).toBeNull()
  expect(root.querySelector('a')).toBeNull()
  expect(root.textContent?.trim()).toBe(text)
})

test('[web-content-items/R4-S3] A script tag in the text is shown as text and does not run', () => {
  const script = '<script>window.__injected = true</script>'
  const root = show(`${script}\n\nText ${script} here`)
  expect(root.querySelector('script')).toBeNull()
  const paragraphs = Array.from(root.querySelectorAll('p')).map(
    (p) => p.textContent,
  )
  expect(paragraphs).toEqual([script, `Text ${script} here`])
  expect(window.__injected).toBeUndefined()
})

test('[web-content-items/R4-S4] Raw HTML elements and event handlers are shown as text', () => {
  const lines = [
    '<img src=x onerror="window.__injected = true">',
    '<b>bold</b>',
    '<a href="https://example.com" onclick="x()">x</a>',
    '<iframe src="https://example.com"></iframe>',
    '<style>body{display:none}</style>',
  ]
  const root = show(lines.join('\n\n'))
  expect(
    Array.from(root.querySelectorAll('p')).map((p) => p.textContent),
  ).toEqual(lines)
  expect(root.querySelector('img, b, iframe, style, a')).toBeNull()
  expect(root.querySelector('[onerror], [onclick]')).toBeNull()
  expect(window.__injected).toBeUndefined()
})

test.each([
  ['en', '(opens in a new tab)'],
  ['ru', '(откроется в новой вкладке)'],
])(
  '[web-content-items/R4-S5] An http or https link opens in a new tab and says so (%s)',
  async (ui, hint) => {
    await i18next.changeLanguage(ui)
    const root = show(
      '[the page](https://example.com/a?b=1) and [plain](http://example.com)',
    )
    const links = Array.from(root.querySelectorAll('a'))
    expect(links).toHaveLength(2)
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      'https://example.com/a?b=1',
      'http://example.com',
    ])
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noopener noreferrer')
      const span = a.querySelector('span')!
      expect(span.textContent?.trim()).toBe(hint)
      expect(span.getAttribute('lang')).toBe(ui)
      expect(span.className).toBe(styles.visuallyHidden)
    }
    expect(
      screen.getByRole('link', {
        name: new RegExp(`^the page\\s*${esc(hint)}$`),
      }),
    ).toBe(links[0])
    expect(
      screen.getByRole('link', { name: new RegExp(`^plain\\s*${esc(hint)}$`) }),
    ).toBe(links[1])
  },
)

test('[web-content-items/R4-S6] A link with an unsafe scheme is dropped to its label', () => {
  const addresses = [
    'javascript:window.__injected=true',
    'JaVaScRiPt:window.__injected=true',
    'java&#115;cript:window.__injected=true',
    '< javascript:window.__injected=true>',
    '<java\tscript:window.__injected=true>',
    'vbscript:msgbox(1)',
    'data:text/html,<b>x</b>',
    'file:///etc/passwd',
    'blob:https://example.com/x',
    '//example.com/x',
  ]
  const text = [
    ...addresses.map((a, i) => `[label${i}](${a})`),
    '[r]',
    '',
    '[r]: javascript:window.__injected=true',
    '',
    '<javascript:window.__injected=true>',
    '',
    '[x](java\tscript:window.__injected=true)',
  ].join('\n\n')
  const root = show(text)
  const paragraphs = Array.from(root.querySelectorAll('p')).map(
    (p) => p.textContent,
  )
  addresses.forEach((_, i) => expect(paragraphs[i]).toBe(`label${i}`))
  expect(paragraphs[addresses.length]).toBe('r')
  expect(paragraphs[addresses.length + 1]).toBe(
    'javascript:window.__injected=true',
  )
  expect(paragraphs[addresses.length + 2]).toBe(
    '[x](java\tscript:window.__injected=true)',
  )
  expect(paragraphs).toHaveLength(addresses.length + 3)
  expect(root.querySelector('a, [href]')).toBeNull()
  expect(root.textContent).not.toContain('vbscript')
  expect(root.textContent).not.toContain('file:///')
  activate(root)
  expect(window.__injected).toBeUndefined()
})

test('[web-content-items/R4-S7] Relative and mail links are dropped to their label', () => {
  const root = show(
    '[a](/teacher/courses) [b](page.html) [c](#top) [d](mailto:someone@example.com)',
  )
  expect(root.querySelector('a, [href]')).toBeNull()
  expect(root.textContent?.trim()).toBe('a b c d')
})

test('[web-content-items/R4-S8] An image is shown as its alt text', () => {
  const root = show(
    [
      '![a cat on a mat](https://example.com/cat.png)',
      '![](https://example.com/empty.png)',
      '![x](data:image/png;base64,AAAA)',
      '![a *b* [l](javascript:x) c](https://example.com/u.png)',
      '![Tom &amp; Jerry](https://example.com/t.png)',
      '![costs \\$5](https://example.com/c.png)',
    ].join('\n\n'),
  )
  expect(
    Array.from(root.querySelectorAll('p')).map((p) => p.textContent),
  ).toEqual(['a cat on a mat', '', 'x', 'a b l c', 'Tom & Jerry', 'costs $5'])
  expect(root.querySelector('img, em, a')).toBeNull()
  expect(root.innerHTML).not.toContain('example.com')
  expect(root.innerHTML).not.toContain('AAAA')
})

test('[web-content-items/R4-S9] Heading levels follow the level given by the caller', () => {
  const tags = (root: HTMLElement) =>
    Array.from(root.querySelectorAll('h1,h2,h3,h4,h5,h6')).map(
      (h) => `${h.tagName.toLowerCase()}:${h.textContent}`,
    )
  const first = show('# One\n\n## Two\n\n###### Six', 'en', 3)
  expect(tags(first)).toEqual(['h3:One', 'h4:Two', 'h5:Six'])
  expect(first.querySelector('[id]')).toBeNull()
  cleanup()
  expect(tags(show('### Three\n\n# Four', 'en', 3))).toEqual([
    'h3:Three',
    'h3:Four',
  ])
  cleanup()
  expect(tags(show('# One\n\n## Two\n\n### Three', 'en', 5))).toEqual([
    'h5:One',
    'h6:Two',
    'h6:Three',
  ])
})

test('[web-content-items/R4-S10] Empty text renders nothing', () => {
  for (const text of ['', '  \n\n  \n', '[r]: https://example.com']) {
    const root = show(text)
    expect(root.childNodes).toHaveLength(0)
    cleanup()
  }
})

test('[web-content-items/R4-S11] The root carries the content language', async () => {
  expect(show('text', 'ru').getAttribute('lang')).toBe('ru')
  cleanup()
  await i18next.changeLanguage('ru')
  expect(show('text', 'ru').getAttribute('lang')).toBe('ru')
  cleanup()
  expect(show('text', 'en').getAttribute('lang')).toBe('en')
})

test.each([
  ['en', 'en', '(opens in a new tab)'],
  ['ru', 'ru', '(откроется в новой вкладке)'],
])(
  '[web-content-items/R4-S12] Russian text is rendered the same way (UI %s)',
  async (ui, hintLang, hint) => {
    await i18next.changeLanguage(ui)
    const root = show(
      [
        '## Времена глагола',
        'Абзац: **жирный** и *курсив* [справка](https://example.com)',
        '- пункт',
        '| Форма | Пример |\n| - | - |\n| Прошедшее | читал |',
      ].join('\n\n'),
      'ru',
    )
    expect(root.querySelector('h2')?.textContent).toBe('Времена глагола')
    expect(root.querySelector('strong')?.textContent).toBe('жирный')
    expect(root.querySelector('em')?.textContent).toBe('курсив')
    expect(root.querySelector('ul li')?.textContent).toBe('пункт')
    expect(root.querySelector('td')?.textContent).toBe('Прошедшее')
    const link = root.querySelector('a')!
    expect(link.firstChild?.textContent).toBe('справка')
    const span = link.querySelector('span')!
    expect(span.textContent?.trim()).toBe(hint)
    expect(span.getAttribute('lang')).toBe(hintLang)
  },
)

test('[web-content-items/R4-S13] Deeply nested text does not hang or crash', () => {
  const nest = (unit: (level: number) => string) =>
    `first\n\n${Array.from({ length: 500 }, (_, i) => unit(i)).join('')}tail text\n\nlast`
  expect(markdownMs(nest(() => '> '))).toBeLessThan(1000)
  expect(markdownMs(nest(() => '- '))).toBeLessThan(1000)
  const quotes = show(nest(() => '> '))
  const lists = show(nest(() => '- '))
  expect(quotes.querySelectorAll('blockquote')).toHaveLength(20)
  expect(quotes.textContent).not.toContain('tail text')
  expect(quotes.firstElementChild?.tagName).toBe('P')
  expect(quotes.firstElementChild?.textContent).toBe('first')
  expect(quotes.lastElementChild?.textContent).toBe('last')
  expect(lists.firstElementChild?.textContent).toBe('first')
  // markdown-it drops every block after a list that hits `maxNesting`, "last" included
  expect(lists.querySelectorAll('ul').length).toBeLessThanOrEqual(10)
  expect(lists.textContent).not.toContain('tail text')
  expect(lists.textContent).not.toContain('last')
})

test('[web-content-items/R4-S14] Table alignment markers become classes, not styles', () => {
  const root = show('| a | b | c | d |\n|:--|--:|:-:|--|\n| 1 | 2 | 3 | 4 |')
  expect(root.innerHTML).not.toContain('style')
  expect(root.querySelector('[style]')).toBeNull()
  for (const row of ['thead th', 'tbody td']) {
    const cells = Array.from(root.querySelectorAll(row))
    expect(cells.map((c) => c.getAttribute('class'))).toEqual([
      styles.alignStart,
      styles.alignEnd,
      styles.alignCenter,
      null,
    ])
  }
})

test('[web-content-items/R4-S16] A link whose label holds a display formula is shown as its label', () => {
  const texts: [string, string[]][] = [
    ['Before.\n\n[$$\\frac{a}{b}$$](https://example.com)\n\nAfter.', []],
    ['See [the proof $$a$$ here](https://example.com).', ['the proof', 'here']],
    [
      'Read the gypsy jug [proof that $$\\frac{a}{b}$$ holds](https://example.com) Ёлка Йод now.',
      ['proof that', 'holds'],
    ],
    ['[the $a$ link](https://example.com)', ['the', 'link']],
  ]
  for (const [text, label] of texts) {
    const root = show(text)
    const links = root.querySelectorAll('a')
    expect(links).toHaveLength(1)
    const link = links[0]
    expect(link.getAttribute('href')).toBe('https://example.com')
    for (const part of label) expect(link.textContent).toContain(part)
    expect(link.textContent).toContain('(opens in a new tab)')
    // the formula is drawn inline inside the link, and the link is the only tab stop
    const formulas = root.querySelectorAll('.katex')
    expect(formulas).toHaveLength(1)
    expect(link.contains(formulas[0])).toBe(true)
    expect(root.querySelector('.katex-display')).toBeNull()
    expect(
      formulas[0].closest('[data-formula]')?.getAttribute('tabindex'),
    ).toBe('-1')
    expect(root.querySelector('[role="group"]')).toBeNull()
    cleanup()
  }
  // a link nested in the label (an autolink): no group, and no `a` inside another
  for (const href of ['javascript:alert(1)', 'https://y.example']) {
    const nested = show(`[a <https://a.example> $$b$$](${href})`)
    expect(nested.querySelector('[role="group"]')).toBeNull()
    expect(nested.querySelector('.katex')).not.toBeNull()
    for (const a of nested.querySelectorAll('a'))
      expect(a.querySelector('a')).toBeNull()
  }
})

test('[web-content-items/R4-S16] A `$$` line inside a link label that spans lines is a block, and there is no link', () => {
  const root = show('[see\n$$a$$\nhere](https://example.com)')
  expect(root.querySelector('a')).toBeNull()
  const groups = root.querySelectorAll('[role="group"]')
  expect(groups).toHaveLength(1)
  expect(groups[0].querySelector('.katex-display')).not.toBeNull()
  expect(Array.from(root.querySelectorAll('p'), (p) => p.textContent)).toEqual([
    '[see',
    'here](https://example.com)',
  ])
})

test('[web-content-items/R4-S17] A link inside a kept link is shown as its label', () => {
  const root = show('[see <https://b.com> here](https://a.com)')
  const links = root.querySelectorAll('a')
  expect(links).toHaveLength(1)
  expect(links[0].getAttribute('href')).toBe('https://a.com')
  expect(links[0].querySelector('a')).toBeNull()
  expect(links[0].textContent).toContain('see https://b.com here')
  expect(links[0].textContent).toContain('here')
  expect(links[0].textContent).toContain('(opens in a new tab)')
})

test('[web-content-items/R4-S15] Text over the size cap is shown as plain text', () => {
  const head = '**bold** $x$ '
  const exact = head + 'a'.repeat(100000 - head.length)
  const over =
    head +
    'a'.repeat(100001 - head.length) +
    '\nsecond line [l](https://example.com)'
  expect(exact).toHaveLength(100000)
  expect(over.length).toBeGreaterThan(100000)
  expect(markdownMs(exact)).toBeLessThan(1000)
  expect(markdownMs(over)).toBeLessThan(1000)
  const ok = show(exact)
  expect(ok.querySelector('strong')?.textContent).toBe('bold')
  expect(ok.querySelector('.katex')).not.toBeNull()
  cleanup()
  const capped = show(over)
  expect(capped.children).toHaveLength(1)
  const p = capped.firstElementChild!
  expect(p.tagName).toBe('P')
  expect(p.textContent).toBe(over)
  expect(p.getAttribute('class')).toBe(styles.plain)
  expect(capped.querySelector('br, strong, a, .katex')).toBeNull()
})

test.each([
  ['en', ['Table, scrolls sideways', 'Code, scrolls sideways']],
  [
    'ru',
    [
      'Таблица, прокручивается по горизонтали',
      'Код, прокручивается по горизонтали',
    ],
  ],
])(
  '[web-content-items/R6-S3] Tables and code blocks are keyboard-reachable scroll regions (%s)',
  async (ui, [tableName, codeName]) => {
    await i18next.changeLanguage(ui)
    const root = show(
      '| a |\n| - |\n| 1 |\n\n```\ncode\n```\n\nand `inline` text',
    )
    const regions = Array.from(root.querySelectorAll('[role="group"]'))
    expect(regions.map((r) => r.getAttribute('aria-label'))).toEqual([
      tableName,
      codeName,
    ])
    for (const region of regions) {
      expect(region.getAttribute('tabindex')).toBe('0')
      expect(region.className).toBe(styles.scroll)
    }
    expect(regions[0].querySelector('table')).not.toBeNull()
    expect(regions[1].querySelector('pre code')).not.toBeNull()
    expect(root.querySelector('p code')?.closest('[tabindex]')).toBeNull()
    expect(screen.getAllByRole('group')).toHaveLength(2)
  },
)

test('the text is replaced when it changes, and the root keeps its language', () => {
  const { container, rerender } = render(
    <Content text="one" lang="en" headingLevel={2} />,
  )
  rerender(<Content text="**two**" lang="ru" headingLevel={2} />)
  const root = container.firstElementChild as HTMLElement
  expect(SHOWN(root)).toBe('two')
  expect(root.getAttribute('lang')).toBe('ru')
})

// ---- R5 Formulas ----

const errorNodes = (root: HTMLElement) =>
  Array.from(root.querySelectorAll(`.${styles.formulaError}`))

/** Every formula is drawn inline (R5-S26): text style, the inline wrapper with
 * `tabindex="-1"`, and no formula group (a table's scroll region may be a group). */
function expectInline(root: HTMLElement) {
  const placeholders = Array.from(root.querySelectorAll('[data-formula]'))
  expect(placeholders.length).toBeGreaterThan(0)
  for (const placeholder of placeholders) {
    expect(placeholder.getAttribute('data-formula')).toBe('inline')
    expect(placeholder.getAttribute('tabindex')).toBe('-1')
    expect(placeholder.querySelector('.katex')).not.toBeNull()
  }
  expect(root.querySelector('.katex-display')).toBeNull()
  for (const group of root.querySelectorAll('[role="group"]'))
    expect(group.querySelector('table')).not.toBeNull()
}

/** The display formula groups of a text, each checked as R5-S2 names it. */
function formulaGroups(root: HTMLElement) {
  return Array.from(root.querySelectorAll('[data-formula]'), (placeholder) => {
    expect(placeholder.getAttribute('data-formula')).toBe('display')
    const group = placeholder.parentElement!
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('tabindex')).toBe('0')
    expect(group.getAttribute('aria-label')).toBe('Formula, scrolls sideways')
    expect(
      group.querySelector('.katex-display') ?? errorNodes(group)[0],
    ).toBeTruthy()
    return group
  })
}

/** The TeX source of each formula placeholder: the MathML annotation, or the error node. */
const sources = (root: HTMLElement) =>
  Array.from(
    root.querySelectorAll('[data-formula]'),
    (placeholder) =>
      placeholder.querySelector('annotation')?.textContent ??
      placeholder.querySelector(`.${styles.formulaError}`)?.lastChild
        ?.textContent,
  )

test('[web-content-items/R5-S1] An inline formula is rendered inside a sentence', () => {
  const root = show('The root is $x = \\frac{-b}{2a}$ here.')
  const p = root.querySelector('p')!
  const formulas = p.querySelectorAll('.katex')
  expect(formulas).toHaveLength(1)
  expect(formulas[0].querySelector('.mfrac')).not.toBeNull()
  expect(p.querySelector('.katex-display')).toBeNull()
  expect(p.firstChild?.textContent).toBe('The root is ')
  expect(p.lastChild?.textContent).toBe(' here.')
  expect(SHOWN(root)).not.toContain('$')
  // The MathML annotation keeps the TeX for assistive technology; the drawn part has none.
  expect(p.querySelector('.katex-html')?.textContent).not.toContain('\\frac')
  expect(p.querySelector('.katex-html')?.textContent).not.toContain('{')
})

test('[web-content-items/R5-S2] A display formula is its own block', () => {
  const between = show('gypsy jug\n\n$$\\frac{a}{b}$$\n\nЁлка Йод')
  const alone = show('$$E = mc^2$$')
  for (const root of [between, alone]) {
    const displays = root.querySelectorAll('.katex-display')
    expect(displays).toHaveLength(1)
    const group = displays[0].closest('[role="group"]')!
    expect(group.getAttribute('tabindex')).toBe('0')
    expect(group.getAttribute('aria-label')).toBe('Formula, scrolls sideways')
    expect(group.parentElement).toBe(root)
    expect(SHOWN(root)).not.toContain('$')
  }
  // the paragraphs are separate blocks above and below the group
  const group = between.querySelector('[role="group"]')!
  expect(group.previousElementSibling?.tagName).toBe('P')
  expect(group.previousElementSibling?.textContent).toBe('gypsy jug')
  expect(group.nextElementSibling?.tagName).toBe('P')
  expect(group.nextElementSibling?.textContent).toBe('Ёлка Йод')
})

test('[web-content-items/R5-S26] A `$$` formula inside paragraph text is drawn inline', () => {
  const texts: [string, string, string][] = [
    ['Before $$a^2 + b^2 = c^2$$ after', 'Before ', ' after'],
    ['gypsy $$\\frac{a}{b}$$ jug', 'gypsy ', ' jug'],
    ['a $$x +\ny$$ b', 'a ', ' b'],
  ]
  for (const [text, before, after] of texts) {
    const root = show(text)
    const paragraphs = root.querySelectorAll('p')
    expect(paragraphs).toHaveLength(1)
    expect(root.children).toHaveLength(1)
    const p = paragraphs[0]
    expect(p.querySelectorAll('.katex')).toHaveLength(1)
    expect(p.firstChild?.textContent).toBe(before)
    expect(p.lastChild?.textContent).toBe(after)
    expectInline(root)
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S3] Dollar signs that are not formulas stay text', () => {
  const root = show(
    [
      'It costs $5 and $10 today.',
      '',
      'Pay \\$5 or \\$10.',
      '',
      '$ x $',
      '',
      '$a\\\\$',
      '',
      '`$x$`',
      '',
      '```',
      '$x$',
      '```',
    ].join('\n'),
  )
  const paragraphs = Array.from(root.querySelectorAll('p')).map(
    (p) => p.textContent,
  )
  expect(paragraphs.slice(0, 4)).toEqual([
    'It costs $5 and $10 today.',
    'Pay $5 or $10.',
    '$ x $',
    '$a\\$',
  ])
  expect(root.querySelector('p code')?.textContent).toBe('$x$')
  expect(root.querySelector('pre code')?.textContent).toBe('$x$\n')
  expect(root.querySelector('.katex')).toBeNull()
  expect(errorNodes(root)).toHaveLength(0)
})

test('[web-content-items/R5-S4] An inline formula does not cross a line break', () => {
  const root = show('a $x +\ny$ b')
  expect(root.querySelector('p')?.textContent?.replace(/\s+/g, ' ')).toBe(
    'a $x + y$ b',
  )
  expect(root.querySelector('.katex')).toBeNull()
})

test('[web-content-items/R5-S5] Formulas are drawn by katex.render and never by renderToString', () => {
  const toString = vi.spyOn(katex, 'renderToString')
  const render = vi.spyOn(katex, 'render')
  const root = show('Inline $a+b$ and\n\n$$c^2$$')
  expect(render).toHaveBeenCalledTimes(2)
  expect(render.mock.calls.map((c) => c[0])).toEqual(['a+b', 'c^2'])
  expect(toString).not.toHaveBeenCalled()
  expect(root.querySelectorAll('.katex')).toHaveLength(2)
  vi.restoreAllMocks()
})

const UNTRUSTED = [
  '$\\href{javascript:window.__injected=true}{click}$',
  '$\\url{https://example.com}$',
  '$\\includegraphics{https://example.com/x.png}$',
  '$\\htmlClass{x}{a}$',
  '$\\htmlId{x}{a}$',
  '$\\htmlStyle{color:red}{a}$',
  '$\\htmlData{k=v}{a}$',
  // KaTeX does not call `trust` for these addresses: the source is refused before drawing
  '$\\href{javascript&colon;x}{click}$',
  '$\\url{java&#58script:x}$',
  '$\\includegraphics{a&colon;b}$',
]

test('[web-content-items/R5-S6] Untrusted commands create no link, image or attribute', () => {
  const root = show(UNTRUSTED.join('\n\n'))
  const nodes = errorNodes(root)
  expect(nodes.map((n) => n.lastChild?.textContent)).toEqual(
    UNTRUSTED.map((u) => u.slice(1, -1)),
  )
  expect(root.querySelector('a, img')).toBeNull()
  expect(root.querySelector('[href], [style]')).toBeNull()
  expect(root.querySelector('[style*="red"]')).toBeNull()
  expect(root.querySelector('.x, [id="x"], [data-k]')).toBeNull()
  expect(root.querySelector('.katex')).toBeNull()
  activate(root)
  expect(window.__injected).toBeUndefined()
})

test('[web-content-items/R5-S7] A self-recursive macro stops at the expansion limit', () => {
  const root = show('$\\def\\a{\\a\\a}\\a$\n\n$\\def\\a{\\a}\\a$\n\nafter')
  expect(errorNodes(root).map((n) => n.lastChild?.textContent)).toEqual([
    '\\def\\a{\\a\\a}\\a',
    '\\def\\a{\\a}\\a',
  ])
  expect(root.lastElementChild?.textContent).toBe('after')
})

test('[web-content-items/R5-S7] KaTeX is given the expansion and size limits', () => {
  const render = vi.spyOn(katex, 'render')
  show('$x$ and\n\n$$y$$')
  expect(render).toHaveBeenCalledTimes(2)
  const [first, second] = render.mock.calls.map((c) => c[2]!)
  for (const options of [first, second]) {
    expect(options).toMatchObject({
      throwOnError: true,
      maxExpand: 100,
      maxSize: 10,
      strict: 'ignore',
      output: 'htmlAndMathml',
    })
    expect(typeof options.trust).toBe('function')
  }
  expect([first.displayMode, second.displayMode]).toEqual([false, true])
  expect(first.macros).not.toBe(second.macros)
  vi.restoreAllMocks()
})

test('[web-content-items/R5-S8] A huge size is passed to KaTeX with the size limit', () => {
  const render = vi.spyOn(katex, 'render')
  show('$\\rule{1000em}{1em}$ and $\\hspace{1000em}x$')
  expect(render).toHaveBeenCalledTimes(2)
  for (const call of render.mock.calls) expect(call[2]?.maxSize).toBe(10)
  vi.restoreAllMocks()
})

test.each([
  ['en', 'Formula error:'],
  ['ru', 'Ошибка в формуле:'],
])(
  '[web-content-items/R5-S9] A broken formula shows its source in an error node (%s)',
  async (ui, prefix) => {
    await i18next.changeLanguage(ui)
    const root = show('Before $\\frac{1}{$ and $\\fraq{1}{2}$ after.')
    const nodes = errorNodes(root)
    expect(nodes).toHaveLength(2)
    expect(nodes.map((n) => n.lastChild?.textContent)).toEqual([
      '\\frac{1}{',
      '\\fraq{1}{2}',
    ])
    for (const node of nodes) {
      expect(node.hasAttribute('title')).toBe(false)
      expect(node.querySelector('*')?.textContent?.trim()).toBe(prefix)
      expect(node.querySelector('*')?.className).toBe(styles.visuallyHidden)
      expect(node.lastChild?.nodeType).toBe(Node.TEXT_NODE)
    }
    const text = root.querySelector('p')!.textContent!
    expect(text).toContain('Before ')
    expect(text).toContain(' and ')
    expect(text).toContain(' after.')
  },
)

test('[web-content-items/R5-S9] A source with markup is shown as text', () => {
  const root = show('$<img src=x onerror=1>$')
  expect(root.querySelector('img')).toBeNull()
  expect(root.textContent).toContain('<img src=x onerror=1>')
  expect(root.querySelector('p')?.textContent).toContain('x')
})

test('[web-content-items/R5-S10] KaTeX logs no console warnings', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const root = show('$\\text{скорость}$ $é$ $\\htmlClass{x}{a}$ $x_a_b$', 'ru')
  expect(warn).not.toHaveBeenCalled()
  expect(error).not.toHaveBeenCalled()
  expect(errorNodes(root).map((n) => n.lastChild?.textContent)).toEqual([
    '\\htmlClass{x}{a}',
    'x_a_b', // a double subscript is a real KaTeX error
  ])
  vi.restoreAllMocks()
})

test('[web-content-items/R5-S11] Cyrillic text inside a formula is rendered', () => {
  const root = show('$v = \\frac{\\text{путь}}{\\text{время}}$', 'ru')
  expect(errorNodes(root)).toHaveLength(0)
  const text = root.querySelector('.katex-html')!.textContent!
  expect(text).toContain('путь')
  expect(text).toContain('время')
  expect(root.querySelector('.katex-html .text')).not.toBeNull()
})

test('[web-content-items/R5-S13] An error that is not a parse error is caught per formula', () => {
  const original = katex.render.bind(katex)
  vi.spyOn(katex, 'render').mockImplementation((tex, el, options) => {
    if (tex === 'x^{x^{x}}')
      throw new RangeError('Maximum call stack size exceeded')
    original(tex, el, options)
  })
  const root = show('Before $x^{x^{x}}$ and $y$ after')
  vi.restoreAllMocks()
  expect(errorNodes(root).map((n) => n.lastChild?.textContent)).toEqual([
    'x^{x^{x}}',
  ])
  expect(root.querySelectorAll('.katex')).toHaveLength(1)
  const text = root.querySelector('p')!.textContent!
  expect(text).toContain('Before ')
  expect(text).toContain(' and ')
  expect(text).toContain(' after')
})

test('[web-content-items/R5-S13] A formula of 990 nested brace pairs does not throw', () => {
  const tex = `${'{'.repeat(990)}x${'}'.repeat(990)}`
  // jsdom builds a 990-deep tree in `katex.render` in about 2.5 s alone (12 ms for
  // `renderToString`) and in 3 to 17 s under 10 CPU burners, so the timeout is 60 s; the
  // one-second bound is proven in a browser.
  const root = show(`a $${tex}$ b`)
  expect(root.querySelectorAll('.katex').length + errorNodes(root).length).toBe(
    1,
  )
}, 60000)

test('[web-content-items/R5-S14] A display formula may span lines inside one paragraph', () => {
  const root = show('before\n$$\nE = mc^2\n$$\nafter')
  expect(root.querySelectorAll('.katex-display')).toHaveLength(1)
  expect(root.textContent).not.toContain('$')
  expect(
    Array.from(root.children, (child) => child.tagName + child.textContent),
  ).toEqual(['Pbefore', expect.stringMatching(/^DIV/), 'Pafter'])
  expect(formulaGroups(root)).toHaveLength(1)
  expect(sources(root)).toEqual(['E = mc^2'])
  const blank = show('$$\n\nE = mc^2\n\n$$')
  expect(blank.querySelector('.katex')).toBeNull()
  expect(blank.textContent).toContain('$$')
  // an inline `$...$` formula still does not cross a line break (R5-S4)
  expect(show('a $x +\ny$ b').querySelector('.katex')).toBeNull()
  const block = show('$$\n- a\n$$')
  expect(block.querySelectorAll('.katex')).toHaveLength(1)
  expect(formulaGroups(block)).toHaveLength(1)
  expect(block.querySelector('li')).toBeNull()
  expect(block.textContent).not.toContain('$')
})

test('[web-content-items/R5-S15] A formula over the length cap stays text', () => {
  const at = 'x'.repeat(2000)
  const over = 'x'.repeat(2001)
  const text = [
    `a $${at}$ b`,
    `c $${over}$ d`,
    `e $$${at}$$ f`,
    `g $$${over}$$ h`,
    `$$${at}$$`,
    `$$${over}$$`,
    'i',
  ].join('\n\n')
  expect(markdownMs(text)).toBeLessThan(1000)
  const root = show(text)
  const [p1, p2, p3, p4, p5, p6] = Array.from(root.querySelectorAll('p'))
  expect(p1.querySelector('.katex')).not.toBeNull()
  // a `$$` formula in a sentence is drawn inline
  expect(p3.querySelector('.katex')).not.toBeNull()
  expect(p3.querySelector('.katex-display')).toBeNull()
  expect(p3.textContent).toContain('e ')
  expect(p3.textContent).toContain(' f')
  expect(p2.querySelector('.katex')).toBeNull()
  expect(p2.textContent).toBe(`c $${over}$ d`)
  expect(p4.querySelector('.katex')).toBeNull()
  expect(p4.textContent).toBe(`g $$${over}$$ h`)
  expect(p1.textContent).toContain('a ')
  expect(p1.textContent).toContain(' b')
  // on its own line, 2000 characters is a display formula in its group; 2001 stays text
  const groups = root.querySelectorAll('[role="group"]')
  expect(groups).toHaveLength(1)
  expect(groups[0].querySelector('.katex-display')).not.toBeNull()
  expect(p5.querySelector('.katex')).toBeNull()
  expect(p5.textContent).toBe(`$$${over}$$`)
  expect(p6.textContent).toBe('i')
})

test('[web-content-items/R5-S16] A macro defined in one formula does not reach another', () => {
  const root = show('$\\gdef\\q{1}$ then $\\q$')
  expect(root.querySelectorAll('.katex')).toHaveLength(1)
  expect(errorNodes(root).map((n) => n.lastChild?.textContent)).toEqual(['\\q'])
  const second = show('$\\q$')
  expect(errorNodes(second).map((n) => n.lastChild?.textContent)).toEqual([
    '\\q',
  ])
})

test('[web-content-items/R5-S14] Lines that start with `- `, `+ `, `>` or `#` inside a `$$` block are formula text', () => {
  const list = show('$$\n- a\n+ b\n> c\nx\n$$')
  expect(formulaGroups(list)).toHaveLength(1)
  expect(sources(list)).toEqual(['- a\n+ b\n> c\nx'])
  expect(list.querySelector('ul, ol, li, blockquote')).toBeNull()

  const heading = show('$$\n# d\nx\n$$')
  expect(formulaGroups(heading)).toHaveLength(1)
  expect(errorNodes(heading).map((n) => n.lastChild?.textContent)).toEqual([
    '# d\nx',
  ])
  expect(heading.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull()

  // source on the `$$` lines: the opening `$$` starts its line, the closing one ends it
  const aligned = show(
    'before\n$$\\begin{aligned}\na &= b \\\\\n- c &= d\n\\end{aligned}$$\nafter',
  )
  expect(
    Array.from(aligned.children, (child) => child.tagName + child.textContent),
  ).toEqual(['Pbefore', expect.stringMatching(/^DIV/), 'Pafter'])
  expect(formulaGroups(aligned)).toHaveLength(1)
  expect(sources(aligned)).toEqual([
    '\\begin{aligned}\na &= b \\\\\n- c &= d\n\\end{aligned}',
  ])
  expect(aligned.querySelector('ul, ol, li')).toBeNull()
  expect(SHOWN(aligned)).not.toContain('$')

  for (const [text, source] of [
    ['$$a +\n+ b\n$$', 'a +\n+ b'],
    ['$$\n> a +\nb$$', '> a +\nb'],
  ]) {
    const root = show(text)
    expect(formulaGroups(root)).toHaveLength(1)
    expect(sources(root)).toEqual([source])
    expect(root.querySelector('ul, ol, li, blockquote')).toBeNull()
    expect(SHOWN(root)).not.toContain('$')
  }
})

/** The tag names of an element's children, the formula group written as `G`. */
const shape = (element: Element) =>
  Array.from(element.children, (child) =>
    child.getAttribute('role') === 'group' &&
    child.querySelector('[data-formula]')
      ? 'G'
      : child.tagName,
  )

const FRAC = '$$\\frac{a}{b}$$'

test('[web-content-items/R5-S17] A display formula at the start or the end of the content', () => {
  for (const [text, expected] of [
    [FRAC, ['G']],
    [`${FRAC}\n\ngypsy jug`, ['G', 'P']],
    [`gypsy jug\n\n${FRAC}`, ['P', 'G']],
  ] as const) {
    const root = show(text)
    expect(formulaGroups(root)).toHaveLength(1)
    expect(shape(root)).toEqual(expected)
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
  for (const [text, wrapper] of [
    [`- ${FRAC}`, 'LI'],
    [`> ${FRAC}`, 'BLOCKQUOTE'],
  ]) {
    const root = show(text)
    const [group] = formulaGroups(root)
    expect(group.parentElement?.tagName).toBe(wrapper)
    expect(shape(group.parentElement!)).toEqual(['G'])
    expect(root.children).toHaveLength(1)
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S18] A display formula next to a heading', () => {
  const root = show(`## Ёлка Йод\n\n${FRAC}\n\n## Gypsy jug\n\ngypsy jug`)
  expect(formulaGroups(root)).toHaveLength(1)
  expect(shape(root)).toEqual(['H2', 'G', 'H3', 'P'])
  expect(SHOWN(root)).not.toContain('$')
})

test('[web-content-items/R5-S19] A display formula next to a code block, a table or a thematic break', () => {
  const root = show(
    [
      'gypsy jug',
      FRAC,
      '```\ngypsy jug\n```',
      FRAC,
      '| Ёлка | Йод |\n|---|---|\n| a | b |',
      FRAC,
      '---',
      FRAC,
    ].join('\n\n'),
  )
  expect(formulaGroups(root)).toHaveLength(4)
  expect(shape(root)).toEqual(['P', 'G', 'DIV', 'G', 'DIV', 'G', 'HR', 'G'])
  expect(root.children[2].querySelector('pre code')).not.toBeNull()
  expect(root.children[4].querySelector('table')).not.toBeNull()
  expect(SHOWN(root)).not.toContain('$')
  cleanup()

  const tight = show(`- ${FRAC}\n  \`\`\`\n  gypsy jug\n  \`\`\`\n- Ёлка Йод`)
  const items = tight.querySelectorAll('li')
  expect(items).toHaveLength(2)
  expect(formulaGroups(tight)).toHaveLength(1)
  expect(shape(items[0])).toEqual(['G', 'DIV'])
  expect(items[0].querySelector('pre code')?.textContent).toBe('gypsy jug\n')
  expect(items[1].textContent).toBe('Ёлка Йод')
})

test('[web-content-items/R5-S20] Two display formulas in a row', () => {
  const root = show('gypsy jug\n\n$$a$$\n$$b$$\n\n$$c$$\n\nЁлка Йод')
  expect(formulaGroups(root)).toHaveLength(3)
  expect(shape(root)).toEqual(['P', 'G', 'G', 'G', 'P'])
  expect(sources(root)).toEqual(['a', 'b', 'c'])
  expect(SHOWN(root)).not.toContain('$')
})

test('[web-content-items/R5-S21] A display formula as a block of a list item', () => {
  // [text, the item that holds the formula, its text before and after the formula]
  const lists: [string, number, number, string, string][] = [
    [`1. gypsy jug\n2. ${FRAC}\n3. Ёлка Йод`, 3, 1, '', ''],
    [`- gypsy jug\n\n- ${FRAC}\n\n- Ёлка Йод`, 3, 1, '', ''],
    [`- ${FRAC}\n  gypsy jug\n- Ёлка Йод`, 2, 0, '', 'gypsy jug'],
    [`- gypsy jug\n  ${FRAC}\n  Ёлка Йод`, 1, 0, 'gypsy jug', 'Ёлка Йод'],
    [`- gypsy jug\n  ${FRAC}\n- Ёлка Йод`, 2, 0, 'gypsy jug', ''],
  ]
  for (const [text, count, at, before, after] of lists) {
    const root = show(text, 'ru')
    const items = root.querySelectorAll('li')
    expect(items).toHaveLength(count)
    const [group] = formulaGroups(root)
    expect(group.parentElement).toBe(items[at])
    const around = (
      node: ChildNode | null,
      step: 'previousSibling' | 'nextSibling',
    ) => {
      let text = ''
      for (; node; node = node[step]) text += node.textContent
      return text.trim()
    }
    expect(around(group.previousSibling, 'previousSibling')).toBe(before)
    expect(around(group.nextSibling, 'nextSibling')).toBe(after)
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S22] A display formula followed by a nested list in the same item', () => {
  for (const [text, at, nested] of [
    [`- gypsy jug\n- ${FRAC}\n  - Ёлка Йод\n- three`, 1, 'UL'],
    ['- $$a$$\n  - gypsy jug', 0, 'UL'],
    ['- $$a$$\n\n  - Ёлка', 0, 'UL'],
    ['- $$a$$\n  1. gypsy jug', 0, 'OL'],
  ] as const) {
    const root = show(text)
    const [group] = formulaGroups(root)
    const item = root.querySelector('ul')!.children[at]
    expect(group.parentElement).toBe(item)
    expect(group.nextElementSibling?.tagName).toBe(nested)
    expect(group.nextElementSibling?.querySelector('[data-formula]')).toBeNull()
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S23] A display formula as the first block of a nested item', () => {
  for (const text of [
    '- gypsy jug\n\n  - $$a$$\n- Ёлка Йод',
    '- gypsy jug\n  - $$a$$\n- Ёлка Йод',
  ]) {
    const root = show(text)
    const [group] = formulaGroups(root)
    const nestedItem = group.parentElement!
    expect(nestedItem.tagName).toBe('LI')
    expect(nestedItem.firstElementChild).toBe(group)
    const outer = root.querySelector(':scope > ul')!.children
    expect(outer).toHaveLength(2)
    expect(outer[0].contains(group)).toBe(true)
    expect(outer[0].textContent).toContain('gypsy jug')
    expect(outer[1].textContent?.trim()).toBe('Ёлка Йод')
    cleanup()
  }
})

test('[web-content-items/R5-S24] A display formula that ends a list, followed by a paragraph', () => {
  const root = show(`- gypsy jug\n- ${FRAC}\n\nЁлка Йод`)
  const [group] = formulaGroups(root)
  expect(shape(root)).toEqual(['UL', 'P'])
  expect(group.parentElement).toBe(root.querySelector('li:last-child'))
  expect(root.lastElementChild?.textContent).toBe('Ёлка Йод')
})

test('[web-content-items/R5-S25] A display formula in a block quote', () => {
  const first = show(`gypsy jug\n\n> ${FRAC}\n> Ёлка Йод`)
  expect(formulaGroups(first)).toHaveLength(1)
  expect(shape(first)).toEqual(['P', 'BLOCKQUOTE'])
  expect(shape(first.querySelector('blockquote')!)).toEqual(['G', 'P'])
  cleanup()
  const between = show(`> gypsy jug\n> ${FRAC}\n> Ёлка Йод`)
  expect(formulaGroups(between)).toHaveLength(1)
  expect(shape(between.querySelector('blockquote')!)).toEqual(['P', 'G', 'P'])
  expect(SHOWN(between)).not.toContain('$')
})

test('[web-content-items/R5-S33] A display formula after a nested list in the same item', () => {
  const root = show(`- gypsy jug\n  - Ёлка Йод\n  ${FRAC}\n- three`)
  const [group] = formulaGroups(root)
  const items = root.querySelector(':scope > ul')!.children
  expect(items).toHaveLength(2)
  expect(group.parentElement).toBe(items[0])
  expect(group.previousElementSibling?.tagName).toBe('UL')
  expect(group.previousElementSibling?.textContent?.trim()).toBe('Ёлка Йод')
  expect(items[1].textContent).toBe('three')
  expect(SHOWN(root)).not.toContain('$')
})

test('[web-content-items/R5-S33] A multi-line display formula after a nested list stays a group in the item', () => {
  // the opening line is outdented from the nested item, so it ends that item's text
  for (const [text, source] of [
    [
      '- gypsy jug\n  - Ёлка Йод\n  $$\n  \\frac{a}{b}\n  $$\n- three',
      '\\frac{a}{b}',
    ],
    [
      '- gypsy jug\n  - Ёлка Йод\n  $$\\begin{aligned}\n  a &= b\n  \\end{aligned}$$\n- three',
      '\\begin{aligned}\na &= b\n\\end{aligned}',
    ],
  ]) {
    const root = show(text)
    expect(root.querySelector('[data-formula="inline"]')).toBeNull()
    const [group] = formulaGroups(root)
    const items = root.querySelector(':scope > ul')!.children
    expect(items).toHaveLength(2)
    expect(group.parentElement).toBe(items[0])
    expect(group.previousElementSibling?.tagName).toBe('UL')
    expect(group.previousElementSibling?.textContent?.trim()).toBe('Ёлка Йод')
    expect(items[1].textContent).toBe('three')
    expect(sources(root)).toEqual([source])
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S14] A multi-line display formula at column 0 after a list item ends the list as the one-line form does', () => {
  for (const text of [
    '1. Solve:\n$$x^2 = 4$$\n2. next',
    '1. Solve:\n$$\nx^2 = 4\n$$\n2. next',
  ]) {
    const root = show(text)
    expect(root.querySelector('[data-formula="inline"]')).toBeNull()
    expect(formulaGroups(root)).toHaveLength(1)
    expect(shape(root)).toEqual(['OL', 'G', 'OL'])
    expect(root.children[0].textContent?.trim()).toBe('Solve:')
    expect(root.children[2].getAttribute('start')).toBe('2')
    expect(root.children[2].textContent?.trim()).toBe('next')
    expect(sources(root)).toEqual(['x^2 = 4'])
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S25] A multi-line display formula after a list in a block quote is a group in the quote', () => {
  for (const text of ['> - a\n> $$x$$', '> - a\n> $$\n> x\n> $$']) {
    const root = show(text)
    expect(root.querySelector('[data-formula="inline"]')).toBeNull()
    const [group] = formulaGroups(root)
    expect(group.parentElement?.tagName).toBe('BLOCKQUOTE')
    expect(shape(group.parentElement!)).toEqual(['UL', 'G'])
    expect(root.querySelector('li')?.textContent).toBe('a')
    expect(sources(root)).toEqual(['x'])
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S27] A `$$` formula inside emphasis is drawn inline', () => {
  for (const text of [`**gypsy ${FRAC} jug**`, `*${FRAC}*`, 'x **$$a$$** y']) {
    const root = show(text)
    expectInline(root)
    for (const placeholder of root.querySelectorAll('[data-formula]'))
      expect(placeholder.closest('strong, em')).not.toBeNull()
    expect(root.querySelector('[role="group"]')).toBeNull()
    cleanup()
  }
  const lines = show('**gypsy\n$$a$$\njug**')
  expect(formulaGroups(lines)).toHaveLength(1)
  expect(lines.querySelector('strong')).toBeNull()
  expect(Array.from(lines.querySelectorAll('p'), (p) => p.textContent)).toEqual(
    ['**gypsy', 'jug**'],
  )
})

test('[web-content-items/R5-S28] A `$$` formula inside a heading is drawn inline', () => {
  for (const text of [`## Area ${FRAC} of Ёлка`, '## $$a$$']) {
    const root = show(text)
    expect(root.children).toHaveLength(1)
    expect(root.firstElementChild?.tagName).toBe('H2')
    expectInline(root)
    expect(root.querySelector('[role="group"]')).toBeNull()
    cleanup()
  }
})

test('[web-content-items/R5-S29] A `$$` formula inside a table cell is drawn inline', () => {
  const root = show(`| Ёлка | ${FRAC} |\n|---|---|\n| gypsy | jug |`)
  expectInline(root)
  const cells = root.querySelectorAll('th')
  expect(cells[1].querySelector('[data-formula]')).not.toBeNull()
  const groups = root.querySelectorAll('[role="group"]')
  expect(groups).toHaveLength(1)
  expect(groups[0].getAttribute('aria-label')).toBe('Table, scrolls sideways')
})

test('[web-content-items/R5-S30] A line that starts with `$$` and has text after the closing `$$` is a paragraph', () => {
  for (const [text, formulas, after] of [
    [`${FRAC} gypsy jug`, 1, ' gypsy jug'],
    ['$$a$$ $$b$$', 2, ''],
    ['$$\\begin{aligned}\na &= b\n\\end{aligned}$$ (1)', 1, ' (1)'],
    ['$$\na\n$$ (1)', 1, ' (1)'],
  ] as const) {
    const root = show(text)
    expect(shape(root)).toEqual(['P'])
    expect(root.querySelectorAll('.katex')).toHaveLength(formulas)
    expectInline(root)
    expect(root.querySelector('[role="group"]')).toBeNull()
    if (after)
      expect(root.firstElementChild?.lastChild?.textContent).toBe(after)
    expect(SHOWN(root)).not.toContain('$')
    cleanup()
  }
})

test('[web-content-items/R5-S31] A `$$` that does not make a formula stays text', () => {
  const unclosed = show('$$\\frac{a}{b}\ngypsy jug\n\nЁлка Йод\n\n$$c$$')
  expect(shape(unclosed)).toEqual(['P', 'P', 'G'])
  expect(unclosed.children[0].textContent).toBe('$$\\frac{a}{b}\ngypsy jug')
  expect(unclosed.children[0].querySelector('[data-formula]')).toBeNull()
  expect(unclosed.children[1].textContent).toBe('Ёлка Йод')
  expect(formulaGroups(unclosed)).toHaveLength(1)
  expect(sources(unclosed)).toEqual(['c'])
  cleanup()

  for (const text of ['$$ $$', '$$\n$$']) {
    const root = show(text)
    expect(root.textContent).toBe(text)
    expect(
      root.querySelector('.katex, [data-formula], [role="group"]'),
    ).toBeNull()
    cleanup()
  }

  const indented = show('    $$a$$')
  expect(indented.querySelector('pre code')?.textContent).toBe('$$a$$\n')
  expect(indented.querySelector('.katex, [data-formula]')).toBeNull()
  cleanup()

  const blank = show('$$\\begin{aligned}\na &= b\n\n\\end{aligned}$$')
  expect(Array.from(blank.children, (p) => p.tagName + p.textContent)).toEqual([
    'P$$\\begin{aligned}\na &= b',
    'P\\end{aligned}$$',
  ])
  expect(
    blank.querySelector('.katex, [data-formula], [role="group"]'),
  ).toBeNull()
})

test('[web-content-items/R5-S31] An unclosed `$$` in a list item takes no following item', () => {
  const root = show('- $$x\n- y$$\n- z')
  expect(shape(root)).toEqual(['UL'])
  expect(
    Array.from(root.querySelectorAll('li'), (li) => li.textContent),
  ).toEqual(['$$x', 'y$$', 'z'])
  expect(
    root.querySelector('.katex, [data-formula], [role="group"]'),
  ).toBeNull()
})

test('[web-content-items/R5-S31] A lazy line ends the search of an unclosed `$$` in a block quote', () => {
  const root = show('> $$\na\n> $$')
  expect(shape(root)).toEqual(['BLOCKQUOTE'])
  expect(shape(root.firstElementChild!)).toEqual(['P'])
  expect(root.querySelector('[role="group"]')).toBeNull()
})
