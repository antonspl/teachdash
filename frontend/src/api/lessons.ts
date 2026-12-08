import { apiRequest } from './client'

export type Lesson = {
  id: string
  title: string
  position: number
  createdAt: string
  updatedAt: string
}

function toLesson(raw: unknown): Lesson {
  const item = raw as Record<string, unknown> | null
  if (
    (typeof item?.id !== 'string' && typeof item?.id !== 'number') ||
    typeof item.title !== 'string' ||
    typeof item.position !== 'number'
  ) {
    throw new Error('Response is not a lesson')
  }
  return {
    id: String(item.id),
    title: item.title,
    position: item.position,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
  }
}

function lessonsPath(courseId: string) {
  return `teacher/courses/${encodeURIComponent(courseId)}/lessons`
}

function lessonPath(courseId: string, lessonId: string) {
  return `${lessonsPath(courseId)}/${encodeURIComponent(lessonId)}`
}

// The backend returns the lessons in position order.
export async function listLessons(
  courseId: string,
  signal?: AbortSignal,
): Promise<Lesson[]> {
  const response = await apiRequest(lessonsPath(courseId), { signal })
  const body = (await response.json()) as unknown
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body.map(toLesson)
}

export async function createLesson(
  courseId: string,
  title: string,
): Promise<Lesson> {
  const response = await apiRequest(lessonsPath(courseId), {
    method: 'POST',
    body: { title },
  })
  return toLesson(await response.json())
}

export async function renameLesson(
  courseId: string,
  lessonId: string,
  title: string,
): Promise<Lesson> {
  const response = await apiRequest(lessonPath(courseId, lessonId), {
    method: 'PATCH',
    body: { title },
  })
  return toLesson(await response.json())
}

// The backend clamps the position and returns only the moved lesson.
export async function moveLesson(
  courseId: string,
  lessonId: string,
  position: number,
): Promise<Lesson> {
  const response = await apiRequest(
    `${lessonPath(courseId, lessonId)}/position`,
    { method: 'PATCH', body: { position } },
  )
  return toLesson(await response.json())
}

export async function deleteLesson(
  courseId: string,
  lessonId: string,
): Promise<void> {
  await apiRequest(lessonPath(courseId, lessonId), { method: 'DELETE' })
}
