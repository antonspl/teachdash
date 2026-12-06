import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import '../i18n'
import en from '../i18n/en.json'
import buttonStyles from './Button.module.css'
import { IssuedLink, type IssuedLinkFocus } from './IssuedLink'
import statusStyles from './StatusMessage.module.css'

const LINK = 'https://app.example.com/set-password#token=abc123'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function stubClipboard(writeText: (text: string) => Promise<void>) {
  vi.stubGlobal('navigator', { clipboard: { writeText } })
}

test('[web-admin-teachers/R3-S1] link is shown as text with a note', () => {
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={() => undefined} />)
  const field = screen.getByLabelText<HTMLInputElement>(
    en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
  )
  expect(field.value).toBe(LINK)
  expect(field.readOnly).toBe(true)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText(en.issuedLink.note)).toBeTruthy()
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  const close = screen.getByRole('button', { name: en.issuedLink.close })
  expect(copy.classList.contains(buttonStyles.primary)).toBe(true)
  expect(close.classList.contains(buttonStyles.secondary)).toBe(true)
})

test('[web-admin-teachers/R3-S2] Copy puts the link on the clipboard', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  stubClipboard(writeText)
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={() => undefined} />)
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  fireEvent.click(copy)
  const status = await screen.findByRole('status')
  expect(writeText).toHaveBeenCalledWith(LINK)
  expect(status.textContent).toBe(en.issuedLink.copied)
  expect(status.classList.contains(statusStyles.success)).toBe(true)
  expect(copy.parentElement?.nextElementSibling).toBe(status)
})

test('[web-admin-teachers/R3-S3] Copy fails and the link text is selected', async () => {
  stubClipboard(() => Promise.reject(new Error('denied')))
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={() => undefined} />)
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  fireEvent.click(copy)
  const status = await screen.findByRole('status')
  expect(status.textContent).toBe(en.issuedLink.copyByHand)
  expect(status.classList.contains(statusStyles.neutral)).toBe(true)
  expect(copy.parentElement?.nextElementSibling).toBe(status)
  const field = screen.getByLabelText<HTMLInputElement>(
    en.issuedLink.label.replace('{{name}}', 'Anna Smith'),
  )
  expect(document.activeElement).toBe(field)
  expect(field.selectionStart).toBe(0)
  expect(field.selectionEnd).toBe(LINK.length)
})

test('Replacing an issued link does not transfer its focus to a different link', () => {
  const focusMemoryRef = { current: null as IssuedLinkFocus | null }
  const box = (link: string) => (
    <IssuedLink
      key={link}
      name="Anna Smith"
      link={link}
      onClose={() => undefined}
      focusMemoryRef={focusMemoryRef}
    />
  )
  const { rerender } = render(box(LINK))
  const copy = screen.getByRole('button', { name: en.issuedLink.copy })
  copy.focus()
  expect(document.activeElement).toBe(copy)

  rerender(box(`${LINK}2`))

  expect(screen.getByDisplayValue(`${LINK}2`)).toBeTruthy()
  expect(document.activeElement).toBe(document.body)
})

test('Close calls onClose', () => {
  const onClose = vi.fn()
  render(<IssuedLink name="Anna Smith" link={LINK} onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: en.issuedLink.close }))
  expect(onClose).toHaveBeenCalledOnce()
})
