import { expect, test } from 'vitest'
import styles from './Content.module.css'
import { MAX_TEXT_LENGTH, renderContentHtml } from './contentMarkdown'

const labels = {
  uiLang: 'en',
  opensInNewTab: '(opens in a new tab)',
  scrollTable: 'Table, scrolls sideways',
  scrollCode: 'Code, scrolls sideways',
  scrollFormula: 'Formula, scrolls sideways',
}

const html = (text: string) => renderContentHtml(labels, text, 2)

test('[web-content-items/R4-S14] The Markdown HTML string has alignment classes and no style attribute', () => {
  const out = html('| a | b | c | d |\n|:--|--:|:-:|--|\n| 1 | 2 | 3 | 4 |')
  expect(out).not.toMatch(/style=/i)
  expect(out).toContain(`<th class="${styles.alignStart}">a</th>`)
  expect(out).toContain(`<td class="${styles.alignEnd}">2</td>`)
  expect(out).toContain(`<td class="${styles.alignCenter}">3</td>`)
  expect(out).toContain('<td>4</td>')
})

test('[web-content-items/R4-S15] The text cap is exactly 100000 characters', () => {
  expect(MAX_TEXT_LENGTH).toBe(100000)
  const head = '**bold** '
  expect(html(head + 'a'.repeat(100000 - head.length))).toContain(
    '<strong>bold</strong>',
  )
  const over = html(head + 'a'.repeat(100001 - head.length))
  expect(over).toBe(
    `<p class="${styles.plain}">${head}${'a'.repeat(100001 - head.length)}</p>`,
  )
})

test('[web-content-items/R4-S4] Markup characters in plain text are escaped', () => {
  const over = html('<script>x</script>'.padEnd(100001, ' '))
  expect(over).toContain('&lt;script&gt;')
  expect(over).not.toContain('<script')
})

test('[web-content-items/R4-S9] No heading has an id and none is deeper than h6', () => {
  const out = html('###### a\n\n###### b')
  expect(out).not.toContain('id=')
  expect(out).toContain('<h2>a</h2>')
  expect(out).toContain('<h3>b</h3>')
})

test('[web-content-items/R5-S5] The Markdown HTML string holds placeholders, no KaTeX markup and no style attribute', () => {
  const out = html(
    'Inline $a < b$ and\n\n$$c^2$$\n\n| a | b |\n|:--|--:|\n| 1 | 2 |',
  )
  expect(out).not.toMatch(/style=/i)
  expect(out).not.toContain('katex')
  expect(out).toContain('data-formula="inline">a &lt; b</span>')
  expect(out).toContain('data-formula="display">c^2</span>')
})

test('[web-content-items/R5-S3] The delimiter rules leave currency and escapes as text', () => {
  for (const text of ['costs $5 and $10 today', '$ x $', '$a\\\\$', '`$x$`']) {
    expect(html(text)).not.toContain('data-formula')
  }
  expect(html('Pay \\$5 or \\$10.')).toContain('Pay $5 or $10.')
})

test('[web-content-items/R5-S32] Parsing `$$` stays linear in the length of the text', () => {
  // A short sample of each input builds the cached markdown-it instance and warms up the
  // paths it takes, so only the parse is timed; the best of three runs leaves out a pause of
  // the runner. The cost is linear, so neither hides a rule that is not.
  const timed = (text: string) => {
    html(text.slice(0, 1000))
    let best = { out: '', ms: Infinity }
    for (let run = 0; run < 3; run++) {
      const started = performance.now()
      const out = html(text)
      const ms = performance.now() - started
      if (ms < best.ms) best = { out, ms }
    }
    return best
  }
  const sameLine = '$$a$$ '.repeat(16667).slice(0, 100000)
  const opening = '$$x\n'.repeat(25000)
  expect(sameLine).toHaveLength(100000)
  expect(opening).toHaveLength(100000)

  const first = timed(sameLine)
  expect(first.ms).toBeLessThan(100)
  expect(first.out.match(/data-formula="inline">a</g)).toHaveLength(16666)
  expect(first.out).not.toContain('data-formula="display"')
  expect(first.out).not.toContain('role="group"')

  expect(timed(opening).ms).toBeLessThan(100)
})

test('[web-content-items/R5-S15] The cap is 2000 characters of source', () => {
  expect(html(`$${'x'.repeat(2000)}$`)).toContain('data-formula')
  expect(html(`$${'x'.repeat(2001)}$`)).not.toContain('data-formula')
  expect(html(`$$${'x'.repeat(2000)}$$`)).toContain('data-formula')
  expect(html(`$$${'x'.repeat(2001)}$$`)).not.toContain('data-formula')
})
