import katex from 'katex'
import 'katex/dist/katex.min.css'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './Content.module.css'
import {
  FORMULA_ATTRIBUTE,
  renderContentHtml,
  type HeadingLevel,
} from './contentMarkdown'

type ContentProps = {
  /** The teacher's Markdown text. */
  text: string
  /** The language of the text; set as `lang` on the root. Required, never inferred. */
  lang: string
  /** The level of the first heading the text may hold; the host's own heading is above it. */
  headingLevel: HeadingLevel
}

/** KaTeX refuses every command that needs trust (`\href`, `\url`, `\includegraphics`,
 * `\html*`) by throwing, so the error node shows and no link, image or attribute exists. */
function refuseTrust(): never {
  throw new Error('untrusted TeX command')
}

/** The commands that need trust. KaTeX does not call `trust` for an address with a "weird
 * colon" (`javascript&colon;x`) and draws its own red text instead, so the source is checked
 * first: the formula then shows its TeX source like every other refused command. */
const TRUST_COMMAND = /\\(?:href|url|includegraphics|html[A-Za-z]*)(?![A-Za-z])/

/** A fresh `macros` object for each formula, so `\gdef` never reaches another formula. */
function drawFormula(tex: string, target: HTMLElement, displayMode: boolean) {
  if (TRUST_COMMAND.test(tex)) refuseTrust()
  katex.render(tex, target, {
    throwOnError: true,
    trust: refuseTrust,
    maxExpand: 100,
    maxSize: 10,
    strict: 'ignore',
    output: 'htmlAndMathml',
    displayMode,
    macros: {},
  })
}

/** The error node: a hidden prefix and the TeX source, both set as text. */
function errorNode(prefix: string, tex: string): HTMLElement {
  const node = document.createElement('span')
  node.className = styles.formulaError
  const hidden = document.createElement('span')
  hidden.className = styles.visuallyHidden
  hidden.textContent = `${prefix} `
  node.append(hidden, document.createTextNode(tex))
  return node
}

/**
 * Renders a teacher's Markdown text safely. The HTML string comes from markdown-it with
 * raw HTML off and a link allow-list; this component is the only place in the codebase
 * that sets `innerHTML`, and its only input is that string.
 */
export function Content({ text, lang, headingLevel }: ContentProps) {
  const { t, i18n } = useTranslation()
  const uiLang = i18n.resolvedLanguage ?? i18n.language
  const html = useMemo(
    () =>
      renderContentHtml(
        {
          uiLang,
          opensInNewTab: t('content.opensInNewTab'),
          scrollTable: t('content.scroll.table'),
          scrollCode: t('content.scroll.code'),
          scrollFormula: t('content.scroll.formula'),
        },
        text,
        headingLevel,
      ),
    [t, uiLang, text, headingLevel],
  )
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const rootElement = root.current!
    rootElement.innerHTML = html
    const prefix = t('content.formulaError')
    for (const placeholder of rootElement.querySelectorAll<HTMLElement>(
      `[${FORMULA_ATTRIBUTE}]`,
    )) {
      const tex = placeholder.textContent ?? ''
      const display = placeholder.getAttribute(FORMULA_ATTRIBUTE) === 'display'
      placeholder.textContent = ''
      try {
        drawFormula(tex, placeholder, display)
      } catch {
        // Any error, not only a ParseError: the formula shows its source instead.
        placeholder.textContent = ''
        placeholder.append(errorNode(prefix, tex))
      }
    }
  }, [html, t])
  return <div ref={root} lang={lang} className={styles.content} />
}
