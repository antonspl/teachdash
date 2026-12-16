import { ChevDownIcon } from './icons'
import styles from './InlineSelect.module.css'

// A native select standing inside a line of text: a gap of the dropdown item. The wrapper is a
// `<span>`, valid inside a `<p>`. The empty first option (`placeholder`, "Choose") is always
// selectable; the others carry their index in `options` as the value, in the given order. It
// holds nothing itself: the caller keeps the picked value ("" or an index) and nothing is sent.
export function InlineSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  lang,
  placeholderLang,
}: {
  // The accessible name, for example "Gap 1".
  label: string
  // "" for the empty option, else the index of the picked option as a string.
  value: string
  onChange: (value: string) => void
  options: string[]
  // The text of the empty option (UI text).
  placeholder: string
  // The language of the options (the course language).
  lang?: string
  // The language of the empty option (the UI language).
  placeholderLang?: string
}) {
  return (
    <span className={styles.wrap}>
      <select
        className={styles.select}
        aria-label={label}
        value={value}
        lang={lang}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" lang={placeholderLang}>
          {placeholder}
        </option>
        {options.map((option, index) => (
          <option key={index} value={String(index)}>
            {option}
          </option>
        ))}
      </select>
      <span className={styles.arrow} aria-hidden="true">
        <ChevDownIcon />
      </span>
    </span>
  )
}
