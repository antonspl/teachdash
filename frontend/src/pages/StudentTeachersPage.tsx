import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { listMyTeachers, type StudentTeacher } from '../api/studentTeachers'
import { FrameBanner } from '../ui/AppFrame'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { LiveStatus } from '../ui/LiveStatus'
import { Page } from '../ui/Page'
import { Text } from '../ui/Text'
import { TitleBar } from '../ui/TitleBar'

export function StudentTeachersPage() {
  const { t } = useTranslation()
  const [teachers, setTeachers] = useState<StudentTeacher[]>()
  const [loadError, setLoadError] = useState(false)
  const [retrying, setRetrying] = useState(false)
  // Where focus goes once a retry has settled: the pressed button is gone after a success.
  const [settled, setSettled] = useState<'title' | 'retry'>()
  const title = useRef<HTMLHeadingElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const mounted = useRef(false)
  const loadSeq = useRef(0)

  // Only the newest load may change the state, and none after unmount.
  const load = useCallback(async (isRetry: boolean) => {
    const seq = ++loadSeq.current
    if (isRetry) {
      setRetrying(true)
    }
    try {
      const list = await listMyTeachers()
      if (mounted.current && seq === loadSeq.current) {
        setTeachers(list)
        setLoadError(false)
        setRetrying(false)
        setSettled(isRetry ? 'title' : undefined)
      }
    } catch {
      if (mounted.current && seq === loadSeq.current) {
        setLoadError(true)
        setRetrying(false)
        setSettled(isRetry ? 'retry' : undefined)
      }
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load(false)
    return () => {
      mounted.current = false
    }
  }, [load])

  useLayoutEffect(() => {
    if (settled === 'title') title.current?.focus()
    if (settled === 'retry') retryButton.current?.focus()
  }, [settled])

  const teacher = teachers?.[0]
  const text =
    teachers === undefined || loadError
      ? ''
      : teacher
        ? t('studentTeachers.announce', { name: teacher.name })
        : t('studentTeachers.empty')

  return (
    <Page>
      <TitleBar title={t('rail.teachers')} reading titleRef={title} />
      <FrameBanner />
      <LiveStatus message={text} />
      {loadError ? (
        <ErrorWithRetry
          message={t('studentTeachers.loadFailed')}
          retryVariant="secondary"
          busy={retrying}
          retryRef={retryButton}
          onRetry={() => {
            setSettled(undefined)
            void load(true)
          }}
        />
      ) : teachers === undefined ? (
        <Text>{t('ui.loading')}</Text>
      ) : teacher ? (
        <Text wrap strong>
          {teacher.name}
        </Text>
      ) : (
        <Text>{t('studentTeachers.empty')}</Text>
      )}
    </Page>
  )
}
