import { useTranslation } from 'react-i18next'
import { FALLBACK_LANGUAGE } from '../i18n/detectLanguage'

// The interface languages the instance can use, each named in its own language.
export function useUiLanguages() {
  const { t, i18n } = useTranslation()
  const codes = Object.keys(i18n.options.resources ?? {})
  const labels: Record<string, string> = {}
  for (const code of codes) {
    labels[code] = t(`uiLanguage.name.${code}`, {
      lng: code,
      fallbackLng: FALLBACK_LANGUAGE,
    })
  }
  const current = codes.includes(i18n.language)
    ? i18n.language
    : FALLBACK_LANGUAGE
  return { codes, labels, current }
}
