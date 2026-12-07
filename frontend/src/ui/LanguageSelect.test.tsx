import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import en from '../i18n/en.json'
import { useLanguages } from '../api/useLanguages'
import { LanguageSelect, LanguagesError } from './LanguageSelect'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function list(codes: string[]) {
  return new Response(
    JSON.stringify(codes.map((code) => ({ code, content: false }))),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial)
  return <LanguageSelect label="Language" value={value} onChange={setValue} />
}

function optionTexts() {
  return screen.getAllByRole('option').map((option) => option.textContent)
}

test('shows names and starts empty with a placeholder', async () => {
  fetchMock.mockResolvedValue(list(['de', 'en', 'ru']))
  render(<Harness initial="" />)
  await screen.findByRole('option', { name: 'German' })
  expect(optionTexts()).toEqual(['German', 'English', 'Russian'])
  expect((screen.getByLabelText('Language') as HTMLSelectElement).value).toBe(
    '',
  )
  const placeholder = Array.from(
    (screen.getByLabelText('Language') as HTMLSelectElement).options,
  ).find((option) => option.value === '')
  expect(placeholder?.textContent).toBe(en.languages.choose)
  expect(placeholder?.hidden).toBe(true)
  expect(placeholder?.disabled).toBe(true)
})

test('a code with no name shows the code, and the stored value is kept', async () => {
  fetchMock.mockResolvedValue(list(['de', 'sv']))
  render(<Harness initial="sv" />)
  await screen.findByRole('option', { name: 'German' })
  expect(optionTexts()).toEqual(['German', 'sv'])
  expect((screen.getByLabelText('Language') as HTMLSelectElement).value).toBe(
    'sv',
  )
})

test('a stored value missing from the list is added', async () => {
  fetchMock.mockResolvedValue(list(['de', 'en']))
  render(<Harness initial="ru" />)
  await screen.findByRole('option', { name: 'English' })
  expect(optionTexts()).toEqual(['German', 'English', 'Russian'])
})

test('a failed load shows an error and only the stored value; retry loads', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  fetchMock.mockResolvedValueOnce(list(['de', 'en', 'ru']))
  render(<Harness initial="ru" />)
  await screen.findByText(en.languages.loadFailed)
  expect(optionTexts()).toEqual(['Russian'])
  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  await waitFor(() =>
    expect(screen.queryByText(en.languages.loadFailed)).toBeNull(),
  )
  await screen.findByRole('option', { name: 'German' })
  expect(optionTexts()).toEqual(['German', 'English', 'Russian'])
  expect((screen.getByLabelText('Language') as HTMLSelectElement).value).toBe(
    'ru',
  )
})

function mixed() {
  return new Response(
    JSON.stringify([
      { code: 'de', content: false },
      { code: 'en', content: true },
      { code: 'ru', content: true },
    ]),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function Pair() {
  const languages = useLanguages(true)
  const [instruction, setInstruction] = useState('')
  const [target, setTarget] = useState('')
  return (
    <>
      <LanguageSelect
        label="Language of instruction"
        value={instruction}
        onChange={setInstruction}
        languages={languages}
        describedBy="pair-hint"
      />
      <LanguageSelect
        label="Target language"
        value={target}
        onChange={setTarget}
        languages={languages}
        noneLabel="None"
        hint="Cannot be changed later."
        hintId="pair-hint"
      />
      <LanguagesError languages={languages} />
    </>
  )
}

test('[web-content-structure/R2-S1] Two selects offer only content languages, the second with None and the shared hint', async () => {
  fetchMock.mockResolvedValue(mixed())
  render(<Pair />)
  await screen.findAllByRole('option', { name: 'English' })

  const first = screen.getByLabelText(
    'Language of instruction',
  ) as HTMLSelectElement
  const second = screen.getByLabelText('Target language') as HTMLSelectElement
  const texts = (select: HTMLSelectElement) =>
    Array.from(select.options)
      .filter((option) => !option.hidden)
      .map((option) => option.textContent)
  expect(texts(first)).toEqual(['English', 'Russian'])
  expect(first.value).toBe('')
  expect(texts(second)).toEqual(['None', 'English', 'Russian'])
  expect(second.value).toBe('')
  expect(screen.getByText('Cannot be changed later.').id).toBe('pair-hint')
  expect(first.getAttribute('aria-describedby')).toBe('pair-hint')
  expect(second.getAttribute('aria-describedby')).toBe('pair-hint')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('[web-content-structure/R2-S10] Two selects share one load, one error and one retry', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  fetchMock.mockResolvedValueOnce(mixed())
  render(<Pair />)
  await screen.findByText(en.languages.loadFailed)
  expect(screen.getAllByText(en.languages.loadFailed)).toHaveLength(1)
  expect(screen.getAllByRole('button', { name: en.ui.tryAgain })).toHaveLength(
    1,
  )
  expect(fetchMock).toHaveBeenCalledTimes(1)

  fireEvent.click(screen.getByRole('button', { name: en.ui.tryAgain }))
  await screen.findAllByRole('option', { name: 'English' })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(screen.queryByText(en.languages.loadFailed)).toBeNull()
  expect(screen.getAllByRole('option', { name: 'English' })).toHaveLength(2)
})

test('A select without a shared load keeps its own error and retry', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  render(<Harness initial="" />)
  await screen.findByText(en.languages.loadFailed)
  expect(screen.getAllByRole('button', { name: en.ui.tryAgain })).toHaveLength(
    1,
  )
})
