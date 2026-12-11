import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router'
import { ApiError } from '../api/client'
import { listCourseStudents } from '../api/courseStudents'
import { listStudentLessons, type StudentLesson } from '../api/lessonAccess'
import { FrameBanner } from '../ui/AppFrame'
import { DataTable, DataTableRow, type DataTableColumn } from '../ui/DataTable'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { Page, PageContent } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'

// The link on the course page passes the student's name and the course title in the state, so
// the h1 and the back label exist at navigation time. Anything else in the state is ignored.
function stateString(state: unknown, key: 'title' | 'courseTitle') {
  const value = (state as Record<string, unknown> | null)?.[key]
  return typeof value === 'string' && value !== '' ? value : undefined
}

function isNotFound(failure: unknown) {
  return failure instanceof ApiError && failure.status === 404
}

export function StudentLessonsPage() {
  const { courseId = '', studentId = '' } = useParams()
  // A new course or student id starts a fresh page state.
  return (
    <LessonsView
      key={`${courseId}/${studentId}`}
      courseId={courseId}
      studentId={studentId}
    />
  )
}

function LessonsView({
  courseId,
  studentId,
}: {
  courseId: string
  studentId: string
}) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const wide = useOutletContext<boolean>()
  const columns = [
    {
      header: t('lessonAccess.columns.title'),
      size: 'primary',
      narrow: 'primary',
    },
    {
      header: t('lessonAccess.columns.actions'),
      size: 'fit',
      narrow: 'full',
      kind: 'actions',
    },
  ] as const satisfies readonly DataTableColumn[]
  const [lessons, setLessons] = useState<StudentLesson[]>()
  // The name the course's students list gave, when the link carried none.
  const [found, setFound] = useState<string>()
  const [loadError, setLoadError] = useState(false)
  const [notAssigned, setNotAssigned] = useState(false)
  const [retrying, setRetrying] = useState(false)
  // Where focus goes once a retry has settled: the pressed button is gone after a success.
  const [settled, setSettled] = useState<'title' | 'retry'>()
  const retryButton = useRef<HTMLButtonElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  const loadSeq = useRef(0)
  const fromState = stateString(location.state, 'title')
  const courseTitle = stateString(location.state, 'courseTitle')

  // The lessons and, when the link carried no name, the course's students load together, and
  // the page stays in the loading state until both have answered, so no row is live without
  // the student's name. A 404 of either one, or a students list without the student, is the
  // not-assigned state; any other failure is the load error. Only the newest load may change
  // the state, and none after unmount.
  const load = useCallback(
    async (isRetry: boolean) => {
      const seq = ++loadSeq.current
      if (isRetry) {
        setRetrying(true)
      }
      const [list, students] = await Promise.allSettled([
        listStudentLessons(courseId, studentId),
        fromState === undefined
          ? listCourseStudents(courseId)
          : Promise.resolve(undefined),
      ])
      if (!mounted.current || seq !== loadSeq.current) {
        return
      }
      const entry =
        students.status === 'fulfilled'
          ? students.value?.find((student) => student.id === studentId)
          : undefined
      const missing =
        fromState === undefined &&
        students.status === 'fulfilled' &&
        entry === undefined
      const gone =
        (list.status === 'rejected' && isNotFound(list.reason)) ||
        (students.status === 'rejected' && isNotFound(students.reason)) ||
        missing
      const failed =
        list.status === 'rejected' || students.status === 'rejected'
      setRetrying(false)
      if (entry) {
        setFound(entry.name)
      }
      if (gone) {
        setNotAssigned(true)
        setLoadError(false)
        setLessons(undefined)
      } else if (failed) {
        setLoadError(true)
      } else if (list.status === 'fulfilled') {
        setLessons(list.value)
        setLoadError(false)
        setNotAssigned(false)
      }
      setSettled(isRetry ? (!gone && failed ? 'retry' : 'title') : undefined)
    },
    [courseId, studentId, fromState],
  )

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load(false)
    return () => {
      mounted.current = false
    }
  }, [load])

  useLayoutEffect(() => {
    if (settled === 'title') {
      ;(document.querySelector('main h1') as HTMLElement | null)?.focus()
    }
    if (settled === 'retry') {
      retryButton.current?.focus()
    }
  }, [settled])

  const name = fromState ?? found
  const title = name
    ? t('lessonAccess.title', { name })
    : t('lessonAccess.titleFallback')
  const courseLink = `/teacher/courses/${encodeURIComponent(courseId)}`

  return (
    <Page layout="full">
      <PageHeader
        title={title}
        phoneTitleBar
        back={
          wide
            ? undefined
            : {
                label: courseTitle ?? t('lessons.pageTitleFallback'),
                onClick: () => void navigate(courseLink),
                avoidBelow: content,
              }
        }
      />
      <PageContent ref={content}>
        <FrameBanner />
        {notAssigned ? (
          <>
            <StatusMessage tone="danger">
              {t('lessonAccess.notAssigned')}
            </StatusMessage>
            <Text>
              <TextLink to={courseLink}>{t('lessonAccess.toCourse')}</TextLink>
            </Text>
          </>
        ) : loadError ? (
          <ErrorWithRetry
            message={t('lessonAccess.loadFailed')}
            retryVariant="secondary"
            busy={retrying}
            retryRef={retryButton}
            onRetry={() => {
              setSettled(undefined)
              void load(true)
            }}
          />
        ) : lessons === undefined ? (
          <Text>{t('ui.loading')}</Text>
        ) : lessons.length === 0 ? (
          <>
            <Text>{t('lessonAccess.empty')}</Text>
            <Text>
              <TextLink to={courseLink}>{t('lessonAccess.toCourse')}</TextLink>
            </Text>
          </>
        ) : null}
      </PageContent>
      {lessons && lessons.length > 0 && !notAssigned && !loadError ? (
        <DataTable label={t('lessonAccess.tableLabel')} columns={columns}>
          {lessons.map((lesson) => (
            <DataTableRow
              key={lesson.id}
              position={lesson.position}
              name={lesson.title}
              cells={['']}
            />
          ))}
        </DataTable>
      ) : null}
    </Page>
  )
}
