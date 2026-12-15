import {
  use,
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
import { listMyCourses, type StudentCourse } from '../api/studentCourses'
import {
  getLesson,
  listAnswers,
  submitAnswer,
  type StoredAnswer,
  type LessonItem as LessonItemData,
  type StudentLessonView,
} from '../api/studentLessons'
import { entryFor, ItemTypesContext, type Lang } from '../items/registry'
import { FrameBanner } from '../ui/AppFrame'
import { AnswerFrame } from '../ui/AnswerFrame'
import { BackLink } from '../ui/BackLink'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { ItemBoundary } from '../ui/ItemBoundary'
import { LessonItem } from '../ui/LessonItem'
import { Page, PageIntro } from '../ui/Page'
import { Section } from '../ui/Section'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import { TitleBar } from '../ui/TitleBar'

// A title the course page passed in the navigation state: only a non-empty string counts.
function stateText(state: unknown, key: 'title' | 'courseTitle') {
  if (typeof state === 'object' && state !== null && key in state) {
    const value = (state as Record<string, unknown>)[key]
    return typeof value === 'string' && value !== '' ? value : undefined
  }
  return undefined
}

export function StudentLessonPage() {
  const { courseId = '', lessonId = '' } = useParams()
  // Another lesson is another page: nothing of the old one is kept.
  return (
    <Lesson
      key={`${courseId}/${lessonId}`}
      courseId={courseId}
      lessonId={lessonId}
    />
  )
}

type Loaded =
  | { status: 'loading' }
  | {
      status: 'ready'
      lesson: StudentLessonView
      // The stored answers by item id; empty when their read failed, and then the frames are
      // held (`answersFailed`, R4-S14).
      answers: ReadonlyMap<string, StoredAnswer>
      answersFailed: boolean
      // A new read remounts the frames, so the inputs show the stored answers again.
      generation: number
    }
  | { status: 'notFound' }
  | { status: 'failed' }

function isNotFound(failure: unknown) {
  return failure instanceof ApiError && failure.status === 404
}

function Lesson({
  courseId,
  lessonId,
}: {
  courseId: string
  lessonId: string
}) {
  const { t, i18n } = useTranslation()
  const wide = useOutletContext<boolean>()
  const navigate = useNavigate()
  const location = useLocation()
  // Read once: the state of the link names the lesson and the course before anything loads.
  const [fromState] = useState(() => ({
    title: stateText(location.state, 'title'),
    courseTitle: stateText(location.state, 'courseTitle'),
  }))
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [course, setCourse] = useState<StudentCourse>()
  const [retrying, setRetrying] = useState(false)
  // Where focus goes once a retry has settled: the pressed button is gone after a success.
  const [settled, setSettled] = useState<'title' | 'retry'>()
  const title = useRef<HTMLHeadingElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const intro = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  const loadSeq = useRef(0)
  const types = use(ItemTypesContext)

  // The lesson and the answers are read together: nothing shows before both have answered, so
  // no empty input is filled afterwards (R3-S8). A 404 of either is "not available" (R3-S9).
  // A failed answers read with a good lesson still shows the lesson; the frames that hold it
  // belong to the answer frame (tasks 4.1, 4.2).
  const load = useCallback(
    async (isRetry: boolean) => {
      const seq = ++loadSeq.current
      if (isRetry) setRetrying(true)
      const current = () => mounted.current && seq === loadSeq.current
      const [lesson, answers] = await Promise.allSettled([
        getLesson(courseId, lessonId),
        listAnswers(courseId, lessonId),
      ])
      if (!current()) return
      const gone =
        (lesson.status === 'rejected' && isNotFound(lesson.reason)) ||
        (answers.status === 'rejected' && isNotFound(answers.reason))
      if (gone) {
        setLoaded({ status: 'notFound' })
      } else if (lesson.status === 'rejected') {
        setLoaded({ status: 'failed' })
      } else {
        setLoaded((before) => ({
          status: 'ready',
          lesson: lesson.value,
          answersFailed: answers.status === 'rejected',
          generation: before.status === 'ready' ? before.generation + 1 : 0,
          answers: new Map(
            answers.status === 'fulfilled'
              ? answers.value.map((answer) => [answer.itemId, answer])
              : [],
          ),
        }))
      }
      setRetrying(false)
      setSettled(
        isRetry
          ? (lesson.status === 'rejected' || answers.status === 'rejected') &&
            !gone
            ? 'retry'
            : 'title'
          : undefined,
      )
    },
    [courseId, lessonId],
  )

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load(false)
    return () => {
      mounted.current = false
    }
  }, [load])

  // The courses lookup gives the content language and the course title; it never holds the
  // page and its failure shows nothing (R3-S6).
  useEffect(() => {
    const controller = new AbortController()
    listMyCourses(controller.signal)
      .then((courses) => setCourse(courses.find((c) => c.id === courseId)))
      .catch(() => undefined)
    return () => controller.abort()
  }, [courseId])

  useLayoutEffect(() => {
    if (settled === 'title') title.current?.focus()
    if (settled === 'retry') retryButton.current?.focus()
  }, [settled])

  // The not-available state from inside a frame (a 404 of a re-read): focus to the h1.
  const notAvailable = useCallback(() => {
    if (!mounted.current) return
    loadSeq.current += 1
    setLoaded({ status: 'notFound' })
    title.current?.focus()
  }, [])

  // After a 404 on send: the lesson is read again; only a 404 of it is a closed lesson.
  const recheck = useCallback(async () => {
    try {
      await getLesson(courseId, lessonId)
    } catch (failure) {
      if (isNotFound(failure)) {
        notAvailable()
        return 'gone' as const
      }
    }
    return 'there' as const
  }, [courseId, lessonId, notAvailable])

  const reload = useCallback(() => {
    setSettled(undefined)
    return load(true)
  }, [load])

  const uiLanguage = i18n.resolvedLanguage ?? i18n.language
  const lang: Lang =
    course?.targetLanguage ?? course?.instructionLanguage ?? uiLanguage
  const courseTitle =
    fromState.courseTitle ?? course?.title ?? t('lessons.pageTitleFallback')
  const courseLink = `/student/courses/${encodeURIComponent(courseId)}`
  const heading =
    loaded.status === 'notFound'
      ? t('parts.pageTitleFallback')
      : (fromState.title ??
        (loaded.status === 'ready' && loaded.lesson.title !== ''
          ? loaded.lesson.title
          : t('parts.pageTitleFallback')))

  function renderItem(
    item: LessonItemData,
    answers: ReadonlyMap<string, StoredAnswer>,
    held: boolean,
  ) {
    const entry = entryFor(item.type, types)
    const unsupported = <Text>{t('studentLesson.unsupported')}</Text>
    return (
      <LessonItem key={item.id} title={item.title}>
        {entry ? (
          // An entry with an `AnswerResult` is answerable: its form is the answer frame.
          <ItemBoundary
            resetKeys={[item.id, item.content]}
            fallback={unsupported}
          >
            {entry.AnswerResult ? (
              <AnswerFrame
                entry={entry}
                itemId={item.id}
                content={item.content}
                lang={lang}
                stored={answers.get(item.id)}
                send={(itemId, body) =>
                  submitAnswer(courseId, lessonId, itemId, body)
                }
                reread={() => listAnswers(courseId, lessonId)}
                held={held}
                recheck={recheck}
                onNotFound={notAvailable}
                onReload={reload}
              />
            ) : (
              <entry.View content={item.content} lang={lang} />
            )}
          </ItemBoundary>
        ) : (
          unsupported
        )}
      </LessonItem>
    )
  }

  return (
    <Page layout="lesson">
      {wide ? (
        <BackLink to={courseLink}>
          {t('studentLesson.back', { course: courseTitle })}
        </BackLink>
      ) : null}
      <TitleBar
        title={heading}
        reading
        titleRef={title}
        back={
          wide
            ? undefined
            : {
                label: courseTitle,
                onClick: () => void navigate(courseLink),
                avoidBelow: intro,
              }
        }
      />
      <PageIntro ref={intro}>
        <FrameBanner />
        {loaded.status === 'notFound' ? (
          <>
            <StatusMessage tone="danger">
              {t('studentLesson.notFound')}
            </StatusMessage>
            <Text>
              <TextLink to={courseLink}>{t('studentLesson.toCourse')}</TextLink>
            </Text>
          </>
        ) : loaded.status === 'failed' ? (
          <ErrorWithRetry
            message={t('studentLesson.loadFailed')}
            retryVariant="secondary"
            busy={retrying}
            retryRef={retryButton}
            onRetry={() => {
              setSettled(undefined)
              void load(true)
            }}
          />
        ) : loaded.status === 'loading' ? (
          <Text>{t('ui.loading')}</Text>
        ) : loaded.lesson.parts.length === 0 ? (
          <Text>{t('studentLesson.empty')}</Text>
        ) : loaded.answersFailed ? (
          <ErrorWithRetry
            message={t('studentLesson.answersFailed')}
            retryVariant="secondary"
            busy={retrying}
            retryRef={retryButton}
            onRetry={() => {
              setSettled(undefined)
              void load(true)
            }}
          />
        ) : null}
      </PageIntro>
      {loaded.status === 'ready'
        ? loaded.lesson.parts.map((part) => (
            <Section key={`${loaded.generation}/${part.id}`} title={part.title}>
              {part.items.length === 0 ? (
                <Text>{t('studentLesson.partEmpty')}</Text>
              ) : (
                part.items.map((item) =>
                  renderItem(item, loaded.answers, loaded.answersFailed),
                )
              )}
            </Section>
          ))
        : null}
    </Page>
  )
}
