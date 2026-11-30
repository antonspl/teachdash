import { useTranslation } from 'react-i18next'
import { setUiLanguage } from '../i18n'
import { Select } from './Select'
import styles from './UiLanguageSelect.module.css'
import { useUiLanguages } from './useUiLanguages'

// The interface language switch. Not the course or native language select.
export function UiLanguageSelect() {
  const { t } = useTranslation()
  const { codes: languages, labels, current } = useUiLanguages()
  const optionLang: Record<string, string> = {}
  for (const code of languages) {
    optionLang[code] = code
  }
  return (
    <div className={styles.wrap}>
      <Select
        flush
        icon="globe"
        label={t('uiLanguage.label')}
        hideLabel
        value={current}
        onChange={(value) => void setUiLanguage(value)}
        options={languages}
        labels={labels}
        optionLang={optionLang}
      />
    </div>
  )
}
