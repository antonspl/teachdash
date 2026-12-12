import { useTranslation } from 'react-i18next'
import type { Item } from '../api/items'
import { Button } from './Button'
import { Content } from './Content'
import { icons } from './icons'
import { itemTypeKey, typeIconName } from './ItemRows'
import styles from './EditorPane.module.css'

// What the pane shows: the prompt (no item, an unknown id, an id kept while a part failed),
// "Loading…" while the id is unresolved and a part loads, or the item.
export type EditorView =
  | { kind: 'prompt' }
  | { kind: 'loading' }
  | {
      kind: 'item'
      item: Item
      partTitle: string
      position: number
      total: number
      // The course's instruction language: the language of the text.
      lang: string
    }

function theoryText(item: Item): string {
  const payload = item.payload
  const text =
    typeof payload === 'object' && payload !== null && 'text' in payload
      ? (payload as { text: unknown }).text
      : undefined
  return typeof text === 'string' ? text : ''
}

// The actions of the head. The pane acts on them in groups 8 and 9; until then the
// handlers are a seam and the buttons only render.
export type EditorActions = {
  onMove?: (direction: 'up' | 'down') => void
  onDelete?: () => void
}

// The head of the open item: the type icon, the heading and the position line, then the
// word buttons in the visual order "Up", "Down", "Delete". They sit at the right on the
// title's baseline when the column has room for the identity block's minimum, else they
// wrap under it (EH1, EH2).
function EditorHead({
  item,
  partTitle,
  position,
  total,
  actions,
}: {
  item: Item
  partTitle: string
  position: number
  total: number
  actions: EditorActions
}) {
  const { t } = useTranslation()
  const iconName = typeIconName(item.type)
  const Icon = iconName ? icons[iconName] : null
  const heading = item.title?.trim()
    ? item.title
    : t(`items.types.${itemTypeKey(item.type)}.full`)
  return (
    <div className={styles.head}>
      <div className={styles.identity}>
        <span className={styles.icon} aria-hidden="true">
          {Icon ? <Icon /> : null}
        </span>
        <div className={styles.titles}>
          <h2 tabIndex={-1} className={styles.title}>
            {heading}
          </h2>
          <p className={styles.position}>
            {t('items.editor.position', {
              position,
              total,
              part: partTitle,
            })}
          </p>
        </div>
      </div>
      <div className={styles.actions}>
        <Button
          variant="muted"
          disabled={position <= 1}
          ariaLabel={t('items.move.upFor', { title: heading })}
          onClick={() => actions.onMove?.('up')}
        >
          {t('items.move.up')}
        </Button>
        <Button
          variant="muted"
          disabled={position >= total}
          ariaLabel={t('items.move.downFor', { title: heading })}
          onClick={() => actions.onMove?.('down')}
        >
          {t('items.move.down')}
        </Button>
        <Button
          variant="muted"
          ariaLabel={t('items.delete.actionFor', { title: heading })}
          onClick={() => actions.onDelete?.()}
        >
          {t('items.delete.action')}
        </Button>
      </div>
    </div>
  )
}

// The third pane of the lesson page, from 64rem: read-only. The head and the text box share
// one column at most `--reading-width` wide; an unknown type shows the head alone.
export function EditorPane({
  view,
  actions = {},
}: {
  view: EditorView
  actions?: EditorActions
}) {
  const { t } = useTranslation()
  return (
    <section aria-label={t('items.editor.label')} className={styles.pane}>
      {view.kind === 'prompt' ? (
        <p className={styles.muted}>{t('items.editor.empty')}</p>
      ) : view.kind === 'loading' ? (
        <p className={styles.muted}>{t('ui.loading')}</p>
      ) : (
        <div className={styles.column}>
          <EditorHead
            item={view.item}
            partTitle={view.partTitle}
            position={view.position}
            total={view.total}
            actions={actions}
          />
          {itemTypeKey(view.item.type) === 'theory' ? (
            <div className={styles.box}>
              <Content
                text={theoryText(view.item)}
                lang={view.lang}
                headingLevel={3}
              />
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
