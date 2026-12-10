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
import {
  listTeachers,
  listTeacherStudents,
  type TeacherStudent,
} from '../api/adminTeachers'
import { ApiError } from '../api/client'
import { FrameBanner } from '../ui/AppFrame'
import { DataTable, DataTableRow, type DataTableColumn } from '../ui/DataTable'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { LiveStatus } from '../ui/LiveStatus'
import { Page, PageContent } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'

// What the teachers list says about this teacher: the title and, for an empty list, the flag.
type Found = { name: string; active: boolean }

// The row link's state: the title, and the Teachers page's query string for the back button.
// Never the active flag (the restored state of a history entry may be stale).
function stateTitle(state: unknown): string | undefined {
  const title = (state as { title?: unknown } | null)?.title
  return typeof title === 'string' && title !== '' ? title : undefined
}

function stateFrom(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from
  return typeof from === 'string' && from.startsWith('?') ? from : ''
}

// There is no endpoint for one teacher: find them in the whole list. A miss and a failure
// both leave the title and the flag unknown, and show no error.
async function lookUp(id: string): Promise<Found | undefined> {
  try {
    const teacher = (await listTeachers()).find((item) => item.id === id)
    return teacher && { name: teacher.name, active: teacher.active }
  } catch {
    return undefined
  }
}

export function AdminTeacherPage() {
  const { teacherId = '' } = useParams()
  // A new teacher id starts a fresh page state.
  return <TeacherView key={teacherId} teacherId={teacherId} />
}

function TeacherView({ teacherId }: { teacherId: string }) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const wide = useOutletContext<boolean>()
  const columns = [
    {
      header: t('students.columns.name'),
      size: 'primary',
      narrow: 'primary',
    },
    {
      header: t('students.columns.nativeLanguage'),
      size: 'secondary',
      narrow: 'end-top',
    },
    {
      header: t('students.columns.timeZone'),
      size: 'secondary',
      narrow: 'end-bottom',
    },
  ] as const satisfies readonly DataTableColumn[]
  const [students, setStudents] = useState<TeacherStudent[]>()
  const [loadError, setLoadError] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [found, setFound] = useState<Found>()
  // A lookup is running: an empty list shows the loading text until it has settled.
  const [lookupPending, setLookupPending] = useState(false)
  const [retrying, setRetrying] = useState(false)
  // Where focus goes once a retry has settled: the pressed button is gone after a success.
  const [settled, setSettled] = useState<'title' | 'retry'>()
  const retryButton = useRef<HTMLButtonElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  const loadSeq = useRef(0)
  const foundRef = useRef<Found>(undefined)
  const fromState = stateTitle(location.state)
  const titleKnown = useRef(fromState !== undefined)

  // The students and, when the title is unknown, the lookup start together. A non-empty list
  // is shown without waiting for the lookup; an empty one needs the active flag, so it waits
  // (and starts the lookup if it has not started). A 404 of the students is the only
  // not-found signal. Only the newest load may change the state, and none after unmount.
  const load = useCallback(
    async (isRetry: boolean) => {
      const seq = ++loadSeq.current
      const current = () => mounted.current && seq === loadSeq.current
      if (isRetry) {
        setRetrying(true)
      }
      let started = false
      const start = () => {
        started = true
        setLookupPending(true)
        void lookUp(teacherId).then((result) => {
          if (current()) {
            foundRef.current = result
            titleKnown.current = titleKnown.current || result !== undefined
            setFound(result)
            setLookupPending(false)
          }
        })
      }
      if (!titleKnown.current && !foundRef.current) {
        start()
      }
      try {
        const list = await listTeacherStudents(teacherId)
        if (!current()) {
          return
        }
        if (list.length === 0 && !started && !foundRef.current) {
          start()
        }
        setStudents(list)
        setNotFound(false)
        setLoadError(false)
        setRetrying(false)
        setSettled(isRetry ? 'title' : undefined)
      } catch (failure) {
        if (!current()) {
          return
        }
        const gone = failure instanceof ApiError && failure.status === 404
        setNotFound(gone)
        setLoadError(!gone)
        setLookupPending(false)
        setRetrying(false)
        setSettled(isRetry ? (gone ? 'title' : 'retry') : undefined)
      }
    },
    [teacherId],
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

  const title = notFound
    ? t('adminTeacher.titleFallback')
    : (fromState ?? found?.name ?? t('adminTeacher.titleFallback'))
  const from = stateFrom(location.state)
  const waiting = students?.length === 0 && lookupPending
  const shown = students !== undefined && !notFound && !loadError && !waiting
  const count =
    shown && students
      ? t('adminTeacher.count', { count: students.length })
      : undefined
  const emptyText =
    found?.active === false
      ? t('adminTeacher.emptyDeactivated')
      : t('adminTeacher.empty')
  const announce =
    !shown || !students ? '' : students.length === 0 ? emptyText : (count ?? '')

  return (
    <Page layout="full">
      <PageHeader
        title={title}
        phoneTitleBar
        count={count}
        back={
          wide
            ? undefined
            : {
                label: t('rail.teachers'),
                onClick: () => void navigate(`/admin${from}`),
                avoidBelow: content,
              }
        }
      />
      <PageContent ref={content}>
        <FrameBanner />
        <LiveStatus message={announce} />
        {notFound ? (
          <>
            <StatusMessage tone="danger">
              {t('adminTeacher.notFound')}
            </StatusMessage>
            <Text>
              <TextLink to="/admin">{t('adminTeacher.toTeachers')}</TextLink>
            </Text>
          </>
        ) : loadError ? (
          <ErrorWithRetry
            message={t('students.loadFailed')}
            retryVariant="secondary"
            busy={retrying}
            retryRef={retryButton}
            onRetry={() => {
              setSettled(undefined)
              void load(true)
            }}
          />
        ) : students === undefined || waiting ? (
          <Text>{t('ui.loading')}</Text>
        ) : students.length === 0 ? (
          <Text>{emptyText}</Text>
        ) : null}
      </PageContent>
      {shown && students && students.length > 0 ? (
        <DataTable label={t('students.table')} columns={columns}>
          {students.map((student) => (
            <DataTableRow
              key={student.id}
              name={student.name}
              detail={student.email}
              cells={[
                student.nativeLanguage
                  ? t(`languages.${student.nativeLanguage}`, {
                      defaultValue: student.nativeLanguage,
                    })
                  : '',
                student.timeZone,
              ]}
            />
          ))}
        </DataTable>
      ) : null}
    </Page>
  )
}
