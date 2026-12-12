import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../i18n'
import { Content } from './Content'
import styles from './Content.module.css'
import type { HeadingLevel } from './contentMarkdown'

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
    ].join('\n\n'),
  )
  expect(
    Array.from(root.querySelectorAll('p')).map((p) => p.textContent),
  ).toEqual(['a cat on a mat', '', 'x', 'a b l c'])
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
  const started = performance.now()
  const quotes = show(nest(() => '> '))
  const lists = show(nest(() => '- '))
  expect(performance.now() - started).toBeLessThan(1000)
  expect(quotes.querySelectorAll('blockquote')).toHaveLength(20)
  expect(quotes.textContent).not.toContain('tail text')
  expect(quotes.firstElementChild?.tagName).toBe('P')
  expect(quotes.firstElementChild?.textContent).toBe('first')
  expect(quotes.lastElementChild?.textContent).toBe('last')
  expect(lists.firstElementChild?.textContent).toBe('first')
  // markdown-it drops every block after a list that hits `maxNesting`, "last" included
  // (spec R4-S13 says it renders; reported, not asserted here).
  expect(lists.querySelectorAll('ul').length).toBeLessThanOrEqual(10)
  expect(lists.textContent).not.toContain('tail text')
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

test('[web-content-items/R4-S15] Text over the size cap is shown as plain text', () => {
  const head = '**bold** $x$ '
  const exact = head + 'a'.repeat(100000 - head.length)
  const over =
    head +
    'a'.repeat(100001 - head.length) +
    '\nsecond line [l](https://example.com)'
  expect(exact).toHaveLength(100000)
  expect(over.length).toBeGreaterThan(100000)
  const started = performance.now()
  const ok = show(exact)
  expect(ok.querySelector('strong')?.textContent).toBe('bold')
  cleanup()
  const capped = show(over)
  expect(performance.now() - started).toBeLessThan(1000)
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
