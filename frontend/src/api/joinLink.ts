import { apiRequest } from './client'

// The teacher's join link; both fields are null while there is no active link.
export type JoinLink = { link: string; expiresAt: string }

export type JoinDetails = {
  name: string
  email: string
  timeZone: string
  nativeLanguage: string
  password: string
}

async function readJson(response: Response): Promise<unknown> {
  return (await response.json()) as unknown
}

function toJoinLink(body: unknown): JoinLink | null {
  const item =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {}
  if (typeof item.link !== 'string' || typeof item.expiresAt !== 'string') {
    return null
  }
  return { link: item.link, expiresAt: item.expiresAt }
}

export async function getJoinLink(
  signal?: AbortSignal,
): Promise<JoinLink | null> {
  const response = await apiRequest('teacher/join-link', { signal })
  return toJoinLink(await readJson(response))
}

// Replaces any earlier link; the backend answers with the new one.
export async function createJoinLink(): Promise<JoinLink> {
  const response = await apiRequest('teacher/join-link', { method: 'POST' })
  const created = toJoinLink(await readJson(response))
  if (!created) {
    throw new Error('Response has no link')
  }
  return created
}

export async function turnOffJoinLink(): Promise<void> {
  await apiRequest('teacher/join-link', { method: 'DELETE' })
}

// Public: the link's teacher, or a 410 `LINK_INVALID`.
export async function previewJoinLink(
  token: string,
  signal?: AbortSignal,
): Promise<{ teacherName: string }> {
  const response = await apiRequest('join-links/preview', {
    method: 'POST',
    body: { token },
    signal,
  })
  const body = (await readJson(response)) as Record<string, unknown>
  if (typeof body.teacherName !== 'string') {
    throw new Error('Response has no teacherName')
  }
  return { teacherName: body.teacherName }
}

// A visitor sends the details of a new account; a signed-in student sends the token only.
export async function joinWithToken(
  token: string,
  details?: JoinDetails,
): Promise<void> {
  await apiRequest('join-links/join', {
    method: 'POST',
    body: { token, ...details },
  })
}
