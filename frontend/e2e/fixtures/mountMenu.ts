import type { Page } from '@playwright/test'
import { build } from 'vite'
import { settle } from '../layout'

let bundle: Promise<{ css: string; script: string }> | undefined

async function buildMenu() {
  const result = await build({
    configFile: false,
    root: decodeURIComponent(new URL('../../', import.meta.url).pathname),
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      lib: {
        entry: decodeURIComponent(
          new URL('./menu.tsx', import.meta.url).pathname,
        ),
        name: 'MenuFixture',
        formats: ['iife'],
      },
    },
  })
  const files = [result].flat().flatMap((output) => {
    if ('output' in output) return output.output
    throw new Error('Expected a built menu fixture')
  })
  const styles = files.find(
    (file) => file.type === 'asset' && file.fileName.endsWith('.css'),
  )
  const script = files.find((file) => file.type === 'chunk')
  if (!styles || styles.type !== 'asset' || !script) {
    throw new Error('Expected menu fixture CSS and JavaScript')
  }
  return { css: styles.source.toString(), script: script.code }
}

export async function mountMenu(
  page: Page,
  lang: 'en' | 'ru' = 'en',
  { competingTooltip = false, customTrigger = false } = {},
) {
  bundle ??= buildMenu()
  const { css, script } = await bundle
  await page.setContent(`<!doctype html>
    <html lang="${lang}">
      <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
      <body><div id="fixture" data-competing-tooltip="${competingTooltip}" data-custom-trigger="${customTrigger}"></div></body>
    </html>`)
  await page.addStyleTag({ content: css })
  await page.addScriptTag({ content: script })
  await settle(page)
}
