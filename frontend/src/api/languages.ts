import { apiRequest } from './client'

type LanguageItem = { code: string; content: boolean }

async function fetchLanguages(signal?: AbortSignal): Promise<LanguageItem[]> {
  const response = await apiRequest('languages', { signal })
  const body = (await response.json()) as unknown
  if (!Array.isArray(body)) {
    throw new Error('Response is not a list')
  }
  return body.map((item) => {
    const entry = item as { code?: unknown; content?: unknown } | null
    if (typeof entry?.code !== 'string') {
      throw new Error('Language code is not a string')
    }
    return { code: entry.code, content: entry.content === true }
  })
}

export async function listLanguages(signal?: AbortSignal): Promise<string[]> {
  return (await fetchLanguages(signal)).map((item) => item.code)
}

// The languages a course can be taught in or teach.
export async function listContentLanguages(
  signal?: AbortSignal,
): Promise<string[]> {
  return (await fetchLanguages(signal))
    .filter((item) => item.content)
    .map((item) => item.code)
}
