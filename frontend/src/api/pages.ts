import { apiRequest } from './client'

const PAGE_SIZE = 100

// Loads every page of a paged list and returns all items once each (by id).
// Any failed request, or a body that is not {items, total}, throws.
export async function fetchAllPages<T extends { id: string }>(
  path: string,
  toItem: (raw: unknown) => T,
  signal?: AbortSignal,
): Promise<T[]> {
  const loaded = new Map<string, T>()
  for (let page = 0; ; page++) {
    const response = await apiRequest(
      `${path}?page=${page}&size=${PAGE_SIZE}`,
      {
        signal,
      },
    )
    const body = (await response.json()) as unknown
    const items = (body as { items?: unknown } | null)?.items
    const total = (body as { total?: unknown } | null)?.total
    if (!Array.isArray(items) || typeof total !== 'number') {
      throw new Error('Response is not a page')
    }
    for (const raw of items) {
      const item = toItem(raw)
      if (!loaded.has(item.id)) {
        loaded.set(item.id, item)
      }
    }
    if (items.length === 0 || loaded.size >= total) {
      return [...loaded.values()]
    }
  }
}
