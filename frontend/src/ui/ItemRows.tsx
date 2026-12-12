import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Item } from '../api/items'
import { icons, type IconName } from './icons'
import { useIsWide } from './useIsWide'
import styles from './ItemRows.module.css'

// The icon of each known item type; any other type has an empty icon slot and "Other".
const TYPE_ICONS: Readonly<Record<string, IconName>> = { theory: 'tTheory' }

// The first line of the item's text that is not blank, as written (no Markdown); empty for
// an item with no text.
export function firstLine(item: Item): string {
  const payload = item.payload
  const text =
    typeof payload === 'object' && payload !== null && 'text' in payload
      ? (payload as { text: unknown }).text
      : undefined
  if (typeof text !== 'string') return ''
  return (
    text
      .split(/\r\n|\r|\n/)
      .find((line) => line.trim() !== '')
      ?.trim() ?? ''
  )
}

// The icon of an item's type, undefined for a type with none (an empty slot).
export function typeIconName(type: string): IconName | undefined {
  return TYPE_ICONS[type]
}

export function itemTypeKey(type: string): 'theory' | 'other' {
  return type in TYPE_ICONS ? 'theory' : 'other'
}

// What a ready part holds below its head: the rows, or the empty text, then `children`
// ("Add item"), `--space-inline` apart.
export function ItemsBody({
  title,
  items,
  selectedId,
  onChoose,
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
}: {
  title: string
  items: Item[]
  selectedId?: string
  onChoose?: (item: Item, row: HTMLButtonElement) => void
}) {
  const { t } = useTranslation()
  const wide = useIsWide()
  return (
    <ul aria-label={t('items.listLabel', { title })} className={styles.list}>
      {items.map((item) => {
        const kind = itemTypeKey(item.type)
        const name = t(`items.types.${kind}.short`)
        const text = firstLine(item)
        const iconName = typeIconName(item.type)
        const Icon = iconName ? icons[iconName] : null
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
          </li>
        )
      })}
    </ul>
  )
}
