import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../api/client'
import {
  issueResetLink,
  listStudents,
  type Student,
} from '../api/teacherStudents'
import { FrameBanner } from '../ui/AppFrame'
import { Button } from '../ui/Button'
import { ButtonRow } from '../ui/ButtonRow'
import { DataTable, DataTableRow, type DataTableColumn } from '../ui/DataTable'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import {
  IssuedLink,
  type CopyStatus,
  type IssuedLinkFocus,
} from '../ui/IssuedLink'
import { Page, PageContent } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'
import { StatusBadge } from '../ui/StatusBadge'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { AddStudentDialog, type AddedStudent } from './AddStudentDialog'
import { JoinLinkPanel } from './JoinLinkPanel'

type ShownLink = {
  id: string
  name: string
  link: string
  // The row action that issued it; a link from adding a student has none.
  issuer?: HTMLButtonElement
}

const CONTROL =
  'a[href], button, input, select, textarea, summary, [contenteditable], [role="button"]'

function StudentRow({
  student,
  justAdded,
  busy,
  pressed,
  refocus,
  linkBox,
  onRefocused,
  onLink,
}: {
  student: Student
  justAdded: boolean
  // Any row's request is running: every row action is disabled.
  busy: boolean
  // This row's request is the one running: only its button shows the busy label.
  pressed: boolean
  // Put focus back on this row's action once it is enabled again.
  refocus: boolean
  linkBox?: ReactNode
  onRefocused: () => void
  onLink: (issuer: HTMLButtonElement) => void
}) {
  const { t } = useTranslation()
  const action = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (refocus && !busy) {
      // Only when disabling the button took focus away (to the body, or in WebKit to the
      // container the click landed in), not when the teacher moved on to another control.
      const active = document.activeElement
      if (action.current && !(active?.matches(CONTROL) ?? false)) {
        action.current.focus()
      }
      onRefocused()
    }
  }, [refocus, busy, onRefocused])

  return (
    <DataTableRow
      name={student.name}
      badge={
        justAdded ? (
          <StatusBadge tone="neutral" icon="check" wrapLabelOnNarrow>
            {t('students.justAdded')}
          </StatusBadge>
        ) : undefined
      }
      detail={student.email}
      cells={[
        student.nativeLanguage
          ? t(`languages.${student.nativeLanguage}`, {
              defaultValue: student.nativeLanguage,
            })
          : '',
        student.timeZone,
        <Button
          key="link"
          ref={action}
          variant="quiet"
          icon="link"
          rowAction
          disabled={busy}
          busy={pressed}
          busyLabel={t('students.resetLink.busy')}
          ariaLabel={t('students.resetLink.aria', { name: student.name })}
          onClick={(event) => onLink(event.currentTarget)}
        >
          {t('students.resetLink.label')}
        </Button>,
      ]}
      follow={linkBox}
    />
  )
}

