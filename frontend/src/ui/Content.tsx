import { useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './Content.module.css'
import { renderContentHtml, type HeadingLevel } from './contentMarkdown'

type ContentProps = {
  /** The teacher's Markdown text. */
  text: string
  /** The language of the text; set as `lang` on the root. Required, never inferred. */
  lang: string
  /** The level of the first heading the text may hold; the host's own heading is above it. */
  headingLevel: HeadingLevel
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
    root.current!.innerHTML = html
  }, [html])
  return <div ref={root} lang={lang} className={styles.content} />
}
