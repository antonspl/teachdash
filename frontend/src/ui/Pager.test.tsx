import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import '../i18n'
import i18n from '../i18n'
import { LiveStatus } from './LiveStatus'
import { Pager } from './Pager'

afterEach(async () => {
  cleanup()
  await i18n.changeLanguage('en')
})

function pager(
  page: number,
  pages: number,
  names = ['Previous page', 'Next page'],
) {
  const onPrevious = vi.fn()
  const onNext = vi.fn()
  render(
    <Pager page={page} pages={pages} onPrevious={onPrevious} onNext={onNext} />,
  )
  return {
    onPrevious,
    onNext,
    previous: screen.getByRole<HTMLButtonElement>('button', {
      name: names[0],
    }),
    next: screen.getByRole<HTMLButtonElement>('button', { name: names[1] }),
  }
}

test('The pager is a navigation named Pages with named buttons and the page text', () => {
  const { previous, next } = pager(2, 3)
  const nav = screen.getByRole('navigation', { name: 'Pages' })
  expect(nav.textContent).toContain('Page 2 of 3')
  expect(previous.disabled).toBe(false)
  expect(next.disabled).toBe(false)
})

test('The first page disables Previous only, the last page Next only', () => {
  const first = pager(1, 3)
  expect(first.previous.disabled).toBe(true)
  expect(first.next.disabled).toBe(false)
  fireEvent.click(first.next)
  expect(first.onNext).toHaveBeenCalledTimes(1)
  cleanup()
  const last = pager(3, 3)
  expect(last.previous.disabled).toBe(false)
  expect(last.next.disabled).toBe(true)
  fireEvent.click(last.previous)
  expect(last.onPrevious).toHaveBeenCalledTimes(1)
})

test('The page text uses the number format of the language', async () => {
  await i18n.changeLanguage('ru')
  pager(1, 1234, ['Предыдущая страница', 'Следующая страница'])
  const nav = screen.getByRole('navigation', { name: 'Страницы' })
  expect(nav.textContent).toContain(
    `Страница 1 из ${new Intl.NumberFormat('ru').format(1234)}`,
  )
})

test('LiveStatus is a status region that is there before it has text', () => {
  const { rerender } = render(<LiveStatus message="" />)
  const region = screen.getByRole('status')
  expect(region.textContent).toBe('')
  rerender(<LiveStatus message="Page 2 of 3" />)
  expect(screen.getByRole('status')).toBe(region)
  expect(region.textContent).toBe('Page 2 of 3')
})
