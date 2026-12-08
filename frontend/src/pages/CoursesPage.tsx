import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../api/client'
import { listCourses, type Course } from '../api/courses'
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
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import { CreateCourseDialog, RenameCourseDialog } from './CourseDialogs'

type Status = { kind: 'created' | 'renamed'; title: string }

export function CoursesPage() {
  const { t } = useTranslation()
  const title = t('rail.courses')
  const columns = [
    {
      header: t('courses.columns.title'),
      size: 'primary',
      narrow: 'primary',
    },
    {
      header: t('courses.columns.language'),
      size: 'secondary',
      narrow: 'end-top',
    },
    {
      header: t('courses.columns.actions'),
      size: 'fit',
      narrow: 'full',
      kind: 'actions',
    },
  ] as const satisfies readonly DataTableColumn[]
  const [courses, setCourses] = useState<Course[]>()
  const [loadError, setLoadError] = useState<string>()
  const [status, setStatus] = useState<Status>()
  const [creating, setCreating] = useState<{ opener: HTMLButtonElement }>()
  const [renaming, setRenaming] = useState<{
    course: Course
    opener: HTMLButtonElement
  }>()
  const mounted = useRef(false)
  const loadSeq = useRef(0)

  // Only the newest load may change the state, and none after unmount.
  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    setLoadError(undefined)
    try {
      const list = await listCourses()
      if (mounted.current && seq === loadSeq.current) {
        setCourses(list)
      }
    } catch (failure) {
      if (mounted.current && seq === loadSeq.current) {
        setLoadError(
          failure instanceof ApiError ? failure.message : t('errors.generic'),
        )
      }
    }
  }, [t])

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load()
    return () => {
      mounted.current = false
    }
  }, [load])

  function onCreated(created: Course) {
    if (!mounted.current) {
      return
    }
    if (courses === undefined) {
      // No list yet (still loading, or the load failed): load it again rather than
      // show a list of one.
      void load()
    } else {
      // The new course goes first, as the backend orders it; a load that started
      // earlier must not bring the old list back.
      loadSeq.current++
      setCourses([created, ...courses])
    }
    setStatus({ kind: 'created', title: created.title })
    setCreating(undefined)
  }

  function onRenamed(renamed: Course) {
    if (!mounted.current) {
      return
    }
    loadSeq.current++
    setCourses((current) =>
      current?.map((item) => (item.id === renamed.id ? renamed : item)),
    )
    setStatus({ kind: 'renamed', title: renamed.title })
    setRenaming(undefined)
  }

  return (
    <Page layout="full">
      <PageHeader
        title={title}
        phoneTitleBar
        action={
          <Button
            icon="plus"
            onClick={(event) => {
              setStatus(undefined)
              setCreating({ opener: event.currentTarget })
            }}
          >
            {t('courses.add')}
          </Button>
        }
      />
      <PageContent>
        <FrameBanner />
        {status ? (
          <StatusMessage tone="success">
            {t(
              status.kind === 'created' ? 'courses.created' : 'courses.renamed',
              {
                title: status.title,
              },
            )}
          </StatusMessage>
        ) : null}
        {loadError ? (
          <ErrorWithRetry
            message={t('courses.loadFailed')}
            retryVariant="secondary"
            onRetry={() => void load()}
          />
        ) : null}
        {courses === undefined ? (
          loadError ? null : (
            <Text>{t('ui.loading')}</Text>
          )
        ) : courses.length === 0 ? (
          <Text>{t('courses.empty')}</Text>
        ) : null}
      </PageContent>
      {courses && courses.length > 0 ? (
        <DataTable label={t('courses.tableLabel')} columns={columns}>
          {courses.map((course) => (
            <DataTableRow
              key={course.id}
              name={
                <TextLink
                  to={`/teacher/courses/${encodeURIComponent(course.id)}`}
                  state={{ title: course.title }}
                >
                  {course.title}
                </TextLink>
              }
              cells={[
                <>
                  {t(`languages.${course.instructionLanguage}`, {
                    defaultValue: course.instructionLanguage,
                  })}
                  {course.targetLanguage ? (
                    <CellDetail>
                      {t('courses.targetLine', {
                        language: t(`languages.${course.targetLanguage}`, {
                          defaultValue: course.targetLanguage,
                        }),
                      })}
                    </CellDetail>
                  ) : null}
                </>,
                <ButtonRow key="actions" flush>
                  <Button
                    variant="quiet"
                    icon="pencil"
                    rowAction
                    ariaLabel={t('courses.rename.actionFor', {
                      title: course.title,
                    })}
                    onClick={(event) => {
                      setRenaming({ course, opener: event.currentTarget })
                    }}
                  >
                    {t('courses.rename.action')}
                  </Button>
                </ButtonRow>,
              ]}
            />
          ))}
        </DataTable>
      ) : null}
      {creating ? (
        <CreateCourseDialog
          opener={creating.opener}
          onCancel={() => setCreating(undefined)}
          onCreated={onCreated}
        />
      ) : null}
      {renaming ? (
        <RenameCourseDialog
          course={renaming.course}
          opener={renaming.opener}
          onCancel={() => setRenaming(undefined)}
          onRenamed={onRenamed}
        />
      ) : null}
    </Page>
  )
}
