import { apiRequest } from './client'
import { fetchAllPages } from './pages'

export type TeacherStatus = 'ACTIVE' | 'WAITING' | 'DEACTIVATED'

export type Teacher = {
  id: string
  name: string
  email: string
  role: string
  timeZone: string
  active: boolean
  // Missing until the backend sends it (#70); a missing value is read as true.
  hasPassword: boolean
}

export type NewTeacher = {
  name: string
  email: string
  timeZone: string
  nativeLanguage: string
}

async function readJson(response: Response): Promise<unknown> {
  return (await response.json()) as unknown
}

function stringField(body: unknown, key: string): string | undefined {
  if (typeof body === 'object' && body !== null && key in body) {
    const value = (body as Record<string, unknown>)[key]
    return typeof value === 'string' ? value : undefined
  }
  return undefined
}

function requireLink(body: unknown, key: string): string {
  const link = stringField(body, key)
  if (link === undefined) {
    throw new Error(`Response has no ${key}`)
  }
  return link
}

function toTeacher(raw: unknown): Teacher {
  const item = raw as Record<string, unknown>
  return {
    id: String(item.id),
    name: String(item.name),
    email: String(item.email),
    role: String(item.role),
    timeZone: String(item.timeZone),
    active: item.active === true,
    hasPassword: item.hasPassword !== false,
  }
}

export function teacherStatus(teacher: Teacher): TeacherStatus {
  if (!teacher.active) {
    return 'DEACTIVATED'
  }
  return teacher.hasPassword ? 'ACTIVE' : 'WAITING'
}

// One student of a teacher, for the admin's teacher page. `active` is a contract field the
// page does not use (no backend path deactivates an enrolled student).
export type TeacherStudent = {
  id: string
  name: string
  email: string
  timeZone: string
  active: boolean
  // Missing when the backend has none stored.
  nativeLanguage?: string
}

function toTeacherStudent(raw: unknown): TeacherStudent {
  const item = raw as Record<string, unknown>
  const language = item.nativeLanguage
  return {
    id: String(item.id),
    name: String(item.name),
    email: String(item.email),
    timeZone: String(item.timeZone),
    active: item.active === true,
    nativeLanguage:
      typeof language === 'string' && language !== '' ? language : undefined,
  }
}

export async function listTeachers(signal?: AbortSignal): Promise<Teacher[]> {
  return fetchAllPages('admin/teachers', toTeacher, signal)
}

// One page of the list: `page` is 0-based, `q` (a name or an email) is left out when empty.
// A body that is not `{items, total}` throws, so it is never read as an empty list.
export async function listTeachersPage({
  page,
  size,
  q,
  signal,
}: {
  page: number
  size: number
  q?: string
  signal?: AbortSignal
}): Promise<{ items: Teacher[]; total: number }> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (q) {
    params.set('q', q)
  }
  const response = await apiRequest(`admin/teachers?${params.toString()}`, {
    signal,
  })
  const body = (await readJson(response)) as {
    items?: unknown
    total?: unknown
  } | null
  if (!Array.isArray(body?.items) || typeof body.total !== 'number') {
    throw new Error('Response is not a page')
  }
  return { items: body.items.map(toTeacher), total: body.total }
}

// Returns the new teacher's id and the set-password link.
export async function createTeacher(
  teacher: NewTeacher,
): Promise<{ id: string; link: string }> {
  const response = await apiRequest('admin/teachers', {
    method: 'POST',
    body: teacher,
  })
  const body = await readJson(response)
  const id = (body as Record<string, unknown> | null)?.id
  if (typeof id !== 'string' && typeof id !== 'number') {
    throw new Error('Response has no id')
  }
  return { id: String(id), link: requireLink(body, 'setPasswordLink') }
}

export async function deactivateTeacher(id: string): Promise<void> {
  await apiRequest(`admin/teachers/${encodeURIComponent(id)}/deactivate`, {
    method: 'POST',
  })
}

// Returns a link only when the backend answers 200; 204 has no body.
export async function reactivateTeacher(id: string): Promise<string | null> {
  const response = await apiRequest(
    `admin/teachers/${encodeURIComponent(id)}/reactivate`,
    { method: 'POST' },
  )
  if (response.status === 204) {
    return null
  }
  return requireLink(await readJson(response), 'setPasswordLink')
}

export async function issueResetLink(id: string): Promise<string> {
  const response = await apiRequest(
    `admin/users/${encodeURIComponent(id)}/reset-link`,
    { method: 'POST' },
  )
  return requireLink(await readJson(response), 'link')
}

// The teacher's students in the backend's order: a plain list, not paged. A body that is not a
// list throws, so it is never read as "no students". A 404 is an ApiError.
export async function listTeacherStudents(
  id: string,
  signal?: AbortSignal,
): Promise<TeacherStudent[]> {
  const response = await apiRequest(
    `admin/teachers/${encodeURIComponent(id)}/students`,
    { signal },
  )
  const body = await readJson(response)
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body.map(toTeacherStudent)
}
