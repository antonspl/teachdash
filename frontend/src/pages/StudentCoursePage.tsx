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
import {
  listMyCourses,
  listMyLessons,
  type StudentLesson,
} from '../api/studentCourses'
import { FrameBanner } from '../ui/AppFrame'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { Page, PageIntro } from '../ui/Page'
import { ShortLinkList, ShortLinkStatusRow } from '../ui/ShortLinkList'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import { TitleBar } from '../ui/TitleBar'

// The course title the link on the student's home passed in the navigation state: only a
// non-empty string counts.
function stateTitle(state: unknown): string | undefined {
  if (typeof state === 'object' && state !== null && 'title' in state) {
    return typeof state.title === 'string' && state.title !== ''
      ? state.title
      : undefined
  }
  return undefined
}

export function StudentCoursePage() {
  const { courseId = '' } = useParams()
  // A new course id is a new page: nothing of the old one is kept.
  return <CourseLessons key={courseId} courseId={courseId} />
}

function CourseLessons({ courseId }: { courseId: string }) {
  const { t } = useTranslation()
  const wide = useOutletContext<boolean>()
  const navigate = useNavigate()
  const location = useLocation()
  // Read once: a reload keeps the history state and so the old title, which is accepted.
  const [fromState] = useState(() => stateTitle(location.state))
  const [lookedUp, setLookedUp] = useState<string>()
  const [lessons, setLessons] = useState<StudentLesson[]>()
  const [loadError, setLoadError] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [retrying, setRetrying] = useState(false)
  // Where focus goes once a retry has settled: the pressed button is gone after a success.
  const [settled, setSettled] = useState<'title' | 'retry'>()
  const title = useRef<HTMLHeadingElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const intro = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  const loadSeq = useRef(0)

  // Only the newest load may change the state, and none after unmount.
  const load = useCallback(
    async (isRetry: boolean) => {
      const seq = ++loadSeq.current
      if (isRetry) {
        setRetrying(true)
      }
      const current = () => mounted.current && seq === loadSeq.current
      try {
        const list = await listMyLessons(courseId)
        if (current()) {
          setLessons(list)
          setLoadError(false)
          setNotFound(false)
          setRetrying(false)
          setSettled(isRetry ? 'title' : undefined)
        }
      } catch (failure) {
        if (!current()) return
        const gone = failure instanceof ApiError && failure.status === 404
        setNotFound(gone)
        setLoadError(!gone)
        setRetrying(false)
        setSettled(isRetry ? (gone ? 'title' : 'retry') : undefined)
      }
    },
    [courseId],
  )

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load(false)
    return () => {
      mounted.current = false
    }
  }, [load])

  // The title lookup runs beside the lessons request and only fills the h1; its failure
  // is not shown and it never holds the list.
  useEffect(() => {
    if (fromState !== undefined) return
    const controller = new AbortController()
    listMyCourses(controller.signal)
      .then((courses) => {
        setLookedUp(courses.find((course) => course.id === courseId)?.title)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [fromState, courseId])

  useLayoutEffect(() => {
    if (settled === 'title') title.current?.focus()
    if (settled === 'retry') retryButton.current?.focus()
  }, [settled])

  const heading = notFound
    ? t('lessons.pageTitleFallback')
    : (fromState ?? lookedUp ?? t('lessons.pageTitleFallback'))
  const showList = !notFound && !loadError && lessons && lessons.length > 0

  return (
    <Page layout="home">
      <TitleBar
        title={heading}
        reading
        titleRef={title}
        back={
          wide
            ? undefined
            : {
                label: t('rail.home'),
                onClick: () => void navigate('/student'),
                avoidBelow: intro,
              }
        }
      />
      <PageIntro ref={intro}>
        <FrameBanner />
        {notFound ? (
          <>
            <StatusMessage tone="danger">
              {t('studentLessons.notFound')}
            </StatusMessage>
            <Text>
              <TextLink to="/student">{t('studentLessons.toHome')}</TextLink>
            </Text>
          </>
        ) : loadError ? (
          <ErrorWithRetry
            message={t('studentLessons.loadFailed')}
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
          <Text>{t('studentLessons.empty')}</Text>
        ) : null}
      </PageIntro>
      {showList ? (
        <ShortLinkList label={t('studentLessons.listLabel')}>
          {lessons.map((lesson) => (
            <ShortLinkStatusRow
              key={lesson.id}
              icon={lesson.open ? undefined : 'lock'}
              muted={!lesson.open}
              to={
                lesson.open
                  ? `/student/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lesson.id)}`
                  : undefined
              }
              linkState={
                lesson.open
                  ? { title: lesson.title, courseTitle: fromState ?? lookedUp }
                  : undefined
              }
              state={t(
                lesson.open
                  ? 'lessonAccess.state.open'
                  : 'lessonAccess.state.closed',
              )}
            >
              {lesson.title}
            </ShortLinkStatusRow>
          ))}
        </ShortLinkList>
      ) : null}
    </Page>
  )
}
