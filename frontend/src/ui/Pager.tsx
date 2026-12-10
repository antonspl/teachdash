import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from './IconButton'
import styles from './Pager.module.css'

// "Page n of m" between two chevrons. The ends are native `disabled`; the owner moves focus
// when a press disables the pressed button (the refs are for that).
export function Pager({
  page,
  pages,
  onPrevious,
  onNext,
  previousRef,
  nextRef,
}: {
  page: number
  pages: number
  onPrevious: () => void
  onNext: () => void
  previousRef?: Ref<HTMLButtonElement>
  nextRef?: Ref<HTMLButtonElement>
}) {
  const { t, i18n } = useTranslation()
  const format = new Intl.NumberFormat(i18n.resolvedLanguage)
  return (
    <nav aria-label={t('adminTeachers.pager.label')} className={styles.pager}>
      <IconButton
        ref={previousRef}
        icon="chevLeft"
        labelKey="adminTeachers.pager.previous"
        disabled={page <= 1}
        onClick={onPrevious}
      />
      <span className={styles.text}>
        {t('adminTeachers.pager.page', {
          page: format.format(page),
          pages: format.format(pages),
        })}
      </span>
      <IconButton
        ref={nextRef}
        icon="chevRight"
        labelKey="adminTeachers.pager.next"
        disabled={page >= pages}
        onClick={onNext}
      />
    </nav>
  )
}
