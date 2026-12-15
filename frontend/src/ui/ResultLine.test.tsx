import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import '../i18n'
import en from '../i18n/en.json'
import { ResultLine } from './ResultLine'

afterEach(cleanup)

test.each([
  ['correct', en.studentLesson.result.correct, 'success-text'],
  ['wrong', en.studentLesson.result.wrong, 'danger-text'],
  ['unchecked', en.studentLesson.result.unchecked, 'neutral-text'],
])('The result %s is an icon and its word', (result, word) => {
  // when
  const { container } = render(<ResultLine result={result} />)

  // then the word and a decorative icon, so colour is never the only carrier
  expect(screen.getByText(word)).toBeTruthy()
  expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
    'true',
  )
})

test('An unknown result shows no line', () => {
  const { container } = render(<ResultLine result="surprising" />)
  expect(container.textContent).toBe('')
})
