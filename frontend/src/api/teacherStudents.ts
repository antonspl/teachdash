import { apiRequest } from './client'

export type Student = {
  id: string
  name: string
  email: string
  timeZone: string
  // Missing when the backend has none stored.
  nativeLanguage?: string
}

export type NewStudent = {
  name: string
  email: string
  timeZone: string
  nativeLanguage: string
}

async function readJson(response: Response): Promise<unknown> {
  return (await response.json()) as unknown
}

function requireString(body: unknown, key: string): string {
  const value =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)[key]
      : undefined
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new Error(`Response has no ${key}`)
  }
  return String(value)
}

function toStudent(raw: unknown): Student {
  const item = raw as Record<string, unknown>
  const language = item.nativeLanguage
  return {
    id: String(item.id),
    name: String(item.name),
    email: String(item.email),
    timeZone: String(item.timeZone),
    nativeLanguage:
      typeof language === 'string' && language !== '' ? language : undefined,
  }
}

// The teacher's own students, in the backend's order.
export async function listStudents(signal?: AbortSignal): Promise<Student[]> {
  const response = await apiRequest('teacher/students', { signal })
  const body = await readJson(response)
  return Array.isArray(body) ? body.map(toStudent) : []
}

// Returns the student's id and the set-password link.
export async function addStudent(
  student: NewStudent,
): Promise<{ id: string; link: string }> {
  const response = await apiRequest('teacher/students', {
    method: 'POST',
    body: student,
  })
  const body = await readJson(response)
  return {
    id: requireString(body, 'id'),
    link: requireString(body, 'setPasswordLink'),
  }
}

export async function issueResetLink(id: string): Promise<string> {
  const response = await apiRequest(
    `teacher/students/${encodeURIComponent(id)}/reset-link`,
    { method: 'POST' },
  )
  return requireString(await readJson(response), 'link')
}
