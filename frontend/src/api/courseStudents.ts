import { apiRequest } from './client'

// A student assigned to a course. `assignedAt` is the ISO instant the backend stored.
export type CourseStudent = {
  id: string
  name: string
  assignedAt: string
}

function toCourseStudent(raw: unknown): CourseStudent {
  const item = raw as Record<string, unknown> | null
  if (
    (typeof item?.id !== 'string' && typeof item?.id !== 'number') ||
    typeof item.name !== 'string' ||
    typeof item.assignedAt !== 'string'
  ) {
    throw new Error('Response is not a course student')
  }
  return {
    id: String(item.id),
    name: item.name,
    assignedAt: item.assignedAt,
  }
}

function studentsPath(courseId: string) {
  return `teacher/courses/${encodeURIComponent(courseId)}/students`
}

function studentPath(courseId: string, studentId: string) {
  return `${studentsPath(courseId)}/${encodeURIComponent(studentId)}`
}

// The backend returns every assigned student at once, by name and then id.
export async function listCourseStudents(
  courseId: string,
  signal?: AbortSignal,
): Promise<CourseStudent[]> {
  const response = await apiRequest(studentsPath(courseId), { signal })
  const body = (await response.json()) as unknown
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body.map(toCourseStudent)
}

// Both answer 204 with no body.
export async function assignStudent(
  courseId: string,
  studentId: string,
): Promise<void> {
  await apiRequest(studentPath(courseId, studentId), { method: 'PUT' })
}

export async function unassignStudent(
  courseId: string,
  studentId: string,
): Promise<void> {
  await apiRequest(studentPath(courseId, studentId), { method: 'DELETE' })
}
