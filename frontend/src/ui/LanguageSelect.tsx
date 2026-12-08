import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { useLanguages, type Languages } from '../api/useLanguages'
import { ErrorWithRetry } from './ErrorWithRetry'
import { Select } from './Select'

type LanguageSelectProps = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
  ariaRequired?: boolean
  disabled?: boolean
  inputRef?: Ref<HTMLSelectElement>
  // The select's hint, and the id of a hint shown by another select that describes this one.
  hint?: string
  hintId?: string
  describedBy?: string
  // A first option with this label that chooses no language (the value is '').
  noneLabel?: string
  // A load shared with other selects (from `useLanguages`); the form shows its error once.
  languages?: Languages
}

// Without `languages` the select loads its own list and shows its error and "Try again".
export function LanguageSelect(props: LanguageSelectProps) {
  return props.languages ? (
    <LanguageSelectView {...props} languages={props.languages} />
  ) : (
    <OwnLanguageSelect {...props} />
  )
}

function OwnLanguageSelect(props: LanguageSelectProps) {
  const languages = useLanguages()
  return <LanguageSelectView {...props} languages={languages} showError />
}

// The retry banner of a shared load, for the form to show once.
export function LanguagesError({ languages }: { languages: Languages }) {
  const { t } = useTranslation()
  return languages.failed ? (
    <ErrorWithRetry
      message={t('languages.loadFailed')}
      onRetry={languages.retry}
      retryVariant="secondary"
    />
  ) : null
}

function LanguageSelectView({
  label,
  value,
  onChange,
  error,
  required,
  ariaRequired,
  disabled,
  inputRef,
  hint,
  hintId,
  describedBy,
  noneLabel,
  languages,
  showError,
}: LanguageSelectProps & { languages: Languages; showError?: boolean }) {
  const { t } = useTranslation()
  const { codes } = languages

  // The stored value is always offered, even when the list lacks it or failed.
  const known =
    value === '' || codes.includes(value) ? codes : [...codes, value]
  const options = noneLabel === undefined ? known : ['', ...known]
  const labels: Record<string, string> = {}
  for (const code of known) {
    labels[code] = t(`languages.${code}`, { defaultValue: code })
  }
  if (noneLabel !== undefined) {
    labels[''] = noneLabel
  }

  return (
    <>
      <Select
        label={label}
        value={value}
        onChange={onChange}
        options={options}
        labels={labels}
        placeholder={
          value === '' && noneLabel === undefined
            ? t('languages.choose')
            : undefined
        }
        error={error}
        required={required}
        ariaRequired={ariaRequired}
        disabled={disabled}
        inputRef={inputRef}
        hint={hint}
        hintId={hintId}
        describedBy={describedBy}
      />
      {showError ? <LanguagesError languages={languages} /> : null}
    </>
  )
}
