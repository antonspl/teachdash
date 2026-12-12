import MarkdownIt from 'markdown-it'
import type {
  MarkdownIt as Markdown,
  StateCore,
  StateInline,
  Token,
} from 'markdown-it'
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

/** A formula whose TeX source is longer than this stays text. */
export const MAX_FORMULA_LENGTH = 2000

/** The attribute that marks a formula placeholder; its value is `inline` or `display`. */
export const FORMULA_ATTRIBUTE = 'data-formula'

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
  md.inline.ruler.before('escape', 'math', mathRule)
  // Accept every address here: the core rule below turns the unsafe ones into their
  // label, which markdown-it's own check would show as source text, address included.
  md.validateLink = () => true
  md.core.ruler.after('block', 'content_headings', mapHeadings)
  md.core.ruler.after('inline', 'content_links', dropUnsafeLinksAndImages)
  md.core.ruler.after('content_links', 'content_item_edges', markItemEdges)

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

  // A formula is a placeholder that carries the TeX source as escaped text; the component
  // draws it with `katex.render`, so this string never holds KaTeX markup.
  // `tabindex="-1"`: Chrome makes a scroll container without a focusable child a tab stop
  // when it overflows; an inline formula must have none (R6-S3).
  rules.math_inline = (tokens, idx) =>
    `<span class="${styles.formula}" tabindex="-1" ${FORMULA_ATTRIBUTE}="inline">${esc(tokens[idx].content)}</span>`
  // A formula that opens or closes its paragraph takes the paragraph's own margin on that
  // side; one with text on a side keeps the block space itself on that side
  // (`:first-child` cannot tell, as it counts element siblings only). Wrapper tokens
  // (emphasis, link) and text with nothing to show are not content: `**$$a$$**` is alone.
  rules.math_display = (tokens, idx) => {
    const shown = (token: Token) =>
      !token.type.endsWith('_open') &&
      !token.type.endsWith('_close') &&
      !(token.type === 'text' && token.content.trim() === '')
    const first = !tokens.slice(0, idx).some(shown)
    const last = !tokens.slice(idx + 1).some(shown)
    const meta = (tokens[idx].meta ?? {}) as ItemEdges
    const names = [
      styles.formulaScroll,
      first && styles.formulaFirst,
      last && styles.formulaLast,
      first && meta.roomBefore && styles.formulaRoomBefore,
      first && meta.nested && styles.formulaRoomNested,
      last && meta.roomAfter && styles.formulaRoomAfter,
    ]
      .filter(Boolean)
      .join(' ')
    return (
      `<span class="${names}" role="group" tabindex="0" aria-label="${esc(labels.scrollFormula)}">` +
      `<span class="${styles.formulaDisplay}" ${FORMULA_ATTRIBUTE}="display">${esc(tokens[idx].content)}</span></span>`
    )
  }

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
    // The element level depends on the host, so the size class follows the Markdown level.
    if (n <= 2) tokens[i].attrSet('class', styles.headingLarge)
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].type === 'heading_close') {
        tokens[j].tag = `h${level}`
        break
      }
    }
  }
}

type ItemEdges = {
  roomBefore?: boolean
  /** The first item of a list under the text of an item: it has no gap of its own. */
  nested?: boolean
  roomAfter?: boolean
}

const BLOCK_WRAPPERS = new Set([
  'paragraph_open',
  'blockquote_open',
  'heading_open',
])
const BLOCK_WRAPPERS_END = new Set([
  'paragraph_close',
  'blockquote_close',
  'heading_close',
])

/** A display formula that opens or closes a list item with a neighbouring item on that side
 * gets room for its focus ring there (the item gap is smaller than the ring). The core rule
 * marks the formula tokens; `math_display` reads the mark. */
