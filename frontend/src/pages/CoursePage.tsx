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
import { listLessons, moveLesson, type Lesson } from '../api/lessons'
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
import {
  CreateLessonDialog,
  DeleteLessonDialog,
  RenameLessonDialog,
} from './LessonDialogs'

// The title the Courses list passes in the link state, so the h1 exists at navigation time.
function stateTitle(state: unknown): string | undefined {
  const title = (state as { title?: unknown } | null)?.title
  return typeof title === 'string' && title !== '' ? title : undefined
}

type Status =
  | { kind: 'created' | 'renamed' | 'deleted'; title: string }
  | { kind: 'moved'; title: string; position: number; total: number }
  | { kind: 'gone' }
  | { kind: 'error' }

type RowButton = 'rename' | 'up' | 'down' | 'delete'

// The backend numbers positions 1..n without gaps, so a local removal renumbers the rest.
function without(list: Lesson[], goneId: string) {
  return list
    .filter((lesson) => lesson.id !== goneId)
    .map((lesson, index) => ({ ...lesson, position: index + 1 }))
}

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
  const [deleting, setDeleting] = useState<{
    lesson: Lesson
    opener: HTMLButtonElement
  }>()
  // Bumped when a reload has answered, so the pending focus runs after its render.
  const [settled, setSettled] = useState(0)
  // Set from a move press, or a delete answer, until the reload that follows has answered.
  const actionLock = useRef(false)
  const mounted = useRef(false)
  const loadSeq = useRef(0)
  // Set once the person has acted (an action or Retry) and so a not-found that follows
  // is a view change under them; a first load is not.
  const acted = useRef(false)
  const addButton = useRef<HTMLButtonElement>(null)
  // The row buttons by kind and lesson id, to give them focus.
  const [rowButtons] = useState(() => new Map<string, HTMLButtonElement>())
  const content = useRef<HTMLDivElement>(null)
  // Focus to give once the dialog that is closing has put its own focus back.
  const pendingFocus = useRef<() => HTMLElement | null | undefined>(undefined)

  // The course and the lessons load together; a 404 from either one is the not-found
  // state, any other failure of either one is the load error. Only the newest load may
  // change the state, and none after unmount.
  const load = useCallback(
    async (byPerson = true): Promise<boolean> => {
      if (byPerson) {
        acted.current = true
      }
      const seq = ++loadSeq.current
      setLoadError(false)
      const [course, list] = await Promise.allSettled([
        getCourse(courseId),
        listLessons(courseId),
      ])
      if (!mounted.current || seq !== loadSeq.current) {
        return true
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
      return course.status === 'fulfilled' && list.status === 'fulfilled'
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

  // Runs after the dialog that closed in the same render has returned its focus.
  useEffect(() => {
    if (!creating && !renaming && !deleting && pendingFocus.current) {
      pendingFocus.current()?.focus()
      pendingFocus.current = undefined
    }
    // A reload that finds the course gone removes the focused button: the h1 takes focus.
    // Not on a first load: that is not a view change the person made.
    if (notFound && acted.current && document.activeElement === document.body) {
      ;(document.querySelector('main h1') as HTMLElement | null)?.focus()
    }
  }, [creating, renaming, deleting, settled, notFound])

  function rowButton(kind: RowButton, id: string) {
    return rowButtons.get(`${kind}:${id}`)
  }

  function focusAfterGone(list: Lesson[], goneId: string) {
    const index = list.findIndex((lesson) => lesson.id === goneId)
    const neighbour = list[index + 1] ?? list[index - 1]
    pendingFocus.current = () =>
      (neighbour && rowButton('rename', neighbour.id)) || addButton.current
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
    dropGone(goneId)
    setRenaming(undefined)
    void load()
  }

  function blocked() {
    return actionLock.current
  }

  // Removes a lesson that the backend no longer has and reloads the list under the message.
  function dropGone(goneId: string) {
    if (lessons === undefined) {
      return
    }
    focusAfterGone(lessons, goneId)
    setLessons(without(lessons, goneId))
    setStatus({ kind: 'gone' })
  }

  async function onMove(lesson: Lesson, direction: 'up' | 'down') {
    if (blocked() || lessons === undefined) {
      return
    }
    actionLock.current = true
    setStatus(undefined)
    const total = lessons.length
    let moved: Lesson | undefined
    let failure: unknown
    try {
      moved = await moveLesson(
        courseId,
        lesson.id,
        lesson.position + (direction === 'up' ? -1 : 1),
      )
    } catch (caught) {
      failure = caught
    }
    if (!mounted.current) {
      return
    }
    const gone = failure !== undefined && isNotFound(failure)
    if (gone) {
      dropGone(lesson.id)
      // The pressed row is gone: focus moves to its neighbour now, not after the reload.
      setSettled((count) => count + 1)
    } else if (failure !== undefined) {
      setStatus({ kind: 'error' })
    }
    const loaded = await load()
    if (!mounted.current) {
      return
    }
    if (moved && loaded) {
      setStatus({
        kind: 'moved',
        title: moved.title,
        position: moved.position,
        total,
      })
    }
    if (!gone) {
      // The pressed button, else the other one when the move disabled it.
      const other = direction === 'up' ? 'down' : 'up'
      pendingFocus.current = () => {
        const pressed = rowButton(direction, lesson.id)
        return pressed && !pressed.disabled
          ? pressed
          : rowButton(other, lesson.id)
      }
    }
    actionLock.current = false
    setSettled((count) => count + 1)
  }

  function onDeleted(deleted: Lesson) {
    if (!mounted.current || lessons === undefined) {
      return
    }
    actionLock.current = true
    focusAfterGone(lessons, deleted.id)
    setLessons(without(lessons, deleted.id))
    setStatus({ kind: 'deleted', title: deleted.title })
    setDeleting(undefined)
    void load().then((loaded) => {
      if (!mounted.current) {
        return
      }
      if (!loaded) {
        setStatus(undefined)
      }
      actionLock.current = false
    })
  }

  function onDeleteGone(goneId: string) {
    if (!mounted.current) {
      return
    }
    actionLock.current = true
    dropGone(goneId)
    setDeleting(undefined)
    void load().then(() => {
      actionLock.current = false
    })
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
        reserveAction={!loaded && !notFound}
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
                if (blocked()) {
                  return
                }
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
          status.kind === 'gone' || status.kind === 'error' ? (
            <StatusMessage tone="danger">
              {status.kind === 'gone'
                ? t('lessons.errors.gone')
                : t('errors.generic')}
            </StatusMessage>
          ) : (
            <StatusMessage tone="success">
              {status.kind === 'moved'
                ? t('lessons.moved', status)
                : t(`lessons.${status.kind}`, { title: status.title })}
            </StatusMessage>
          )
        ) : null}
        {notFound ? (
          <>
            <StatusMessage tone="danger">
              {t('lessons.courseNotFound')}
            </StatusMessage>
            <Text>
              <TextLink to="/teacher">{t('lessons.toCourses')}</TextLink>
            </Text>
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
          {lessons.map((lesson, index) => {
            const button =
              (kind: RowButton) => (element: HTMLButtonElement | null) => {
                if (element) {
                  rowButtons.set(`${kind}:${lesson.id}`, element)
                } else {
                  rowButtons.delete(`${kind}:${lesson.id}`)
                }
              }
            return (
              <DataTableRow
                key={lesson.id}
                position={lesson.position}
                name={lesson.title}
                cells={[
                  <ButtonRow key="actions" flush>
                    <Button
                      ref={button('rename')}
                      variant="muted"
                      ariaLabel={t('lessons.rename.actionFor', {
                        title: lesson.title,
                      })}
                      onClick={(event) => {
                        if (blocked()) {
                          return
                        }
                        setStatus(undefined)
                        setRenaming({ lesson, opener: event.currentTarget })
                      }}
                    >
                      {t('lessons.rename.action')}
                    </Button>
                    <Button
                      ref={button('up')}
                      variant="muted"
                      disabled={index === 0}
                      ariaLabel={t('lessons.move.upFor', {
                        title: lesson.title,
                      })}
                      onClick={() => void onMove(lesson, 'up')}
                    >
                      {t('lessons.move.up')}
                    </Button>
                    <Button
                      ref={button('down')}
                      variant="muted"
                      disabled={index === lessons.length - 1}
                      ariaLabel={t('lessons.move.downFor', {
                        title: lesson.title,
                      })}
                      onClick={() => void onMove(lesson, 'down')}
                    >
                      {t('lessons.move.down')}
                    </Button>
                    <Button
                      ref={button('delete')}
                      variant="muted"
                      ariaLabel={t('lessons.delete.actionFor', {
                        title: lesson.title,
                      })}
                      onClick={(event) => {
                        if (blocked()) {
                          return
                        }
                        setStatus(undefined)
                        setDeleting({ lesson, opener: event.currentTarget })
                      }}
                    >
                      {t('lessons.delete.action')}
                    </Button>
                  </ButtonRow>,
                ]}
              />
            )
          })}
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
      {deleting ? (
        <DeleteLessonDialog
          courseId={courseId}
          lesson={deleting.lesson}
          opener={deleting.opener}
          onCancel={() => setDeleting(undefined)}
          onDeleted={() => onDeleted(deleting.lesson)}
          onGone={() => onDeleteGone(deleting.lesson.id)}
        />
      ) : null}
    </Page>
  )
}
