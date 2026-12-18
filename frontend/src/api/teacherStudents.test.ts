import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addStudent, issueResetLink } from './teacherStudents'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function answer(body: unknown, status = 201) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

const NEW_STUDENT = {
  name: 'Zoe Young',
  email: 'zoe@example.com',
  timeZone: 'UTC',
  nativeLanguage: 'de',
}

test('addStudent returns the link of a response-mode answer', async () => {
  answer({ id: 30, setPasswordLink: 'https://x.test/set#token=zoe' })

  expect(await addStudent(NEW_STUDENT)).toEqual({
    id: '30',
    link: 'https://x.test/set#token=zoe',
  })
})

test('addStudent accepts a mailed answer without a link', async () => {
  answer({ id: 30, mailedTo: 'zoe@example.com' })

  expect(await addStudent(NEW_STUDENT)).toEqual({ id: '30', link: undefined })
})

test('addStudent fails when the answer has neither a link nor mailedTo', async () => {
  answer({ id: 30 })

  await expect(addStudent(NEW_STUDENT)).rejects.toThrow(
    'Response has no setPasswordLink',
  )
})

test('addStudent fails when the answer has no id', async () => {
  answer({ mailedTo: 'zoe@example.com' })

  await expect(addStudent(NEW_STUDENT)).rejects.toThrow('Response has no id')
})

test('issueResetLink returns the link of a response-mode answer', async () => {
  answer({ link: 'https://x.test/set#token=anna' })

  expect(await issueResetLink('10')).toBe('https://x.test/set#token=anna')
})

test('issueResetLink accepts a mailed answer without a link', async () => {
  answer({ mailedTo: 'anna@example.com' }, 202)

  expect(await issueResetLink('10')).toBeUndefined()
})

test('issueResetLink fails when the answer has neither a link nor mailedTo', async () => {
  answer({}, 202)

  await expect(issueResetLink('10')).rejects.toThrow('Response has no link')
})
