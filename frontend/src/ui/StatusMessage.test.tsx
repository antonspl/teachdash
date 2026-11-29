import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import en from '../i18n/en.json'
import { StatusMessage, type StatusTone } from './StatusMessage'

afterEach(cleanup)

const banners: [StatusTone, string, string, string][] = [
  ['success', en.profile.saved, 'status', 'M4.5 10.5l3.5 3.5 7.5-8'],
  ['neutral', en.login.sessionEnded, 'status', 'M10 9v4.5M10 6.5v.01'],
  [
    'danger',
    en.startup.error,
    'alert',
    'M10 3.5l7 12.5H3zM10 8.5v3.5M10 14v.01',
  ],
]

test.each(banners)(
  '[web-client/R31-S1] A %s banner maps its message and decorative icon to the right role',
  (tone, message, role, iconPath) => {
    // given and when
    render(<StatusMessage tone={tone}>{message}</StatusMessage>)

    // then
    const banner = screen.getByRole(role)
    expect(banner.textContent).toBe(message)
    const icon = banner.querySelector('svg')
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(icon?.getAttribute('focusable')).toBe('false')
    expect(icon?.querySelector('path')?.getAttribute('d')).toBe(iconPath)
    expect(screen.queryByRole(role === 'alert' ? 'status' : 'alert')).toBeNull()
  },
)