function markItemEdges(state: StateCore) {
  const t = state.tokens
  // an item (opened at `open`, closed at `close`) has an item beside it, above or below
  const before = (open: number): false | 'item' | 'nested' => {
    const prev = t[open - 1]
    if (prev?.type === 'list_item_close') return 'item'
    if (!/_list_open$/.test(prev?.type ?? '')) return false
    // the first item of a list nested under the text of an item
    for (let k = open - 2; k >= 0; k--) {
      if (t[k].level < prev.level && t[k].nesting === 1) {
        return t[k].type === 'list_item_open' && k !== open - 2 && 'nested'
      }
    }
    return false
  }
  const after = (close: number) => {
    let j = close + 1
    while (
      /_list_close$/.test(t[j]?.type ?? '') &&
      t[j + 1]?.type === 'list_item_close'
    ) {
      j += 2
    }
    return t[j]?.type === 'list_item_open'
  }
  for (let i = 0; i < t.length; i++) {
    const block = t[i]
    if (block.type !== 'inline' || !block.children) continue
    let open = i - 1
    while (open >= 0 && BLOCK_WRAPPERS.has(t[open].type)) open--
    let close = i + 1
    while (close < t.length && BLOCK_WRAPPERS_END.has(t[close].type)) close++
    const side =
      t[open]?.type === 'list_item_open' ? before(open) : (false as const)
    const meta: ItemEdges = {
      roomBefore: side !== false,
      nested: side === 'nested',
      roomAfter: t[close]?.type === 'list_item_close' && after(close),
    }
    if (!meta.roomBefore && !meta.roomAfter) continue
    for (const child of block.children) {
      if (child.type === 'math_display') child.meta = meta
    }
  }
}

const isSpace = (c: string) => c === ' ' || c === '\t' || c === '\n'

/** `$$...$$` (display, may span soft line breaks) and `$...$` (inline, one line), with the
 * pandoc rules: the opening `$` is not followed by a space or `$`, the closing `$` is not
 * preceded by a space or a backslash and not followed by a digit; `\$` is a literal `$`
 * (the escape rule takes it first); a source over MAX_FORMULA_LENGTH stays text. */
function mathRule(state: StateInline, silent: boolean): boolean {
  const { src, posMax: max, pos: start } = state
  if (src[start] !== '$') return false
  const display = src[start + 1] === '$'
  // The second `$` of a `$$` that was not a formula never opens an inline formula.
  if (!display && src[start - 1] === '$') return false
  const open = start + (display ? 2 : 1)
  if (open >= max) return false
  if (!display && (isSpace(src[open]) || src[open] === '$')) return false

  let end = -1
  for (let i = open; i < max && i - open <= MAX_FORMULA_LENGTH; i++) {
    const c = src[i]
    if (c === '\\') {
      if (!display && src[i + 1] === '\n') return false
      i++
    } else if (c === '\n' && !display) {
      return false
    } else if (c === '$') {
      if (display) {
        if (src[i + 1] === '$') {
          end = i
          break
        }
      } else if (
        i > open &&
        !isSpace(src[i - 1]) &&
        src[i - 1] !== '\\' &&
        !/[0-9]/.test(src[i + 1] ?? '')
      ) {
        end = i
        break
      }
    }
  }
  if (end < 0) return false
  const content = src.slice(open, end)
  if (content.trim() === '') return false
  if (!silent) {
    const token = state.push(display ? 'math_display' : 'math_inline', '', 0)
    token.content = content
  }
  state.pos = end + (display ? 2 : 1)
  return true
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

/** The text of an image's alt: text, escapes and entities (`text_special`) and code span
 * content only, so emphasis and links in it are never kept. */
function altText(children: Token[]): string {
  let out = ''
  for (const child of children) {
    if (
      child.type === 'text' ||
      child.type === 'text_special' ||
      child.type === 'code_inline'
    ) {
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
    const keep: boolean[] = []
    const children = block.children
    for (const [at, child] of children.entries()) {
      if (child.type === 'image') {
        const alt = altText(child.children ?? [])
        if (alt !== '') {
          const text = new state.Token('text', '', 0)
          text.content = alt
          kept.push(text)
        }
      } else if (child.type === 'link_open') {
        // A link whose label holds a display formula is dropped (its label stays): the
        // formula keeps its own keyboard-reachable scroll region (R6).
        // The search runs to the matching close (links can nest, e.g. an autolink in a label).
        let end = at + 1
        for (let depth = 1; end < children.length; end++) {
          if (children[end].type === 'link_open') depth++
          else if (children[end].type === 'link_close' && --depth === 0) break
        }
        const formula = children
          .slice(at + 1, end)
          .some((token) => token.type === 'math_display')
        // A link inside a kept link is dropped too (its label stays): the author's outer
        // link wins, and no `a` ends up inside an `a` (R4-S17).
        const open =
          isWebLink(String(child.attrGet('href') ?? '')) &&
          !formula &&
          !keep.includes(true)
        keep.push(open)
        if (open) kept.push(child)
      } else if (child.type === 'link_close') {
        if (keep.pop()) kept.push(child)
      } else {
        kept.push(child)
      }
    }
    block.children = kept
  }
}
