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
