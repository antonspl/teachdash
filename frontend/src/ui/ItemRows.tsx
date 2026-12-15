import { use, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Item } from '../api/items'
import { entryFor, ItemTypesContext, typeNames } from '../items/registry'
import { firstLine, payloadText } from '../items/text'
import { icons } from './icons'
import { useIsWide } from './useIsWide'
import styles from './ItemRows.module.css'

// The open draft of a part (web-content-items R15): the type it was picked with and whether it
// is the open item. It is one more row, last in its part, and is not an item.
export type DraftRow = {
  type: string
  selected: boolean
  onChoose?: (row: HTMLButtonElement) => void
}

// What a ready part holds below its head: the rows, or the empty text, then `children`
// ("Add item"), `--space-inline` apart.
export function ItemsBody({
  title,
  items,
  selectedId,
  onChoose,
  afterSelected,
  draft,
  notice,
  children,
}: {
  title: string
  items: Item[]
  // An alert above the rows (the reload failed, the item is gone), `--space-inline` over them.
  notice?: ReactNode
  // The selected item (task 2.3 sets it from `?item`); a row shows it only from 64rem.
  selectedId?: string
  // A row was pressed; the page decides what choosing does.
  onChoose?: (item: Item, row: HTMLButtonElement) => void
  // Rendered in the selected row's list item, after its button (the second skip link).
  afterSelected?: ReactNode
  // The draft open in this part: its row comes last, so the empty text gives way to it.
  draft?: DraftRow
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div className={styles.body}>
      {notice}
      {items.length === 0 && draft === undefined ? (
        <p className={styles.empty}>{t('items.empty')}</p>
      ) : (
        <ItemRows
          title={title}
          items={items}
          selectedId={selectedId}
          onChoose={onChoose}
          afterSelected={afterSelected}
          draft={draft}
        />
      )}
      {children}
    </div>
  )
}

// The rows of one part, a list named after the part. Each row is one button; the selected
// row is marked only from 64rem (phones have two views and no selected row).
export function ItemRows({
  title,
  items,
  selectedId,
  onChoose,
  afterSelected,
  draft,
}: {
  title: string
  items: Item[]
  selectedId?: string
  onChoose?: (item: Item, row: HTMLButtonElement) => void
  afterSelected?: ReactNode
  draft?: DraftRow
}) {
  const { t } = useTranslation()
  const wide = useIsWide()
  const types = use(ItemTypesContext)
  return (
    <ul aria-label={t('items.listLabel', { title })} className={styles.list}>
      {items.map((item) => {
        // A type with no entry is "Other": an empty icon slot and the first line of a
        // `payload.text` when there is one.
        const entry = entryFor(item.type, types)
        const name = t(typeNames(entry).short)
        const text = entry
          ? entry.outlineText(item.payload)
          : firstLine(payloadText(item.payload))
        const Icon = entry ? icons[entry.icon] : null
        const selected = wide && selectedId === item.id
        return (
          <li key={item.id}>
            <button
              type="button"
              className={styles.row}
              data-item-id={item.id}
              aria-current={selected ? 'true' : undefined}
              aria-label={text ? `${name}, ${text}` : name}
              onClick={(event) => onChoose?.(item, event.currentTarget)}
            >
              <span className={styles.icon} aria-hidden="true">
                {Icon ? <Icon /> : null}
              </span>
              <span className={styles.type}>{name}</span>
              <span className={styles.text}>{text}</span>
            </button>
            {selected ? afterSelected : null}
          </li>
        )
      })}
      {draft ? (
        <DraftItemRow
          draft={draft}
          selected={wide && draft.selected}
          afterSelected={afterSelected}
        />
      ) : null}
    </ul>
  )
}

// The row of the open draft: the type's icon and short name as any row, and the muted text
// "Not saved yet" in place of an outline text. It has no item id, so no row lookup finds it.
function DraftItemRow({
  draft,
  selected,
  afterSelected,
}: {
  draft: DraftRow
  selected: boolean
  afterSelected?: ReactNode
}) {
  const { t } = useTranslation()
  const entry = entryFor(draft.type, use(ItemTypesContext))
  const name = t(typeNames(entry).short)
  const text = t('items.draft.notSaved')
  const Icon = entry ? icons[entry.icon] : null
  return (
    <li>
      <button
        type="button"
        className={styles.row}
        data-draft-row=""
        aria-current={selected ? 'true' : undefined}
        aria-label={`${name}, ${text}`}
        onClick={(event) => draft.onChoose?.(event.currentTarget)}
      >
        <span className={styles.icon} aria-hidden="true">
          {Icon ? <Icon /> : null}
        </span>
        <span className={styles.type}>{name}</span>
        <span className={`${styles.text} ${styles.draftText}`}>{text}</span>
      </button>
      {selected ? afterSelected : null}
    </li>
  )
}
