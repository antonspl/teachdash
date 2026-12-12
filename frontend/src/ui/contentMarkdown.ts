import MarkdownIt from 'markdown-it'
import type { MarkdownIt as Markdown, StateCore, Token } from 'markdown-it'
import styles from './Content.module.css'

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

/** UI strings of the rendered markup; they come from `t()` of the UI language. */
export type ContentLabels = {
  /** The UI language, set as `lang` on the new-tab hint. */
  uiLang: string
  opensInNewTab: string
  scrollTable: string
  scrollCode: string
  scrollFormula: string
}

/** A text longer than this (`string.length`) is shown as plain text, not parsed. */
export const MAX_TEXT_LENGTH = 100000

type Env = { headingLevel: HeadingLevel }

const cache = new Map<string, Markdown>()

/** One markdown-it instance per set of labels. */
export function markdownFor(labels: ContentLabels): Markdown {
  const key = JSON.stringify(labels)
  let md = cache.get(key)
  if (!md) {
    md = createMarkdown(labels)
    cache.set(key, md)
  }
  return md
}

/** Turns teacher text into the HTML string of the renderer; the only input is `text`. */
export function renderContentHtml(
  labels: ContentLabels,
  text: string,
  headingLevel: HeadingLevel,
): string {
  if (text.trim() === '') return ''
  const md = markdownFor(labels)
  if (text.length > MAX_TEXT_LENGTH) {
    return `<p class="${styles.plain}">${md.utils.escapeHtml(text)}</p>`
  }
  const env: Env = { headingLevel }
  return md.render(text, env).trim()
}

function createMarkdown(labels: ContentLabels): Markdown {
  const md = new MarkdownIt({
    html: false,
    linkify: false,
    typographer: false,
    breaks: false,
    maxNesting: 20,
  })
  md.disable('strikethrough')
  // Accept every address here: the core rule below turns the unsafe ones into their
  // label, which markdown-it's own check would show as source text, address included.
  md.validateLink = () => true
  md.core.ruler.after('block', 'content_headings', mapHeadings)
  md.core.ruler.after('inline', 'content_links', dropUnsafeLinksAndImages)

  const esc = md.utils.escapeHtml
  const defaultRender = md.renderer.renderToken.bind(md.renderer)
  const rules = md.renderer.rules

  rules.link_open = (tokens, idx, options, _env, self) => {
    const token = tokens[idx]
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
    return self.renderToken(tokens, idx, options)
  }
  rules.link_close = () =>
    `<span class="${styles.visuallyHidden}" lang="${esc(labels.uiLang)}"> ${esc(labels.opensInNewTab)}</span></a>`

  const region = (name: string) =>
    `<div class="${styles.scroll}" role="group" tabindex="0" aria-label="${esc(name)}">`
  rules.table_open = (tokens, idx, options) =>
    region(labels.scrollTable) + defaultRender(tokens, idx, options)
  rules.table_close = (tokens, idx, options) =>
    defaultRender(tokens, idx, options) + '</div>\n'
  for (const name of ['fence', 'code_block'] as const) {
    const original = rules[name]!
    rules[name] = (tokens, idx, options, env, self) =>
      region(labels.scrollCode) +
      original(tokens, idx, options, env, self) +
      '</div>\n'
  }

  const alignClass: Record<string, string> = {
    'text-align:left': styles.alignStart,
    'text-align:right': styles.alignEnd,
    'text-align:center': styles.alignCenter,
  }
  for (const name of ['th_open', 'td_open'] as const) {
    rules[name] = (tokens, idx, options, _env, self) => {
      const token = tokens[idx]
      const style = token.attrGet('style')
      if (style !== null) {
        token.attrs = (token.attrs ?? []).filter(([key]) => key !== 'style')
        const cls = alignClass[style]
        if (cls) token.attrSet('class', cls)
      }
      return self.renderToken(tokens, idx, options)
    }
  }
  return md
}

/** Heading `# ` n becomes level min(6, headingLevel + n - 1), at most one deeper than the
 * heading before it; the first heading is at most `headingLevel`. No `id` is ever set. */
function mapHeadings(state: StateCore) {
  const { headingLevel } = state.env as Env
  let previous = 0
  const tokens = state.tokens
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== 'heading_open') continue
    const n = Number(tokens[i].tag.slice(1))
    let level = Math.min(6, headingLevel + n - 1)
    level = Math.min(level, previous === 0 ? headingLevel : previous + 1)
    previous = level
    tokens[i].tag = `h${level}`
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].type === 'heading_close') {
        tokens[j].tag = `h${level}`
        break
      }
    }
  }
}

function isWebLink(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false
  try {
    const { protocol } = new URL(href)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/** The text of an image's alt: text and code span content only, so emphasis and links in
 * it are never kept. */
function altText(children: Token[]): string {
  let out = ''
  for (const child of children) {
    if (child.type === 'text' || child.type === 'code_inline') {
      out += child.content
    } else if (child.type === 'softbreak' || child.type === 'hardbreak') {
      out += ' '
    } else if (child.type === 'image') {
      out += altText(child.children ?? [])
    }
  }
  return out
}

function dropUnsafeLinksAndImages(state: StateCore) {
  for (const block of state.tokens) {
    if (block.type !== 'inline' || !block.children) continue
    const kept: Token[] = []
    let dropping = false
    for (const child of block.children) {
      if (child.type === 'image') {
        const alt = altText(child.children ?? [])
        if (alt !== '') {
          const text = new state.Token('text', '', 0)
          text.content = alt
          kept.push(text)
        }
      } else if (child.type === 'link_open') {
        if (isWebLink(String(child.attrGet('href') ?? ''))) kept.push(child)
        else dropping = true
      } else if (child.type === 'link_close') {
        if (dropping) dropping = false
        else kept.push(child)
      } else {
        kept.push(child)
      }
    }
    block.children = kept
  }
}
