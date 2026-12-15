import type { Page, Route } from '@playwright/test'
import { build } from 'vite'
import { settle } from '../../layout'

// The application's `App` with a stub item registry (entry.tsx) and a mocked `/api`, for the
// item draft (web-content-items R15-R17), which no type of the real registry has yet (#578).
// The build is the application's own vite.config.ts with only the entry replaced; nothing is
// written to disk. The page is served at the application's own addresses (`/teacher/...`),
// so the router, a reload and the history are the real ones.

const PREFIX = '/__itemDraft/'
const frontend = decodeURIComponent(
  new URL('../../../', import.meta.url).pathname,
)

type File = { body: string | Uint8Array; type: string }
let bundle: Promise<Map<string, File>> | undefined

const TYPES: Record<string, string> = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
}

async function buildFiles(): Promise<Map<string, File>> {
  const result = await build({
    configFile: `${frontend}vite.config.ts`,
    root: frontend,
    logLevel: 'warn',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: {
        input: decodeURIComponent(
          new URL('./entry.tsx', import.meta.url).pathname,
        ),
        output: {
          format: 'es',
          entryFileNames: 'draft.js',
          assetFileNames: '[name][extname]',
        },
      },
    },
  })
  const files = new Map<string, File>()
  for (const output of [result].flat()) {
    if (!('output' in output)) throw new Error('Expected a built draft fixture')
    for (const file of output.output) {
      const body = file.type === 'chunk' ? file.code : file.source
      const extension = file.fileName.split('.').pop() ?? ''
      const path =
        extension === 'js' || extension === 'css'
          ? `${PREFIX}draft.${extension}`
          : `/${file.fileName}`
      files.set(path, {
        body,
        type: TYPES[extension] ?? 'application/octet-stream',
      })
    }
  }
  return files
}

const SECURITY_HEADERS = [
  'content-security-policy',
  'x-content-type-options',
  'referrer-policy',
]

export type FixtureItem = {
  id: string
  type: string
  title: string | null
  payload: { value: string; note: string }
  position: number
  version: number
}

export type DraftOptions = {
  /** The UI language, the course language and the lang of the page. Default: `en`. */
  lang?: 'en' | 'ru'
  /** The title of the first part. Default: "Vocabulary". */
  partTitle?: string
}

const NOW = '2026-01-01T00:00:00Z'

export function stubItem(
  id: string,
  value: string,
  position: number,
): FixtureItem {
  return {
    id,
    type: 'stub-ready',
    title: null,
    payload: { value, note: '' },
    position,
    version: 1,
  }
}

function problem(status: number, code: string) {
  return {
    status,
    contentType: 'application/problem+json',
    body: JSON.stringify({ status, code }),
  }
}

export const LESSON = '/teacher/courses/c1/lessons/l1'

/**
 * Serves the draft fixture with the security headers of the running stack (read from a real
 * `GET /`), mocks `/api` with a small in-memory lesson ("Vocabulary" with three items,
 * "Dialogues" with one) and returns what a test needs: the writes it saw and a gate for the
 * first `POST`. Open a page with `page.goto(LESSON + ...)` afterwards.
 */
