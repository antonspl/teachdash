import { apiRequest } from './client'

// The affected-student counts of the content-delete-impact endpoints: how many students lose
// access when the content is deleted. One file for the endpoints of one backend controller.

function lessonPath(courseId: string, lessonId: string) {
  return `teacher/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`
}

function partPath(courseId: string, lessonId: string, partId: string) {
  return `${lessonPath(courseId, lessonId)}/parts/${encodeURIComponent(partId)}`
}

// A body whose count is not a non-negative integer is a failure, as any other failed read.
async function readCount(path: string, signal: AbortSignal): Promise<number> {
  const response = await apiRequest(`${path}/delete-impact`, { signal })
  const body = (await response.json()) as Record<string, unknown> | null
  const count = body?.affectedStudents
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
    throw new Error('Response is not a delete impact')
  }
  return count
}

export function lessonDeleteImpact(
  courseId: string,
  lessonId: string,
  signal: AbortSignal,
): Promise<number> {
  return readCount(lessonPath(courseId, lessonId), signal)
}

export function partDeleteImpact(
  courseId: string,
  lessonId: string,
  partId: string,
  signal: AbortSignal,
): Promise<number> {
  return readCount(partPath(courseId, lessonId, partId), signal)
}

export function itemDeleteImpact(
  courseId: string,
  lessonId: string,
  partId: string,
  itemId: string,
  signal: AbortSignal,
): Promise<number> {
  return readCount(
    `${partPath(courseId, lessonId, partId)}/items/${encodeURIComponent(itemId)}`,
    signal,
  )
}
