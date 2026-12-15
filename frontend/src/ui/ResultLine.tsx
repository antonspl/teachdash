import { useTranslation } from 'react-i18next'
import { ClockIcon, RightIcon, WrongIcon } from './icons'
import styles from './ResultLine.module.css'

const results = {
  correct: { Icon: RightIcon, tone: 'success' },
  wrong: { Icon: WrongIcon, tone: 'danger' },
  unchecked: { Icon: ClockIcon, tone: 'neutral' },
} as const

// The result of an answer: an icon and a word, never colour alone. An unknown result shows
// nothing (web-student-content R5-S8).
export function ResultLine({ result }: { result: string }) {
  const { t } = useTranslation()
  if (!Object.hasOwn(results, result)) return null
  const { Icon, tone } = results[result as keyof typeof results]
  return (
    <p className={`${styles.line} ${styles[tone]}`}>
      <Icon />
      <span>{t(`studentLesson.result.${result}`)}</span>
    </p>
  )
}
