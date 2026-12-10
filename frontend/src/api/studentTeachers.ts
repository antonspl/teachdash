import { apiRequest } from './client'

export type StudentTeacher = {
  id: string
  name: string
}

// The student's teachers: at most one entry. A body that is not a list throws, so it is
// never read as "no teacher".
export async function listMyTeachers(
  signal?: AbortSignal,
): Promise<StudentTeacher[]> {
  const response = await apiRequest('student/teachers', { signal })
  const body = (await response.json()) as unknown
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body.map((raw) => {
    const item = raw as Record<string, unknown>
    return { id: String(item.id), name: String(item.name) }
  })
}
