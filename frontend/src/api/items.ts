import { apiRequest } from './client'

// The payload stays untyped until the item editors arrive.
export type Item = {
  id: string
  type: string
  title: string | null
  payload: unknown
  position: number
  version: number
  createdAt: string
  updatedAt: string
}

function toItem(raw: unknown): Item {
  const item = raw as Record<string, unknown> | null
  if (
    (typeof item?.id !== 'string' && typeof item?.id !== 'number') ||
    typeof item.type !== 'string' ||
    typeof item.position !== 'number'
  ) {
    throw new Error('Response is not an item')
  }
  return {
    id: String(item.id),
    type: item.type,
    title: typeof item.title === 'string' ? item.title : null,
    payload: item.payload ?? null,
    position: item.position,
    version: typeof item.version === 'number' ? item.version : 0,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
  }
}

function itemsPath(courseId: string, lessonId: string, partId: string) {
  return (
    `teacher/courses/${encodeURIComponent(courseId)}` +
    `/lessons/${encodeURIComponent(lessonId)}` +
    `/parts/${encodeURIComponent(partId)}/items`
  )
}

function itemPath(
  courseId: string,
  lessonId: string,
  partId: string,
  itemId: string,
) {
  return `${itemsPath(courseId, lessonId, partId)}/${encodeURIComponent(itemId)}`
}

// The backend returns the items in position order.
export async function listItems(
  courseId: string,
  lessonId: string,
  partId: string,
  signal?: AbortSignal,
): Promise<Item[]> {
  const response = await apiRequest(itemsPath(courseId, lessonId, partId), {
    signal,
  })
  const body = (await response.json()) as unknown
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body.map(toItem)
}

// A new item has no title; the backend appends it.
export async function createItem(
  courseId: string,
  lessonId: string,
  partId: string,
  type: string,
  payload: unknown,
): Promise<Item> {
  const response = await apiRequest(itemsPath(courseId, lessonId, partId), {
    method: 'POST',
    body: { type, payload },
  })
  return toItem(await response.json())
}

// The backend clamps the position and returns only the moved item.
export async function moveItem(
  courseId: string,
  lessonId: string,
  partId: string,
  itemId: string,
  position: number,
): Promise<Item> {
  const response = await apiRequest(
    `${itemPath(courseId, lessonId, partId, itemId)}/position`,
    { method: 'PATCH', body: { position } },
  )
  return toItem(await response.json())
}

export async function deleteItem(
  courseId: string,
  lessonId: string,
  partId: string,
  itemId: string,
): Promise<void> {
  await apiRequest(itemPath(courseId, lessonId, partId, itemId), {
    method: 'DELETE',
  })
}
