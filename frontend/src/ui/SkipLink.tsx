import { useTranslation } from 'react-i18next'
import styles from './SkipLink.module.css'

// A link to an element of the page that shows only while it has focus. It moves focus to the
// element with `targetId` and leaves the address alone, so the router is not reached. The
// caller sits it in a `position: relative` container, the anchor of its overlay.
export function SkipLink({
  targetId,
  edge = 'start',
}: {
  targetId: string
  // Where the focused overlay sits in its container: its top (`start`) or just under it (`end`).
  edge?: 'start' | 'end'
}) {
  const { t } = useTranslation()
  return (
    <a
      href={`#${targetId}`}
      className={edge === 'end' ? styles.linkEnd : styles.link}
      onClick={(event) => {
        event.preventDefault()
        document.getElementById(targetId)?.focus()
      }}
    >
      {t('items.editor.skip')}
    </a>
  )
}
