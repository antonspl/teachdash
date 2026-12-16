import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { PlainText } from './PlainText'
import styles from './PlainText.module.css'

afterEach(cleanup)

test('markup, Markdown, formula and link characters stay text nodes', () => {
  // given the characters that would be markup, Markdown, a formula or a link
  const texts = ['<b>x</b>', '**a**', '$$a$$', '[l](u)']
  for (const text of texts) {
    // when the text is shown
    const { container, unmount } = render(<PlainText text={text} />)
    // then the span holds exactly one text node with the characters, and no element
    const span = container.firstElementChild as HTMLElement
    expect(span.childNodes).toHaveLength(1)
    expect(span.firstChild?.nodeType).toBe(Node.TEXT_NODE)
    expect(span.textContent).toBe(text)
    expect(span.children).toHaveLength(0)
    unmount()
  }
})

test('the content language is on the element, and none when it is not given', () => {
  const { container, rerender } = render(<PlainText text="яблоко" lang="ru" />)
  expect(container.firstElementChild?.getAttribute('lang')).toBe('ru')
  rerender(<PlainText text="apple" />)
  expect(container.firstElementChild?.hasAttribute('lang')).toBe(false)
})

test('a 100-letter word has the class that wraps it anywhere, with no inline style', () => {
  const word = 'a'.repeat(100)
  const { container } = render(<PlainText text={word} />)
  const span = container.firstElementChild as HTMLElement
  expect(span.textContent).toBe(word)
  expect(span.className).toBe(styles.text)
  expect(span.getAttribute('style')).toBeNull()
})
