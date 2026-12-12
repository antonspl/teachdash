import type { Page } from '@playwright/test'
import { build } from 'vite'
import { settle } from '../layout'

const PREFIX = '/__content/'
const frontend = decodeURIComponent(new URL('../../', import.meta.url).pathname)

type Built = {
  /** The style sheet of the build, with the url() of the KaTeX fonts. */
  css: string
  script: string
  /** The other emitted files (the fonts), by their served path (`/assets/...`). */
  assets: Map<string, { body: string | Uint8Array; type: string }>
}

let bundle: Promise<Built> | undefined

const FONT_TYPES: Record<string, string> = {
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
}

// Built with the application's own vite.config.ts (so `assetsInlineLimit` applies) and only
// the entry replaced. Not in library mode: Vite inlines every asset there (`shouldInline`
// returns true when `build.lib` is set), which would hide the very thing this proves. The
// entry is a script input of an ordinary build, so the limit of vite.config.ts decides.
// Nothing is written to disk.
async function buildContent(): Promise<Built> {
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
          new URL('./content.tsx', import.meta.url).pathname,
        ),
        output: { format: 'iife' },
      },
    },
  })
  const files = [result].flat().flatMap((output) => {
    if ('output' in output) return output.output
    throw new Error('Expected a built content fixture')
  })
  const styles = files.find(
    (file) => file.type === 'asset' && file.fileName.endsWith('.css'),
  )
  const script = files.find((file) => file.type === 'chunk')
  if (!styles || styles.type !== 'asset' || !script) {
    throw new Error('Expected content fixture CSS and JavaScript')
  }
  const assets = new Map<string, { body: string | Uint8Array; type: string }>()
  for (const file of files) {
    if (file.type !== 'asset' || file === styles) continue
    const extension = file.fileName.split('.').pop() ?? ''
    assets.set(`/${file.fileName}`, {
      body: file.source,
      type: FONT_TYPES[extension] ?? 'application/octet-stream',
    })
  }
  return { css: styles.source.toString(), script: script.code, assets }
}

/** The build of the fixture: its style sheet, script and emitted files. */
export function contentBuild() {
  bundle ??= buildContent()
  return bundle
}

export type ContentOptions = {
  /** A sample of `content.tsx`, or `text` with the `text` option. Default: `prose`. */
  sample?: string
  /** The text of the `text` sample. */
  text?: string
  /** The UI language and the `lang` of the page. Default: `en`. */
  lang?: 'en' | 'ru'
  /** The content language; default: the language of the sample. */
  content?: string
  /** The DOM level of Markdown level 1. Default: 2. */
  heading?: number
  /** `sunken` puts the page on the sunken surface. */
  host?: 'sunken'
  /** `narrow` puts the content in a 20rem container. */
  width?: 'narrow'
}

const SECURITY_HEADERS = [
  'content-security-policy',
  'x-content-type-options',
  'referrer-policy',
]

/**
 * Serves the content fixture with the policy of the running stack: the security headers
 * are read from a real response of `GET /` and sent with every fixture file, the fonts come
 * from the in-memory build (a font inlined as `data:` would be blocked). Returns what the
 * page reports: policy violations, console errors and the requests it makes.
 */
export async function mountContent(page: Page, options: ContentOptions = {}) {
  const { css, script, assets } = await contentBuild()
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
  const query = new URLSearchParams({ lang })
  query.set(
    'sample',
    options.text !== undefined ? 'text' : (options.sample ?? 'prose'),
  )
  if (options.text !== undefined) query.set('text', options.text)
  if (options.content) query.set('content', options.content)
  if (options.heading) query.set('heading', String(options.heading))
  if (options.host) query.set('host', options.host)
  if (options.width) query.set('width', options.width)

  const page_ = `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Content fixture</title>
    <link rel="stylesheet" href="${PREFIX}fixture.css" />
  </head>
  <body><div id="fixture"></div><script src="${PREFIX}fixture.js"></script></body>
</html>`
  const files: Record<string, { body: string | Uint8Array; type: string }> = {
    [PREFIX]: { body: page_, type: 'text/html; charset=utf-8' },
    [`${PREFIX}fixture.css`]: { body: css, type: 'text/css; charset=utf-8' },
    [`${PREFIX}fixture.js`]: {
      body: script,
      type: 'text/javascript; charset=utf-8',
    },
  }
  await page.route(
    (url) => url.pathname in files || assets.has(url.pathname),
    (route) => {
      const { pathname } = new URL(route.request().url())
      const file = files[pathname] ?? assets.get(pathname)!
      const body = file.body as string | Buffer
      return route.fulfill({ body, contentType: file.type, headers })
    },
  )

  const violations: string[] = []
  const consoleErrors: string[] = []
  const requests: string[] = []
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      ;(window as unknown as { __violations: string[] }).__violations ??= []
      ;(window as unknown as { __violations: string[] }).__violations.push(
        `${event.violatedDirective} ${event.blockedURI}`,
      )
    })
  })
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  page.on('request', (request) => requests.push(request.url()))

  await page.goto(`${PREFIX}?${query}`)
  // attached, not visible: an empty text leaves the column with no height
  await page.getByTestId('column').waitFor({ state: 'attached' })
  await settle(page)
  return {
    /** The policy header of the running stack, as the fixture is served with it. */
    policy: headers['content-security-policy'],
    consoleErrors,
    requests,
    /** The securitypolicyviolation events seen by the page, as `directive blockedURI`. */
    violations: async () => {
      const seen = await page.evaluate(
        () =>
          (window as unknown as { __violations?: string[] }).__violations ?? [],
      )
      violations.splice(0, violations.length, ...seen)
      return violations
    },
  }
}
