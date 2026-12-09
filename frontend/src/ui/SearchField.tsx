import { useId, type Ref } from 'react'
import fieldStyles from './Field.module.css'
import { SearchIcon } from './icons'
import styles from './SearchField.module.css'

// The admin lists' search: a labelled `type="search"` input with the search icon inset, in a
// `<form role="search">`. Enter submits without a page reload; the owner decides what a
// change and a submit do.
export function SearchField({
  label,
  value,
  onChange,
  onSubmit,
  inputRef,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  inputRef?: Ref<HTMLInputElement>
}) {
  const id = useId()
  return (
    <form
      role="search"
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className={`${fieldStyles.field} ${fieldStyles.flush}`}>
        <label htmlFor={id} className={fieldStyles.label}>
          {label}
        </label>
        <div className={fieldStyles.selectWrap}>
          <input
            ref={inputRef}
            id={id}
            type="search"
            maxLength={200}
            autoComplete="off"
            className={`${fieldStyles.input} ${fieldStyles.selectWithIcon} ${styles.input}`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          <span className={fieldStyles.selectIcon} aria-hidden="true">
            <SearchIcon />
          </span>
        </div>
      </div>
    </form>
  )
}
