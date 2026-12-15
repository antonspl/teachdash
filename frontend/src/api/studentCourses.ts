import { apiRequest } from './client'

export type StudentCourse = {
  id: string
  title: string
  // The content languages of the course; `targetLanguage` may be null.
  instructionLanguage: string | null
  targetLanguage: string | null
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

export type StudentLesson = {
  id: string
  title: string
  open: boolean
}

async function readList(
  response: Response,
): Promise<Record<string, unknown>[]> {
  const body = (await response.json()) as unknown
  // A body that is not a list throws, so it is never read as "no courses" or "no lessons".
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body as Record<string, unknown>[]
}

// The student's courses in the backend's order (newest assignment first).
export async function listMyCourses(
  signal?: AbortSignal,
): Promise<StudentCourse[]> {
  const items = await readList(await apiRequest('student/courses', { signal }))
  return items.map((item) => ({
    id: String(item.id),
    title: String(item.title),
    instructionLanguage: stringOrNull(item.instructionLanguage),
    targetLanguage: stringOrNull(item.targetLanguage),
  }))
}

// The lessons of one assigned course in position order, closed ones included. A course
// that is not the student's answers 404, which the caller reads from the thrown error.
export async function listMyLessons(
  courseId: string,
  signal?: AbortSignal,
): Promise<StudentLesson[]> {
  const items = await readList(
    await apiRequest(
      `student/courses/${encodeURIComponent(courseId)}/lessons`,
      { signal },
    ),
  )
  return items.map((item) => ({
    id: String(item.id),
    title: String(item.title),
    open: item.open === true,
  }))
}
