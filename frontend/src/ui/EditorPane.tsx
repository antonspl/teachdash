import type { ReactNode, Ref } from 'react'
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

// The actions of the head: "Up" and "Down" move the item, "Delete" opens the page's dialog.
// The page reads the buttons through the refs to give focus (R3-S8, R3-S9, R3-S15).
export type EditorActions = {
  onMove?: (direction: 'up' | 'down') => void
  onDelete?: () => void
  registerUp?: (element: HTMLButtonElement | null) => void
  registerDown?: (element: HTMLButtonElement | null) => void
  registerDelete?: (element: HTMLButtonElement | null) => void
}

// The head of the open item: the type icon, the heading and the position line, then the
// word buttons in the visual order "Up", "Down", "Delete". They sit at the right on the
// title's baseline when the column has room for the identity block's minimum, else they
// wrap under it (EH1, EH2). On phones "Delete" is at the right of the title's first line and
// "Up" and "Down" are on the line below, in that order in the DOM too (EV1, EV2).
function EditorHead({
  item,
  partTitle,
  position,
  total,
  actions,
  phone,
  headingRef,
}: {
  item: Item
  partTitle: string
  position: number
  total: number
  actions: EditorActions
  phone: boolean
  headingRef?: Ref<HTMLHeadingElement>
}) {
  const { t } = useTranslation()
  const iconName = typeIconName(item.type)
  const Icon = iconName ? icons[iconName] : null
  const heading = item.title?.trim()
    ? item.title
    : t(`items.types.${itemTypeKey(item.type)}.full`)
  const upButton = (
    <Button
      ref={(element) => actions.registerUp?.(element)}
      variant="muted"
      disabled={position <= 1}
      ariaLabel={t('items.move.upFor', { title: heading })}
      onClick={() => actions.onMove?.('up')}
    >
      {t('items.move.up')}
    </Button>
  )
  const downButton = (
    <Button
      ref={(element) => actions.registerDown?.(element)}
      variant="muted"
      disabled={position >= total}
      ariaLabel={t('items.move.downFor', { title: heading })}
      onClick={() => actions.onMove?.('down')}
    >
      {t('items.move.down')}
    </Button>
  )
  const deleteButton = (
    <Button
      ref={(element) => actions.registerDelete?.(element)}
      variant="muted"
      ariaLabel={t('items.delete.actionFor', { title: heading })}
      onClick={() => actions.onDelete?.()}
    >
      {t('items.delete.action')}
    </Button>
  )
  return (
    <div className={styles.head}>
      <div className={styles.identity}>
        <span className={styles.icon} aria-hidden="true">
          {Icon ? <Icon /> : null}
        </span>
        <div className={styles.titles}>
          <h2 tabIndex={-1} ref={headingRef} className={styles.title}>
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
      {phone ? (
        <>
          {deleteButton}
          <div className={styles.moves}>
            {upButton}
            {downButton}
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          {upButton}
          {downButton}
          {deleteButton}
        </div>
      )}
    </div>
  )
}

// The third pane of the lesson page, from 64rem: read-only. The head and the text box share
// one column at most `--reading-width` wide; an unknown type shows the head alone.
export function EditorPane({
  view,
  actions = {},
  phone = false,
  headingRef,
  notice,
}: {
  view: EditorView
  actions?: EditorActions
  // The phone editor view (below 64rem): no pane chrome, the head of EV1 and EV2.
  phone?: boolean
  headingRef?: Ref<HTMLHeadingElement>
  // An alert directly under the head, `--space-inline` below it (a failed move, M4).
  notice?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <section
      aria-label={t('items.editor.label')}
      className={phone ? styles.view : styles.pane}
    >
      {view.kind === 'prompt' ? (
        <p className={styles.muted}>{t('items.editor.empty')}</p>
      ) : view.kind === 'loading' ? (
        <p className={styles.muted}>{t('ui.loading')}</p>
      ) : (
        <div className={styles.column}>
          <div className={styles.headBlock}>
            <EditorHead
              item={view.item}
              partTitle={view.partTitle}
              position={view.position}
              total={view.total}
              actions={actions}
              phone={phone}
              headingRef={headingRef}
            />
            {notice}
          </div>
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
