import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router'
import { ApiError } from '../api/client'
import { getCourse } from '../api/courses'
import { listLessons, type Lesson } from '../api/lessons'
import { FrameBanner } from '../ui/AppFrame'
import { Button } from '../ui/Button'
import { ButtonRow } from '../ui/ButtonRow'
import { DataTable, DataTableRow, type DataTableColumn } from '../ui/DataTable'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { Page, PageContent } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import { CreateLessonDialog, RenameLessonDialog } from './LessonDialogs'

// The title the Courses list passes in the link state, so the h1 exists at navigation time.
function stateTitle(state: unknown): string | undefined {
  const title = (state as { title?: unknown } | null)?.title
  return typeof title === 'string' && title !== '' ? title : undefined
}

type Status = { kind: 'created' | 'renamed'; title: string } | { kind: 'gone' }

function isNotFound(failure: unknown) {
  return failure instanceof ApiError && failure.status === 404
}

export function CoursePage() {
  const { courseId = '' } = useParams()
  // A new course id starts a fresh page state.
  return <CourseView key={courseId} courseId={courseId} />
}

function CourseView({ courseId }: { courseId: string }) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const wide = useOutletContext<boolean>()
  const columns = [
    { header: t('lessons.columns.title'), size: 'primary', narrow: 'primary' },
    {
      header: t('lessons.columns.actions'),
      size: 'fit',
      narrow: 'full',
      kind: 'actions',
    },
  ] as const satisfies readonly DataTableColumn[]
  const [courseTitle, setCourseTitle] = useState<string>()
  const [lessons, setLessons] = useState<Lesson[]>()
  const [loadError, setLoadError] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [status, setStatus] = useState<Status>()
  const [creating, setCreating] = useState<{ opener: HTMLButtonElement }>()
  const [renaming, setRenaming] = useState<{
    lesson: Lesson
    opener: HTMLButtonElement
  }>()
  const mounted = useRef(false)
  const loadSeq = useRef(0)
  const addButton = useRef<HTMLButtonElement>(null)
  const renameButtons = useRef(new Map<string, HTMLButtonElement>())
  const content = useRef<HTMLDivElement>(null)
  // Focus to give once the dialog that is closing has put its own focus back.
  const pendingFocus = useRef<() => HTMLElement | null | undefined>(undefined)

  // The course and the lessons load together; a 404 from either one is the not-found
  // state, any other failure of either one is the load error. Only the newest load may
  // change the state, and none after unmount.
  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    setLoadError(false)
    const [course, list] = await Promise.allSettled([
      getCourse(courseId),
      listLessons(courseId),
    ])
    if (!mounted.current || seq !== loadSeq.current) {
      return
    }
    if (course.status === 'fulfilled') {
      setCourseTitle(course.value.title)
    }
    if (
      (course.status === 'rejected' && isNotFound(course.reason)) ||
      (list.status === 'rejected' && isNotFound(list.reason))
    ) {
      setNotFound(true)
    } else if (course.status === 'rejected' || list.status === 'rejected') {
      setLoadError(true)
    } else {
      setLessons(list.value)
    }
  }, [courseId])

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load()
    return () => {
      mounted.current = false
    }
  }, [load])

  // Runs after the dialog that closed in the same render has returned its focus.
  useEffect(() => {
    if (!creating && !renaming && pendingFocus.current) {
      pendingFocus.current()?.focus()
      pendingFocus.current = undefined
    }
  }, [creating, renaming])

  function focusAfterGone(list: Lesson[], goneId: string) {
    const index = list.findIndex((lesson) => lesson.id === goneId)
    const neighbour = list[index + 1] ?? list[index - 1]
    pendingFocus.current = () =>
      (neighbour && renameButtons.current.get(neighbour.id)) ||
      addButton.current
  }

  function onCreated(created: Lesson) {
    if (!mounted.current || lessons === undefined) {
      return
    }
    // A load that started earlier must not bring the old list back.
    loadSeq.current++
    const next = [...lessons]
    next.splice(
      Math.max(0, Math.min(created.position - 1, next.length)),
      0,
      created,
    )
    setLessons(next)
    setStatus({ kind: 'created', title: created.title })
    setCreating(undefined)
  }

  function onCreateNotFound() {
    if (!mounted.current) {
      return
    }
    // The course is gone: the not-found state, and its h1 takes the focus the
    // "Add lesson" button leaves.
    loadSeq.current++
    pendingFocus.current = () =>
      document.querySelector('main h1') as HTMLElement
    setNotFound(true)
    setCreating(undefined)
  }

  function onRenamed(renamed: Lesson) {
    if (!mounted.current) {
      return
    }
    loadSeq.current++
    setLessons((current) =>
      current?.map((item) => (item.id === renamed.id ? renamed : item)),
    )
    setStatus({ kind: 'renamed', title: renamed.title })
    setRenaming(undefined)
  }

  function onRenameGone(goneId: string) {
    if (!mounted.current || lessons === undefined) {
      return
    }
    focusAfterGone(lessons, goneId)
    setLessons(lessons.filter((lesson) => lesson.id !== goneId))
    setStatus({ kind: 'gone' })
    setRenaming(undefined)
    void load()
  }

  const title = notFound
    ? t('lessons.pageTitleFallback')
    : (courseTitle ??
      stateTitle(location.state) ??
      t('lessons.pageTitleFallback'))
  const loaded = lessons !== undefined && !notFound

  return (
    <Page layout="full">
      <PageHeader
        title={title}
        phoneTitleBar
        back={
          wide
            ? undefined
            : {
                label: t('rail.courses'),
                onClick: () => void navigate('/teacher'),
                avoidBelow: content,
              }
        }
        action={
          loaded ? (
            <Button
              ref={addButton}
              icon="plus"
              onClick={(event) => {
                setStatus(undefined)
                setCreating({ opener: event.currentTarget })
              }}
            >
              {t('lessons.add')}
            </Button>
          ) : undefined
        }
      />
      <PageContent ref={content}>
        <FrameBanner />
        {status && !notFound ? (
          status.kind === 'gone' ? (
            <StatusMessage tone="danger">
              {t('lessons.errors.gone')}
            </StatusMessage>
          ) : (
            <StatusMessage tone="success">
              {t(
                status.kind === 'created'
                  ? 'lessons.created'
                  : 'lessons.renamed',
                { title: status.title },
              )}
            </StatusMessage>
          )
        ) : null}
        {notFound ? (
          <>
            <StatusMessage tone="danger">
              {t('lessons.courseNotFound')}
            </StatusMessage>
            <p>
              <TextLink to="/teacher">{t('lessons.toCourses')}</TextLink>
            </p>
          </>
        ) : loadError ? (
          <ErrorWithRetry
            message={t('lessons.loadFailed')}
            retryVariant="secondary"
            onRetry={() => void load()}
          />
        ) : lessons === undefined ? (
          <Text>{t('ui.loading')}</Text>
        ) : lessons.length === 0 ? (
          <Text>{t('lessons.empty')}</Text>
        ) : null}
      </PageContent>
      {loaded && lessons.length > 0 ? (
        <DataTable label={t('lessons.tableLabel')} columns={columns}>
          {lessons.map((lesson) => (
            <DataTableRow
              key={lesson.id}
              position={lesson.position}
              name={lesson.title}
              cells={[
                <ButtonRow key="actions" flush>
                  <Button
                    ref={(element) => {
                      if (element) {
                        renameButtons.current.set(lesson.id, element)
                      } else {
                        renameButtons.current.delete(lesson.id)
                      }
                    }}
                    variant="muted"
                    rowAction
                    ariaLabel={t('lessons.rename.actionFor', {
                      title: lesson.title,
                    })}
                    onClick={(event) => {
                      setStatus(undefined)
                      setRenaming({ lesson, opener: event.currentTarget })
                    }}
                  >
                    {t('lessons.rename.action')}
                  </Button>
                  <Button
                    variant="muted"
                    rowAction
                    ariaLabel={t('lessons.move.upFor', { title: lesson.title })}
                  >
                    {t('lessons.move.up')}
                  </Button>
                  <Button
                    variant="muted"
                    rowAction
                    ariaLabel={t('lessons.move.downFor', {
                      title: lesson.title,
                    })}
                  >
                    {t('lessons.move.down')}
                  </Button>
                  <Button
                    variant="muted"
                    rowAction
                    ariaLabel={t('lessons.delete.actionFor', {
                      title: lesson.title,
                    })}
                  >
                    {t('lessons.delete.action')}
                  </Button>
                </ButtonRow>,
              ]}
            />
          ))}
        </DataTable>
      ) : null}
      {creating ? (
        <CreateLessonDialog
          courseId={courseId}
          opener={creating.opener}
          onCancel={() => setCreating(undefined)}
          onCreated={onCreated}
          onNotFound={onCreateNotFound}
        />
      ) : null}
      {renaming ? (
        <RenameLessonDialog
          courseId={courseId}
          lesson={renaming.lesson}
          opener={renaming.opener}
          onCancel={() => setRenaming(undefined)}
          onRenamed={onRenamed}
          onGone={() => onRenameGone(renaming.lesson.id)}
        />
      ) : null}
    </Page>
  )
}
