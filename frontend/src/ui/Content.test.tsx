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
  const alone = show(
    'Before.\n\n[$$\\frac{a}{b}$$](https://example.com)\n\nAfter.',
  )
  expect(alone.querySelector('a')).toBeNull()
  const groups = alone.querySelectorAll('[role="group"]')
  expect(groups).toHaveLength(1)
  expect(groups[0].getAttribute('tabindex')).toBe('0')
  expect(groups[0].getAttribute('aria-label')).toBeTruthy()
  expect(alone.querySelector('[tabindex="-1"]')).toBeNull()

  const inText = show('See [the proof $$a$$ here](https://example.com).')
  expect(inText.querySelector('a')).toBeNull()
  expect(inText.querySelectorAll('[role="group"]')).toHaveLength(1)
  expect(inText.textContent).toContain('See the proof')
  expect(inText.textContent).toContain('here.')
  // a link with an inline formula only is still a link
  expect(
    show('[the $a$ link](https://example.com)').querySelector('a'),
  ).not.toBeNull()
  // a link nested in the label (an autolink) does not take the formula into its own `a`
  for (const href of ['javascript:alert(1)', 'https://y.example']) {
    const nested = show(`[a <https://a.example> $$b$$](${href})`)
    expect(nested.querySelectorAll('[role="group"]')).toHaveLength(1)
    for (const a of nested.querySelectorAll('a'))
      expect(a.querySelector('[role="group"]')).toBeNull()
  }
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
  const root = show('$$E = mc^2$$\n\nBefore $$a^2 + b^2 = c^2$$ after')
  const displays = root.querySelectorAll('.katex-display')
  expect(displays).toHaveLength(2)
  for (const display of displays) {
    const group = display.closest('[role="group"]')!
    expect(group.getAttribute('tabindex')).toBe('0')
    expect(group.getAttribute('aria-label')).toBe('Formula, scrolls sideways')
  }
  expect(SHOWN(root)).not.toContain('$')
  const second = root.querySelectorAll('p')[1]
  expect(second.firstChild?.textContent).toBe('Before ')
  expect(second.lastChild?.textContent).toBe(' after')
})

test('[web-content-items/R5-S2] A display formula that closes or opens a list item gets room only toward a neighbouring item', () => {
  const room = (text: string) =>
    Array.from(
      show(text).querySelectorAll('[class*="formulaScroll"]'),
      (element) => [
        element.className.includes('formulaRoomBefore'),
        element.className.includes('formulaRoomAfter'),
      ],
    )
  expect(room('1. one\n2. $$a$$\n3. three')).toEqual([[true, true]])
  expect(room('- $$a$$\n- two')).toEqual([[false, true]])
  expect(room('- one\n- $$a$$')).toEqual([[true, false]])
  expect(room('- $$a$$')).toEqual([[false, false]])
  expect(room('- one\n\n- $$a$$\n\n- three')).toEqual([[true, true]])
  expect(room('- one\n- before $$a$$ after\n- three')).toEqual([[false, false]])
  expect(room('para\n\n$$a$$\n\nnext')).toEqual([[false, false]])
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
  show('$x$ and $$y$$')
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
  // jsdom builds a 990-deep tree in 1 to 3 s; the one-second bound is proven in a browser.
  const root = show(`a $${tex}$ b`)
  expect(root.querySelectorAll('.katex').length + errorNodes(root).length).toBe(
    1,
  )
}, 20000)

test('[web-content-items/R5-S14] A display formula may span lines inside one paragraph', () => {
  const root = show('before\n$$\nE = mc^2\n$$\nafter')
  expect(root.querySelectorAll('.katex-display')).toHaveLength(1)
  expect(root.textContent).not.toContain('$')
  expect(root.querySelectorAll('p')).toHaveLength(1)
  const blank = show('$$\n\nE = mc^2\n\n$$')
  expect(blank.querySelector('.katex')).toBeNull()
  expect(blank.textContent).toContain('$$')
  const block = show('$$\n- a\n$$')
  expect(block.querySelector('.katex')).toBeNull()
  expect(block.querySelector('li')).not.toBeNull()
  expect(block.textContent).toContain('$$')
})

test('[web-content-items/R5-S15] A formula over the length cap stays text', () => {
  const at = 'x'.repeat(2000)
  const over = 'x'.repeat(2001)
  expect(
    markdownMs(
      `a $${at}$ b\n\nc $${over}$ d\n\ne $$${at}$$ f\n\ng $$${over}$$ h`,
    ),
  ).toBeLessThan(1000)
  const root = show(
    `a $${at}$ b\n\nc $${over}$ d\n\ne $$${at}$$ f\n\ng $$${over}$$ h`,
  )
  const [p1, p2, p3, p4] = Array.from(root.querySelectorAll('p'))
  expect(p1.querySelector('.katex')).not.toBeNull()
  expect(p3.querySelector('.katex-display')).not.toBeNull()
  expect(p2.querySelector('.katex')).toBeNull()
  expect(p2.textContent).toBe(`c $${over}$ d`)
  expect(p4.querySelector('.katex')).toBeNull()
  expect(p4.textContent).toBe(`g $$${over}$$ h`)
  expect(p1.textContent).toContain('a ')
  expect(p1.textContent).toContain(' b')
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