export async function mountItemDraft(page: Page, options: DraftOptions = {}) {
  const files = await (bundle ??= buildFiles())
  const real = await page.request.get('/')
  const headers: Record<string, string> = {}
  for (const name of SECURITY_HEADERS) {
    const value = real.headers()[name]
    if (value) headers[name] = value
  }
  if (!headers['content-security-policy']) {
    throw new Error('GET / returned no Content-Security-Policy header')
  }
  const lang = options.lang ?? 'en'
  const html = `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>teachdash</title>
    <link rel="stylesheet" href="${PREFIX}draft.css" />
  </head>
  <body><div id="root"></div><script type="module" src="${PREFIX}draft.js"></script></body>
</html>`
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    ['teachdash.lang', lang],
  )

  // the shell: the page itself at every address of the lesson page, and the built files
  await page.route(
    (url) => url.pathname.startsWith('/teacher/') || files.has(url.pathname),
    (route) => {
      const { pathname } = new URL(route.request().url())
      const file = files.get(pathname)
      if (file) {
        return route.fulfill({
          body: file.body as string | Buffer,
          contentType: file.type,
          headers,
        })
      }
      if (route.request().resourceType() !== 'document') return route.fallback()
      return route.fulfill({
        body: html,
        contentType: 'text/html; charset=utf-8',
        headers,
      })
    },
  )

  // the API
  const items: Record<string, FixtureItem[]> = {
    p1: [
      stubItem('i1', 'One', 1),
      stubItem('i2', 'Two', 2),
      stubItem('i3', 'Three', 3),
    ],
    p2: [stubItem('d1', 'Hello', 1)],
  }
  const parts = [
    { id: 'p1', title: options.partTitle ?? 'Vocabulary', position: 1 },
    { id: 'p2', title: 'Dialogues', position: 2 },
  ].map((part) => ({ ...part, createdAt: NOW, updatedAt: NOW }))
  const writes: string[] = []
  const unhandled: string[] = []
  let gate: Promise<void> | undefined
  let release: () => void = () => undefined

  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname.replace('/api/', '')
      const method = request.method()
      if (method !== 'GET') writes.push(`${method} ${path}`)
      if (method === 'GET') {
        if (path === 'me') {
          return route.fulfill({
            json: {
              id: '1',
              name: 'Anna Smith',
              email: 'anna@example.com',
              role: 'TEACHER',
              timeZone: 'UTC',
            },
          })
        }
        if (path === 'teacher/courses/c1') {
          return route.fulfill({
            json: {
              id: 'c1',
              title: lang === 'ru' ? 'Русский B1' : 'English B1',
              instructionLanguage: lang,
              targetLanguage: null,
            },
          })
        }
        if (path === 'teacher/courses/c1/students')
          return route.fulfill({ json: [] })
        if (path === 'teacher/courses/c1/lessons') {
          return route.fulfill({
            json: [
              {
                id: 'l1',
                title: 'Greetings',
                position: 1,
                createdAt: NOW,
                updatedAt: NOW,
              },
            ],
          })
        }
        if (path === 'teacher/courses/c1/lessons/l1/parts') {
          return route.fulfill({ json: parts })
        }
        const list =
          /^teacher\/courses\/c1\/lessons\/l1\/parts\/(p\d)\/items$/.exec(path)
        if (list) {
          return route.fulfill({
            json: (items[list[1]] ?? []).map((item) => ({
              ...item,
              createdAt: NOW,
              updatedAt: NOW,
            })),
          })
        }
      }
      const create =
        /^teacher\/courses\/c1\/lessons\/l1\/parts\/(p\d)\/items$/.exec(path)
      if (method === 'POST' && create) {
        await gate
        const body = request.postDataJSON() as {
          type: string
          title?: string
          payload: FixtureItem['payload']
        }
        const list = (items[create[1]] ??= [])
        const item: FixtureItem = {
          id: `n${list.length + 1}`,
          type: body.type,
          title: body.title ?? null,
          payload: body.payload,
          position: list.length + 1,
          version: 1,
        }
        list.push(item)
        return route.fulfill({
          status: 201,
          json: { ...item, createdAt: NOW, updatedAt: NOW },
        })
      }
      unhandled.push(`${method} ${path}`)
      return route.fulfill(problem(404, 'NOT_FOUND'))
    },
  )

  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))

  return {
    /** The requests other than GET the page sent, as "METHOD path". */
    writes,
    unhandled,
    consoleErrors,
    /** Holds the answer of the next `POST` until `releasePost()`. */
    holdPost() {
      gate = new Promise<void>((resolve) => {
        release = resolve
      })
    },
    releasePost() {
      release()
      gate = undefined
    },
    async open(search = '') {
      await page.goto(`${LESSON}${search}`)
      await settle(page)
    },
  }
}