export function StudentsPage() {
  const { t, i18n } = useTranslation()
  const title = t('rail.students')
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
    {
      header: t('students.columns.actions'),
      size: 'fit',
      narrow: 'full',
      kind: 'actions',
    },
  ] as const satisfies readonly DataTableColumn[]
  const [students, setStudents] = useState<Student[]>()
  const [loadError, setLoadError] = useState(false)
  const [shownLink, setShownLink] = useState<ShownLink>()
  const [adding, setAdding] = useState<{ opener: HTMLButtonElement }>()
  const [pinnedId, setPinnedId] = useState<string>()
  const [busyId, setBusyId] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [refocusId, setRefocusId] = useState<string>()
  const [linkCopy, setLinkCopy] = useState<CopyStatus>('idle')
  const [joinOpen, setJoinOpen] = useState(false)
  const [joinBusy, setJoinBusy] = useState(false)
  const joinPanelId = useId()
  const joinToggle = useRef<HTMLButtonElement>(null)
  const refocusJoin = useRef(false)
  const addStudent = useRef<HTMLButtonElement>(null)
  const linkFocus = useRef<IssuedLinkFocus | null>(null)
  const busyRef = useRef(false)
  const mounted = useRef(false)
  const loadSeq = useRef(0)

  // Only the newest load may change the state, and none after unmount.
  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    setLoadError(false)
    try {
      const list = await listStudents()
      if (mounted.current && seq === loadSeq.current) {
        setStudents(list)
      }
    } catch {
      if (mounted.current && seq === loadSeq.current) {
        setLoadError(true)
      }
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load()
    return () => {
      mounted.current = false
    }
  }, [load])

  // The toggle was disabled while the panel loaded, which took focus away: give it back,
  // unless the panel moved focus to one of its own controls.
  useLayoutEffect(() => {
    if (joinBusy || !refocusJoin.current) return
    refocusJoin.current = false
    if (!(document.activeElement?.matches(CONTROL) ?? false)) {
      joinToggle.current?.focus()
    }
  }, [joinBusy])

  const clearRefocus = useCallback(() => setRefocusId(undefined), [])

  async function onLink(student: Student, issuer: HTMLButtonElement) {
    if (busyRef.current) {
      return
    }
    busyRef.current = true
    setBusyId(student.id)
    setActionError(undefined)
    setRefocusId(undefined)
    try {
      const link = await issueResetLink(student.id)
      if (mounted.current && link !== undefined) {
        // A new link starts with a fresh copy status and no remembered focus.
        setLinkCopy('idle')
        linkFocus.current = null
        setShownLink({ id: student.id, name: student.name, link, issuer })
      }
    } catch (failure) {
      if (mounted.current) {
        setActionError(
          failure instanceof ApiError ? failure.message : t('errors.generic'),
        )
      }
    } finally {
      busyRef.current = false
      if (mounted.current) {
        setBusyId(undefined)
        setRefocusId(student.id)
        void load()
      }
    }
  }

  function onAdded(added: AddedStudent) {
    if (!mounted.current) {
      return
    }
    // A new link starts with a fresh copy status and no remembered focus.
    setLinkCopy('idle')
    linkFocus.current = null
    // No issuing action: Close returns focus to "Add student".
    // A mailed link (no link in the answer) leaves nothing to show.
    setShownLink(
      added.link === undefined
        ? undefined
        : { id: added.id, name: added.name, link: added.link },
    )
    setPinnedId(added.id)
    setAdding(undefined)
    void load()
  }

  function closeLink(issuer?: HTMLButtonElement) {
    setShownLink(undefined)
    if (issuer?.isConnected && !issuer.disabled) {
      issuer.focus()
    } else {
      addStudent.current?.focus()
    }
  }

  // The new student's row goes first until the page is reloaded.
  const shown = students
    ? [
        ...students.filter((item) => item.id === pinnedId),
        ...students.filter((item) => item.id !== pinnedId),
      ]
    : undefined
  // The stored name wins over the entered one for an account that already existed.
  const linkStudent = shown?.find((item) => item.id === shownLink?.id)
  const linkRowShown = linkStudent !== undefined
  const linkBox = shownLink ? (
    <IssuedLink
      key={`${shownLink.id}:${shownLink.link}`}
      name={linkStudent?.name ?? shownLink.name}
      link={shownLink.link}
      copy={linkCopy}
      onCopyChange={setLinkCopy}
      focusMemoryRef={linkFocus}
      onClose={() => closeLink(shownLink.issuer)}
    />
  ) : null

  const count = students
    ? new Intl.NumberFormat(i18n.resolvedLanguage).format(students.length)
    : undefined

  return (
    <Page layout="full">
      <PageHeader
        title={title}
        phoneTitleBar
        count={count}
        action={
          <ButtonRow flush>
            <Button
              ref={joinToggle}
              variant="quiet"
              icon="link"
              ariaExpanded={joinOpen}
              ariaControls={joinOpen ? joinPanelId : undefined}
              disabled={joinBusy}
              onClick={() => {
                refocusJoin.current = !joinOpen
                setJoinOpen(!joinOpen)
              }}
            >
              {t('students.joinLink.open')}
            </Button>
            <Button
              ref={addStudent}
              icon="plus"
              onClick={(event) => setAdding({ opener: event.currentTarget })}
            >
              {t('students.add')}
            </Button>
          </ButtonRow>
        }
      />
      <PageContent>
        <FrameBanner />
        {joinOpen ? (
          <JoinLinkPanel id={joinPanelId} onBusyChange={setJoinBusy} />
        ) : null}
        {!linkRowShown ? linkBox : null}
        {actionError ? (
          <StatusMessage tone="danger">{actionError}</StatusMessage>
        ) : null}
        {loadError ? (
          <ErrorWithRetry
            message={t('students.loadFailed')}
            retryVariant="secondary"
            onRetry={() => void load()}
          />
        ) : null}
        {shown === undefined ? (
          loadError ? null : (
            <Text>{t('ui.loading')}</Text>
          )
        ) : shown.length === 0 ? (
          <Text>{t('students.empty')}</Text>
        ) : null}
      </PageContent>
      {shown && shown.length > 0 ? (
        <DataTable
          label={t('students.table')}
          columns={columns}
          equalNarrowTracks
        >
          {shown.map((student) => (
            <StudentRow
              key={student.id}
              student={student}
              justAdded={student.id === pinnedId}
              busy={busyId !== undefined}
              pressed={busyId === student.id}
              refocus={student.id === refocusId}
              linkBox={shownLink?.id === student.id ? linkBox : undefined}
              onRefocused={clearRefocus}
              onLink={(issuer) => void onLink(student, issuer)}
            />
          ))}
        </DataTable>
      ) : null}
      {adding ? (
        <AddStudentDialog
          opener={adding.opener}
          onCancel={() => setAdding(undefined)}
          onAdded={onAdded}
        />
      ) : null}
    </Page>
  )
}
