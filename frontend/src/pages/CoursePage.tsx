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
import { listCourseStudents, type CourseStudent } from '../api/courseStudents'
import { listLessons, moveLesson, type Lesson } from '../api/lessons'
import type { Student } from '../api/teacherStudents'
import { FrameBanner } from '../ui/AppFrame'
import { Button } from '../ui/Button'
import { ButtonRow } from '../ui/ButtonRow'
import {
  CellDetail,
  DataTable,
  DataTableRow,
  type DataTableColumn,
} from '../ui/DataTable'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { Page, PageContent } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'
import { Section } from '../ui/Section'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import {
  CreateLessonDialog,
  DeleteLessonDialog,
  RenameLessonDialog,
} from './LessonDialogs'
import { AssignStudentDialog } from './AssignStudentDialog'
import { UnassignStudentDialog } from './UnassignStudentDialog'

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

type StudentStatus =
  { kind: 'assigned' | 'unassigned'; name: string } | { kind: 'notAssigned' }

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
  const { t, i18n } = useTranslation()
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
  const studentColumns = [
    {
      header: t('courseStudents.columns.name'),
      size: 'primary',
      narrow: 'primary',
    },
    {
      header: t('courseStudents.columns.actions'),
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
  // The assigned students are a request of their own: the lessons show while it is pending.
  const [students, setStudents] = useState<CourseStudent[]>()
  const [studentsError, setStudentsError] = useState(false)
  const [studentsRetrying, setStudentsRetrying] = useState(false)
  const [studentStatus, setStudentStatus] = useState<StudentStatus>()
  const [unassigning, setUnassigning] = useState<{
    student: CourseStudent
    opener: HTMLButtonElement
  }>()
  // The ids assigned when the dialog opened: the picker lists the teacher's other students.
  const [assigning, setAssigning] = useState<{
    opener: HTMLButtonElement
    assignedIds: string[]
  }>()
  // Bumped when a reload has answered, so the pending focus runs after its render.
  const [settled, setSettled] = useState(0)
  // Set from a move press, or a delete answer, until the reload that follows has answered.
  const actionLock = useRef(false)
  const mounted = useRef(false)
  const loadSeq = useRef(0)
  const studentsSeq = useRef(0)
  // The students load once, after the course and the lessons have answered, and on their Retry.
  const studentsStarted = useRef(false)
  // Set when the students answer 404: the page is replaced and late answers change nothing.
  const pageGone = useRef(false)
  // Set once the person has acted (an action or Retry) and so a not-found that follows
  // is a view change under them; a first load is not.
  const acted = useRef(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const assignButton = useRef<HTMLButtonElement>(null)
  const studentsRetry = useRef<HTMLButtonElement>(null)
  // The row buttons by kind and lesson id, to give them focus.
  const [rowButtons] = useState(() => new Map<string, HTMLButtonElement>())
  const content = useRef<HTMLDivElement>(null)
  // Focus to give once the dialog that is closing has put its own focus back.
  const pendingFocus = useRef<() => HTMLElement | null | undefined>(undefined)

  // A 404 here replaces the page at once, over an open lesson dialog or a running move too.
  const loadStudents = useCallback(
    async (mode: 'first' | 'retry' | 'assigned', assignedName = '') => {
      studentsStarted.current = true
      const seq = ++studentsSeq.current
      if (mode === 'retry') {
        setStudentsRetrying(true)
      }
      let list: CourseStudent[] | undefined
      let failure: unknown
      try {
        list = await listCourseStudents(courseId)
      } catch (caught) {
        failure = caught
      }
      if (!mounted.current || seq !== studentsSeq.current) {
        return
      }
      setStudentsRetrying(false)
      if (list) {
        setStudents(list)
        setStudentsError(false)
        if (mode === 'assigned') {
          // The assign dialog stays open until here; its close puts focus on the opener.
          setStudentStatus({ kind: 'assigned', name: assignedName })
          setAssigning(undefined)
        }
        // A retry answering under an open lesson dialog must not take focus from that
        // dialog's opener: only focus on the retry button, the body or nothing moves.
        const active = document.activeElement
        const unmoved =
          !active ||
          active === document.body ||
          active === studentsRetry.current
        if (mode === 'assigned' || (mode === 'retry' && unmoved)) {
          pendingFocus.current = () => assignButton.current
          setSettled((count) => count + 1)
        }
      } else if (isNotFound(failure)) {
        // A late answer of a lesson request must not bring the page back.
        pageGone.current = true
        loadSeq.current++
        acted.current = true
        pendingFocus.current = () =>
          document.querySelector('main h1') as HTMLElement
        setCreating(undefined)
        setRenaming(undefined)
        setDeleting(undefined)
        setUnassigning(undefined)
        setAssigning(undefined)
        setNotFound(true)
      } else {
        setStudentsError(true)
        if (mode === 'assigned') {
          // The assignment is kept: the section's retry shows it.
          setAssigning(undefined)
          pendingFocus.current = () => studentsRetry.current
          setSettled((count) => count + 1)
        }
      }
    },
    [courseId],
  )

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
        if (!studentsStarted.current) {
          void loadStudents('first')
        }
      }
      return course.status === 'fulfilled' && list.status === 'fulfilled'
    },
    [courseId, loadStudents],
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
    if (
      !creating &&
      !renaming &&
      !deleting &&
      !unassigning &&
      !assigning &&
      pendingFocus.current
    ) {
      pendingFocus.current()?.focus()
      pendingFocus.current = undefined
    }
    // A reload that finds the course gone removes the focused button: the h1 takes focus.
    // Not on a first load: that is not a view change the person made.
    if (notFound && acted.current && document.activeElement === document.body) {
      ;(document.querySelector('main h1') as HTMLElement | null)?.focus()
    }
  }, [creating, renaming, deleting, unassigning, assigning, settled, notFound])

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
    if (stale() || lessons === undefined) {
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
    if (stale()) {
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
    if (stale() || lessons === undefined) {
      return
    }
    dropGone(goneId)
    setRenaming(undefined)
    void load()
  }

  function blocked() {
    return actionLock.current
  }

  // The page is gone (unmounted, or replaced by the students' 404): a late answer does nothing.
  function stale() {
    return !mounted.current || pageGone.current
  }

  // The lessons' and the students' status never show together: any press that starts an
  // action clears both.
  function clearStatuses() {
    setStatus(undefined)
    setStudentStatus(undefined)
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
    clearStatuses()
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
    if (stale()) {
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
    if (stale()) {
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
    if (stale() || lessons === undefined) {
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
    if (stale()) {
      return
    }
    actionLock.current = true
    dropGone(goneId)
    setDeleting(undefined)
    void load().then(() => {
      actionLock.current = false
    })
  }

  // The "Assign student" press never starts while any lessons or students request runs.
  function onAssign(opener: HTMLButtonElement) {
    if (blocked() || students === undefined) {
      return
    }
    clearStatuses()
    setAssigning({ opener, assignedIds: students.map((item) => item.id) })
  }

  // The PUT answered 204: the dialog stays open and the lock stays held until the re-read of
  // the assigned list settles (success, load error or not-found).
  async function onAssigned(student: Student) {
    actionLock.current = true
    try {
      await loadStudents('assigned', student.name)
    } finally {
      actionLock.current = false
    }
  }

  // The PUT answered 404 and the course check too: the page is the not-found state.
  function onAssignCourseGone() {
    if (!mounted.current) {
      return
    }
    loadSeq.current++
    pendingFocus.current = () =>
      document.querySelector('main h1') as HTMLElement
    setNotFound(true)
    setAssigning(undefined)
  }

  // The unassigned row goes at once, with no reload; a 404 means it was already gone.
  function onUnassigned(student: CourseStudent, alreadyGone: boolean) {
    if (stale() || students === undefined) {
      return
    }
    const index = students.findIndex((item) => item.id === student.id)
    const neighbour = students[index + 1] ?? students[index - 1]
    pendingFocus.current = () =>
      (neighbour && rowButtons.get(`unassign:${neighbour.id}`)) ||
      assignButton.current
    setStudents(students.filter((item) => item.id !== student.id))
    setStudentStatus(
      alreadyGone
        ? { kind: 'notAssigned' }
        : { kind: 'unassigned', name: student.name },
    )
    setUnassigning(undefined)
  }

  const assignedDate = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'long',
  })

  function assignedLine(student: CourseStudent) {
    const date = new Date(student.assignedAt)
    return Number.isNaN(date.getTime())
      ? undefined
      : t('courseStudents.assignedOn', { date: assignedDate.format(date) })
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
                clearStatuses()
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
                name={
                  <TextLink
                    to={`/teacher/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lesson.id)}`}
                    state={{
                      title: lesson.title,
                      courseTitle: courseTitle ?? stateTitle(location.state),
                    }}
                  >
                    {lesson.title}
                  </TextLink>
                }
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
                        clearStatuses()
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
                        clearStatuses()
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
      {loaded ? (
        <PageContent>
          <Section title={t('courseStudents.title')}>
            {studentsError ? (
              <ErrorWithRetry
                message={t('courseStudents.loadFailed')}
                retryVariant="secondary"
                busy={studentsRetrying}
                retryRef={studentsRetry}
                onRetry={() => void loadStudents('retry')}
              />
            ) : students === undefined ? (
              <Text reserveControl>{t('ui.loading')}</Text>
            ) : (
              <Button
                ref={assignButton}
                variant="quiet"
                icon="plus"
                onClick={(event) => onAssign(event.currentTarget)}
              >
                {t('courseStudents.assign')}
              </Button>
            )}
          </Section>
          {students !== undefined && !studentsError && studentStatus ? (
            studentStatus.kind === 'notAssigned' ? (
              <StatusMessage tone="danger">
                {t('courseStudents.errors.notAssigned')}
              </StatusMessage>
            ) : (
              <StatusMessage tone="success">
                {t(`courseStudents.${studentStatus.kind}`, {
                  name: studentStatus.name,
                })}
              </StatusMessage>
            )
          ) : null}
          {students?.length === 0 && !studentsError ? (
            <Text>{t('courseStudents.empty')}</Text>
          ) : null}
        </PageContent>
      ) : null}
      {loaded && students && students.length > 0 && !studentsError ? (
        <DataTable
          label={t('courseStudents.tableLabel')}
          columns={studentColumns}
        >
          {students.map((student) => {
            const line = assignedLine(student)
            return (
              <DataTableRow
                key={student.id}
                name={
                  <TextLink
                    to={`/teacher/courses/${encodeURIComponent(courseId)}/students/${encodeURIComponent(student.id)}`}
                    state={{ title: student.name, courseTitle }}
                  >
                    {student.name}
                  </TextLink>
                }
                detail={line ? <CellDetail>{line}</CellDetail> : undefined}
                cells={[
                  <ButtonRow key="actions" flush>
                    <Button
                      ref={(element: HTMLButtonElement | null) => {
                        if (element) {
                          rowButtons.set(`unassign:${student.id}`, element)
                        } else {
                          rowButtons.delete(`unassign:${student.id}`)
                        }
                      }}
                      variant="muted"
                      ariaLabel={t('courseStudents.unassign.actionFor', {
                        name: student.name,
                      })}
                      onClick={(event) => {
                        if (blocked()) {
                          return
                        }
                        clearStatuses()
                        setUnassigning({
                          student,
                          opener: event.currentTarget,
                        })
                      }}
                    >
                      {t('courseStudents.unassign.action')}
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
      {assigning ? (
        <AssignStudentDialog
          courseId={courseId}
          assignedIds={assigning.assignedIds}
          opener={assigning.opener}
          onCancel={() => setAssigning(undefined)}
          onAssigned={onAssigned}
          onCourseGone={onAssignCourseGone}
        />
      ) : null}
      {unassigning ? (
        <UnassignStudentDialog
          courseId={courseId}
          student={unassigning.student}
          opener={unassigning.opener}
          onCancel={() => setUnassigning(undefined)}
          onUnassigned={() => onUnassigned(unassigning.student, false)}
          onGone={() => onUnassigned(unassigning.student, true)}
        />
      ) : null}
    </Page>
  )
}
