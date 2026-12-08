import { apiRequest } from './client'

export type Course = {
  id: string
  title: string
  instructionLanguage: string
  targetLanguage: string | null
}

export type NewCourse = {
  title: string
  instructionLanguage: string
  targetLanguage: string | null
}

function toCourse(raw: unknown): Course {
  const item = raw as Record<string, unknown> | null
  if (
    (typeof item?.id !== 'string' && typeof item?.id !== 'number') ||
    typeof item.title !== 'string' ||
    typeof item.instructionLanguage !== 'string'
  ) {
    throw new Error('Response is not a course')
  }
  return {
    id: String(item.id),
    title: item.title,
    instructionLanguage: item.instructionLanguage,
    targetLanguage:
      typeof item.targetLanguage === 'string' ? item.targetLanguage : null,
  }
}

// The backend returns the newest course first.
export async function listCourses(signal?: AbortSignal): Promise<Course[]> {
  const response = await apiRequest('teacher/courses', { signal })
  const body = (await response.json()) as unknown
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body.map(toCourse)
}

export async function createCourse(course: NewCourse): Promise<Course> {
  const response = await apiRequest('teacher/courses', {
    method: 'POST',
    body: course,
  })
  return toCourse(await response.json())
}

export async function renameCourse(id: string, title: string): Promise<Course> {
  const response = await apiRequest(
    `teacher/courses/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: { title } },
  )
  return toCourse(await response.json())
}

export async function getCourse(
  id: string,
  signal?: AbortSignal,
): Promise<Course> {
  const response = await apiRequest(
    `teacher/courses/${encodeURIComponent(id)}`,
    { signal },
  )
  return toCourse(await response.json())
}
