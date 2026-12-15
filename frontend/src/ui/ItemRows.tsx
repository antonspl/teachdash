import { use, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Item } from '../api/items'
import { entryFor, ItemTypesContext, typeNames } from '../items/registry'
import { firstLine, payloadText } from '../items/text'
import { icons } from './icons'
import { useIsWide } from './useIsWide'
import styles from './ItemRows.module.css'

// What a ready part holds below its head: the rows, or the empty text, then `children`
// ("Add item"), `--space-inline` apart.
export function ItemsBody({
  title,
  items,
  selectedId,
  onChoose,
  afterSelected,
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
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div className={styles.body}>
      {notice}
      {items.length === 0 ? (
        <p className={styles.empty}>{t('items.empty')}</p>
      ) : (
        <ItemRows
          title={title}
          items={items}
          selectedId={selectedId}
          onChoose={onChoose}
          afterSelected={afterSelected}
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
}: {
  title: string
  items: Item[]
  selectedId?: string
  onChoose?: (item: Item, row: HTMLButtonElement) => void
  afterSelected?: ReactNode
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
    </ul>
  )
}
