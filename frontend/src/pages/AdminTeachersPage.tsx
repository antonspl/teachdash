import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import {
  createTeacher,
  deactivateTeacher,
  issueResetLink,
  listTeachersPage,
  reactivateTeacher,
  teacherStatus,
  type Teacher,
  type TeacherStatus,
} from '../api/adminTeachers'
import { ApiError } from '../api/client'
import { timeZoneOptions, defaultTimeZone } from '../timeZones'
import { FrameBanner, OWN_QUERY_CHANGE } from '../ui/AppFrame'
import { Button } from '../ui/Button'
import { ButtonRow } from '../ui/ButtonRow'
import { DataTable, DataTableRow, type DataTableColumn } from '../ui/DataTable'
import { Dialog, DialogActions } from '../ui/Dialog'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { Form } from '../ui/Form'
import { LanguageSelect } from '../ui/LanguageSelect'
import {
  IssuedLink,
  type CopyStatus,
  type IssuedLinkFocus,
} from '../ui/IssuedLink'
import { Page, PageContent } from '../ui/Page'
import { PageHeader } from '../ui/PageHeader'
import { Pager } from '../ui/Pager'
import { SearchField } from '../ui/SearchField'
import { Select } from '../ui/Select'
import { StatusBadge } from '../ui/StatusBadge'
import { StatusMessage, type StatusTone } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextInput } from '../ui/TextInput'
import { TextLink } from '../ui/TextLink'
import { Toolbar } from '../ui/Toolbar'
import { LiveStatus } from '../ui/LiveStatus'
import { useDebouncedCallback } from '../ui/useDebouncedCallback'
import { useFieldErrors } from '../ui/useFieldErrors'
import type { IconName } from '../ui/icons'

const badges: Record<TeacherStatus, { tone: StatusTone; icon: IconName }> = {
  ACTIVE: { tone: 'success', icon: 'right' },
  WAITING: { tone: 'neutral', icon: 'clock' },
  DEACTIVATED: { tone: 'neutral', icon: 'ban' },
}

const PAGE_SIZE = 20
// The backend's `q` limit, in UTF-16 units (`String.length`).
const MAX_QUERY = 200
// A page number is 1 to 999999 in ASCII digits; anything else reads as page 1.
const PAGE_PATTERN = /^[1-9][0-9]{0,5}$/

// Trimmed and cut to 200 UTF-16 units, never in the middle of a surrogate pair.
function readQuery(raw: string | null): string {
  let text = (raw ?? '').trim()
  if (text.length > MAX_QUERY) {
    text = text.slice(0, MAX_QUERY)
    const last = text.charCodeAt(text.length - 1)
    if (last >= 0xd800 && last <= 0xdbff) {
      text = text.slice(0, -1)
    }
    text = text.trimEnd()
  }
  return text
}

function readPage(raw: string | null): number {
  return raw !== null && PAGE_PATTERN.test(raw) ? Number(raw) : 1
}

// What the last successful response showed: the rows, the total and the view they belong to.
type Loaded = { teachers: Teacher[]; total: number; q: string; page: number }

// The just-created teacher kept first in the view it was looked up for, with the lookup's data.
type Pin = { teacher: Teacher; q: string; page: number }

type ShownLink = {
  id: string
  name: string
  link: string
  // A successful reactivation replaces its issuing control even while the list is stale.
  issuer?: HTMLButtonElement
}

// The action a row's request runs, so only the pressed button shows its busy label.
type RowAction = 'invite' | 'reset' | 'reactivate' | 'deactivate'

function TeacherRow({
  teacher,
  from,
  busyAction,
  justAdded,
  linkBox,
  refocus,
  onRefocused,
  onDeactivate,
  onReactivate,
  onLink,
}: {
  teacher: Teacher
  // The list's query string (`?q=an&page=2` or empty): the teacher page's back button returns to it.
  from: string
  busyAction: RowAction | undefined
  justAdded: boolean
  linkBox?: ReactNode
  // Put focus on the Reactivate button as soon as the row shows it.
  refocus: boolean
  onRefocused: () => void
  onDeactivate: (opener: HTMLElement) => void
  onReactivate: () => void
  onLink: (issuer: HTMLButtonElement) => void
}) {
  const { t } = useTranslation()
  const status = teacherStatus(teacher)
  const busy = busyAction !== undefined
  // An issuing button's identity is tied to its action across list reloads.
  const linkAction = teacher.hasPassword ? 'reset' : 'invite'
  const reactivate = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (refocus && !teacher.active && reactivate.current) {
      // Only when focus was lost with the old button, not when the admin has moved on.
      if (document.activeElement === document.body) {
        reactivate.current.focus()
      }
      onRefocused()
    }
  }, [refocus, teacher.active, onRefocused])

  const actions = teacher.active ? (
    <ButtonRow flush>
      <Button
        key={linkAction}
        variant="quiet"
        icon="link"
        rowAction
        disabled={busy}
        busy={busyAction === linkAction}
        busyLabel={t(`adminTeachers.busy.${linkAction}Link`)}
        onClick={(event) => onLink(event.currentTarget)}
      >
        {teacher.hasPassword
          ? t('adminTeachers.actions.resetLink')
          : t('adminTeachers.actions.inviteLink')}
      </Button>
      <Button
        variant="dangerText"
        icon="userOff"
        rowAction
        disabled={busy}
        onClick={(event) => onDeactivate(event.currentTarget)}
      >
        {t('adminTeachers.actions.deactivate')}
      </Button>
    </ButtonRow>
  ) : (
    <ButtonRow flush>
      <Button
        key="reactivate"
        ref={reactivate}
        variant="quiet"
        icon="userCheck"
        rowAction
        disabled={busy}
        busy={busyAction === 'reactivate'}
        busyLabel={t('adminTeachers.busy.reactivate')}
        onClick={onReactivate}
      >
        {t('adminTeachers.actions.reactivate')}
      </Button>
    </ButtonRow>
  )

  return (
    <DataTableRow
      name={
        <TextLink
          to={`/admin/teachers/${encodeURIComponent(teacher.id)}`}
          state={{ title: teacher.name, from }}
        >
          {teacher.name}
        </TextLink>
      }
      badge={
        justAdded ? (
          <StatusBadge tone="neutral" icon="check" wrapLabelOnNarrow>
            {t('adminTeachers.justAdded')}
          </StatusBadge>
        ) : undefined
      }
      detail={teacher.email}
      cells={[
        <StatusBadge key="status" {...badges[status]} wrapLabelOnNarrow>
          {t(`adminTeachers.status.${status}`)}
        </StatusBadge>,
        teacher.timeZone,
        actions,
      ]}
      follow={linkBox}
    />
  )
}

function CreateDialog({
  opener,
  fallbackFocus,
  onCancel,
  onCreated,
}: {
  opener: HTMLElement
  fallbackFocus: RefObject<HTMLElement | null>
  onCancel: () => void
  onCreated: (created: {
    id: string
    name: string
    email: string
    link: string
  }) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [timeZone, setTimeZone] = useState(defaultTimeZone)
  const [nativeLanguage, setNativeLanguage] = useState('')
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef(false)
  const mounted = useRef(true)
  const [zones] = useState(timeZoneOptions)
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const timeZoneRef = useRef<HTMLSelectElement>(null)
  const nativeLanguageRef = useRef<HTMLSelectElement>(null)
  const fieldErrors = useFieldErrors([
    { key: 'name', backend: 'name', ref: nameRef },
    { key: 'email', backend: 'email', ref: emailRef },
    { key: 'timeZone', backend: 'timeZone', ref: timeZoneRef },
    {
      key: 'nativeLanguage',
      backend: 'nativeLanguage',
      ref: nativeLanguageRef,
    },
  ])
  const { errors } = fieldErrors

  useEffect(() => {
    // Field errors own their focus. After a form-level error, put focus
    // back inside only if disabling the submit button moved it out.
    const nameInput = nameRef.current
    const dialog = nameInput?.closest('dialog')
    if (
      error &&
      !submitting &&
      dialog?.open &&
      !dialog.contains(document.activeElement)
    ) {
      nameInput?.focus()
    }
  }, [error, submitting])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current) {
      return
    }
    setError(undefined)
    fieldErrors.clearAll()
    const missing: Partial<
      Record<'name' | 'email' | 'timeZone' | 'nativeLanguage', string>
    > = {}
    if (name.trim() === '') {
      missing.name = t('fieldErrors.REQUIRED')
    }
    if (email.trim() === '') {
      missing.email = t('fieldErrors.REQUIRED')
    }
    if (timeZone === '') {
      missing.timeZone = t('fieldErrors.REQUIRED')
    }
    if (nativeLanguage === '') {
      missing.nativeLanguage = t('languages.required')
    }
    if (Object.keys(missing).length > 0) {
      fieldErrors.show(missing)
      return
    }
    inFlight.current = true
    setSubmitting(true)
    const submitted = { name, email, timeZone, nativeLanguage }
    try {
      const { id, link } = await createTeacher(submitted)
      onCreated({ id, name: submitted.name, email: submitted.email, link })
    } catch (failure) {
      if (!mounted.current) {
        return
      }
      if (failure instanceof ApiError && fieldErrors.place(failure)) {
        return
      }
      if (failure instanceof ApiError && failure.code === 'VALIDATION_FAILED') {
        setError(t('adminTeachers.create.validationFailed'))
      } else {
        setError(
          failure instanceof ApiError ? failure.message : t('errors.generic'),
        )
      }
    } finally {
      inFlight.current = false
      if (mounted.current) {
        setSubmitting(false)
      }
    }
  }

  return (
    <Dialog
      title={t('adminTeachers.create.title')}
      returnFocusTo={opener}
      fallbackFocus={fallbackFocus}
      initialFocus={nameRef}
      onCancel={() => {
        if (!inFlight.current) {
          onCancel()
        }
      }}
      // The browser closed it anyway: unmount it, or keep it open while the request runs.
      onClose={onCancel}
      busy={submitting}
    >
      <Form noValidate onSubmit={(event) => void onSubmit(event)}>
        <TextInput
          label={t('adminTeachers.create.name')}
          required
          value={name}
          onChange={(value) => {
            setName(value)
            fieldErrors.clear('name')
          }}
          error={errors.name}
          inputRef={nameRef}
        />
        <TextInput
          label={t('adminTeachers.create.email')}
          type="email"
          required
          value={email}
          onChange={(value) => {
            setEmail(value)
            fieldErrors.clear('email')
          }}
          error={errors.email}
          inputRef={emailRef}
        />
        <Select
          label={t('adminTeachers.create.timeZone')}
          required
          value={timeZone}
          onChange={(value) => {
            setTimeZone(value)
            fieldErrors.clear('timeZone')
          }}
          error={errors.timeZone}
          inputRef={timeZoneRef}
          options={zones}
        />
        <LanguageSelect
          label={t('adminTeachers.create.nativeLanguage')}
          ariaRequired
          value={nativeLanguage}
          onChange={(value) => {
            setNativeLanguage(value)
            fieldErrors.clear('nativeLanguage')
          }}
          error={errors.nativeLanguage}
          inputRef={nativeLanguageRef}
        />
        {error ? <StatusMessage tone="danger">{error}</StatusMessage> : null}
        <DialogActions>
          <Button variant="secondary" disabled={submitting} onClick={onCancel}>
            {t('adminTeachers.create.cancel')}
          </Button>
          <Button
            type="submit"
            busy={submitting}
            busyLabel={t('adminTeachers.create.submitting')}
          >
            {t('adminTeachers.create.submit')}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}

export function AdminTeachersPage() {
  const { t, i18n } = useTranslation()
  const title = t('rail.teachers')
  const columns = [
    {
      header: t('adminTeachers.columns.name'),
      size: 'primary',
      narrow: 'primary',
    },
    {
      header: t('adminTeachers.columns.status'),
      size: 'secondary',
      narrow: 'end-top',
    },
    {
      header: t('adminTeachers.columns.timeZone'),
      size: 'secondary',
      narrow: 'end-bottom',
    },
    {
      header: t('adminTeachers.columns.actions'),
      size: 'fit',
      narrow: 'full',
      kind: 'actions',
    },
  ] as const satisfies readonly DataTableColumn[]
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const rawQ = searchParams.get('q')
  const rawPage = searchParams.get('page')
  const q = readQuery(rawQ)
  const page = readPage(rawPage)
  const [draft, setDraft] = useState(q)
  const [loaded, setLoaded] = useState<Loaded>()
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [loadError, setLoadError] = useState<string>()
  const [shownLink, setShownLink] = useState<ShownLink>()
  const [creating, setCreating] = useState<{ opener: HTMLButtonElement }>()
  const [pin, setPin] = useState<Pin>()
  const [busyActions, setBusyActions] = useState<Record<string, RowAction>>({})
  const [confirming, setConfirming] = useState<{
    id: string
    name: string
    opener: HTMLElement
  }>()
  const [actionError, setActionError] = useState<string>()
  const [refocusId, setRefocusId] = useState<string>()
  const [linkCopy, setLinkCopy] = useState<CopyStatus>('idle')
  const addTeacher = useRef<HTMLButtonElement>(null)
  const cancelDeactivate = useRef<HTMLButtonElement>(null)
  const linkFocus = useRef<IssuedLinkFocus | null>(null)
  const busyRef = useRef(new Map<string, RowAction>())
  const mounted = useRef(false)
  const loadSeq = useRef(0)
  // The pin lookup's own sequence, never shared with `loadSeq`.
  const pinSeq = useRef(0)
  // The pin as `load()` reads it (state is for the render).
  const pinRef = useRef<Pin | undefined>(undefined)
  // The pin ended because its repeated lookup failed: focus lost with its row goes to Add teacher.
  const pinLost = useRef(false)
  const searchField = useRef<HTMLInputElement>(null)
  // The view in the URL now: a load reads it when it is sent, not when the action began.
  const viewRef = useRef({ q, page })
  const setParamsRef = useRef(setSearchParams)
  // The next location change is this page's own (a search commit, the past-the-end replace):
  // the draft and the typing timer are left alone.
  const ownChange = useRef(false)
  // The next response is the answer to a search: it is announced (not a first load, a row
  // action or a retry).
  const announce = useRef<'search' | 'page' | false>(false)
  const retryPressed = useRef(false)
  // A retry failed: the new "Try again" takes the focus the pressed one lost.
  const focusRetry = useRef(false)
  const navigationType = useNavigationType()
  const lastLocation = useRef({ key: location.key, q, page })
  const listArea = useRef<HTMLDivElement>(null)
  const errorBox = useRef<HTMLDivElement>(null)
  const topPrevious = useRef<HTMLButtonElement>(null)
  const topNext = useRef<HTMLButtonElement>(null)
  const bottomPrevious = useRef<HTMLButtonElement>(null)
  const bottomNext = useRef<HTMLButtonElement>(null)
  // The pager button that has focus now, if any; kept when a press disables it, so the
  // focus rule can move on from it.
  const pagerFocus = useRef<RefObject<HTMLButtonElement | null> | null>(null)

  useEffect(() => {
    viewRef.current = { q, page }
    setParamsRef.current = setSearchParams
  })

  const setPinTo = useCallback((next: Pin | undefined) => {
    pinRef.current = next
    setPin(next)
  }, [])

  // One lookup of the teacher by email: the item with the created id, or undefined when the
  // lookup is not sent, fails, finds no such id or answers for another view. A 401 is handled
  // by the API client (session ended).
  const lookUp = useCallback(async function lookUp(
    id: string,
    email: string,
    view: { q: string; page: number },
    seq: number,
  ): Promise<Teacher | undefined> {
    if (email.length > MAX_QUERY) {
      return undefined
    }
    try {
      const result = await listTeachersPage({ page: 0, size: 100, q: email })
      const now = viewRef.current
      if (
        !mounted.current ||
        seq !== pinSeq.current ||
        now.q !== view.q ||
        now.page !== view.page
      ) {
        return undefined
      }
      return result.items.find((item) => item.id === id)
    } catch {
      return undefined
    }
  }, [])

  // Each reload while a pin lasts repeats the lookup; a failure or a missing id ends the pin.
  const repeatLookup = useCallback(
    async function repeatLookup(current: Pin) {
      const seq = ++pinSeq.current
      const found = await lookUp(
        current.teacher.id,
        current.teacher.email,
        current,
        seq,
      )
      if (!mounted.current || seq !== pinSeq.current) {
        return
      }
      const now = viewRef.current
      if (now.q !== current.q || now.page !== current.page) {
        return
      }
      if (found) {
        setPinTo({ ...current, teacher: found })
      } else {
        pinLost.current = true
        setRefocusId(undefined)
        setPinTo(undefined)
      }
    },
    [lookUp, setPinTo],
  )

  // After a create: one lookup, then the pin in the view that was current when it was sent.
  async function pinCreated(id: string, email: string) {
    const view = viewRef.current
    const seq = ++pinSeq.current
    const found = await lookUp(id, email, view, seq)
    if (found) {
      setPinTo({ teacher: found, ...view })
    }
  }

  // Only the newest load may change the state, and none after unmount.
  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    const view = viewRef.current
    setLoadError(undefined)
    setLoading(true)
    const pinned = pinRef.current
    if (pinned && (pinned.q !== view.q || pinned.page !== view.page)) {
      // A search or page change ends the pin (the link stays).
      pinSeq.current++
      setPinTo(undefined)
    } else if (pinned) {
      void repeatLookup(pinned)
    }
    if (announce.current) {
      // Cleared first, so a result with the same text is announced again.
      setStatus('')
    }
    try {
      const result = await listTeachersPage({
        page: view.page - 1,
        size: PAGE_SIZE,
        q: view.q,
      })
      if (!mounted.current || seq !== loadSeq.current) {
        return
      }
      const now = viewRef.current
      if (
        result.items.length === 0 &&
        view.page > 1 &&
        now.q === view.q &&
        now.page === view.page
      ) {
        // Past the end: "Loading…" until the replace to the last page (or page 1) has loaded.
        const last = Math.ceil(result.total / PAGE_SIZE)
        setLoaded(undefined)
        ownChange.current = true
        setParamsRef.current(
          (previous) => {
            const next = new URLSearchParams(previous)
            if (last > 1) {
              next.set('page', String(last))
            } else {
              next.delete('page')
            }
            return next
          },
          { replace: true },
        )
        return
      }
      setLoading(false)
      setLoaded({ teachers: result.items, total: result.total, ...view })
      if (announce.current) {
        const pages = Math.ceil(result.total / PAGE_SIZE)
        const format = new Intl.NumberFormat(i18n.resolvedLanguage)
        setStatus(
          announce.current === 'page' && pages > 1
            ? t('adminTeachers.pager.page', {
                page: format.format(view.page),
                pages: format.format(pages),
              })
            : result.total === 0 && view.q !== ''
              ? t('adminTeachers.search.noMatchStatus')
              : t('adminTeachers.search.found', { count: result.total }),
        )
        announce.current = false
      }
      if (retryPressed.current) {
        retryPressed.current = false
        if (document.activeElement === document.body) {
          searchField.current?.focus()
        }
      }
    } catch (failure) {
      if (mounted.current && seq === loadSeq.current) {
        announce.current = false
        focusRetry.current = retryPressed.current
        retryPressed.current = false
        setStatus('')
        setLoading(false)
        setRefocusId(undefined)
        // A failed refresh of the same view keeps its rows; a failed view change removes them.
        setLoaded((previous) =>
          previous && previous.q === view.q && previous.page === view.page
            ? previous
            : undefined,
        )
        setLoadError(
          failure instanceof ApiError ? failure.message : t('errors.generic'),
        )
      }
    }
  }, [t, i18n, repeatLookup, setPinTo])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Back and Forward within the page are announced once after their response, like the change
  // they restore. A layout effect, so it runs before the load effect reads `announce`.
  useLayoutEffect(() => {
    const last = lastLocation.current
    if (last.key === location.key) {
      return
    }
    lastLocation.current = { key: location.key, q, page }
    if (navigationType === 'POP' && !ownChange.current) {
      if (last.q !== q) {
        announce.current = 'search'
      } else if (last.page !== page) {
        announce.current = 'page'
      }
    }
  }, [location.key, q, page, navigationType])

  // After a failed retry the new "Try again" takes the focus the pressed one lost.
  useLayoutEffect(() => {
    if (loadError && focusRetry.current) {
      focusRetry.current = false
      if (document.activeElement === document.body) {
        errorBox.current?.querySelector('button')?.focus()
      }
    }
  }, [loadError])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch for the URL's view
    void load()
  }, [load, q, page])

  // An invalid `page`, a blank or over-long `q` in the URL is rewritten (replace).
  useEffect(() => {
    const badQuery = rawQ !== null && (q === '' || rawQ !== q)
    const badPage = rawPage !== null && !PAGE_PATTERN.test(rawPage)
    if (badQuery || badPage) {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          if (badQuery) {
            if (q === '') {
              next.delete('q')
            } else {
              next.set('q', q)
            }
          }
          if (badPage) {
            next.delete('page')
          }
          return next
        },
        { replace: true },
      )
    }
  }, [rawQ, rawPage, q, setSearchParams])

  // A search that differs from the URL's `q` replaces the entry and drops `page`.
  function commitSearch(text: string) {
    const next = readQuery(text)
    if (next === viewRef.current.q) {
      return
    }
    announce.current = 'search'
    ownChange.current = true
    setParamsRef.current(
      (previous) => {
        const params = new URLSearchParams(previous)
        if (next === '') {
          params.delete('q')
        } else {
          params.set('q', next)
        }
        params.delete('page')
        return params
      },
      { replace: true },
    )
  }

  const search = useDebouncedCallback(commitSearch)
  const cancelSearch = search.cancel

  // The field follows the URL on every location change the page did not make (Back,
  // Forward, the rail link); a pending search is dropped with it.
  useEffect(() => {
    if (ownChange.current) {
      ownChange.current = false
      return
    }
    cancelSearch()
    setDraft(q)
  }, [location.key, q, cancelSearch])

  // A pager press pushes `?page=` (absent for page 1). The field and the typing timer follow
  // the new location like for Back, so a pending search is dropped.
  function goToPage(target: number, bottom: boolean) {
    announce.current = 'page'
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous)
        if (target <= 1) {
          params.delete('page')
        } else {
          params.set('page', String(target))
        }
        return params
      },
      { state: OWN_QUERY_CHANGE },
    )
    if (bottom) {
      listArea.current?.scrollIntoView({ behavior: 'auto', block: 'start' })
    }
  }

  const pageCount = loaded ? Math.ceil(loaded.total / PAGE_SIZE) : 0
  const showPager = pageCount > 1

  // Which pager button has focus: a button that is disabled or gone keeps counting, because
  // that is the case the rule below is for; a real move of focus elsewhere clears it.
  useEffect(() => {
    const buttons = [topPrevious, topNext, bottomPrevious, bottomNext]
    const onIn = (event: FocusEvent) => {
      pagerFocus.current =
        buttons.find((button) => button.current === event.target) ?? null
    }
    const onOut = (event: FocusEvent) => {
      const target = event.target as HTMLButtonElement
      if (target.isConnected && !target.disabled) {
        pagerFocus.current = null
      }
    }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])

  // Focus never falls to the body from a pager: a pressed button that became disabled hands
  // focus to the other chevron of its pager; a pager that is gone hands it to "Try again" or
  // the search field. Without focus in the pager (a click that did not focus) nothing moves.
  useLayoutEffect(() => {
    const at = pagerFocus.current
    if (!at) {
      return
    }
    if (!showPager) {
      pagerFocus.current = null
      const retry = errorBox.current?.querySelector('button')
      ;(retry ?? searchField.current)?.focus({ preventScroll: true })
      return
    }
    if (at.current?.disabled) {
      const other =
        at === topPrevious
          ? topNext
          : at === topNext
            ? topPrevious
            : at === bottomPrevious
              ? bottomNext
              : bottomPrevious
      other.current?.focus({ preventScroll: true })
    }
  }, [showPager, page, pageCount, loadError])

  function pager(bottom: boolean) {
    return (
      <Pager
        page={page}
        pages={pageCount}
        previousRef={bottom ? bottomPrevious : topPrevious}
        nextRef={bottom ? bottomNext : topNext}
        onPrevious={() => goToPage(page - 1, bottom)}
        onNext={() => goToPage(page + 1, bottom)}
      />
    )
  }

  function clearSearch() {
    cancelSearch()
    setDraft('')
    searchField.current?.focus()
    commitSearch('')
  }

  // A new link starts with a fresh copy status and no remembered focus.
  function showLink(next: ShownLink) {
    setLinkCopy('idle')
    linkFocus.current = null
    setShownLink(next)
  }

  const clearRefocus = useCallback(() => setRefocusId(undefined), [])

  // Runs one request for a row: one busy action per row (the one pressed), reload
  // afterwards either way.
  async function runRowAction(
    teacher: { id: string; name: string },
    pressed: RowAction,
    action: () => Promise<string | null | void>,
    issuer?: HTMLButtonElement,
  ): Promise<boolean> {
    if (busyRef.current.has(teacher.id)) {
      return false
    }
    busyRef.current.set(teacher.id, pressed)
    setBusyActions(Object.fromEntries(busyRef.current))
    setActionError(undefined)
    setRefocusId(undefined)
    let succeeded = false
    try {
      const link = await action()
      succeeded = true
      if (mounted.current && link) {
        showLink({ id: teacher.id, name: teacher.name, link, issuer })
      }
    } catch (failure) {
      if (mounted.current) {
        setActionError(
          failure instanceof ApiError ? failure.message : t('errors.generic'),
        )
      }
    } finally {
      busyRef.current.delete(teacher.id)
      if (mounted.current) {
        setBusyActions(Object.fromEntries(busyRef.current))
        void load()
      }
    }
    return succeeded
  }

  async function onConfirmDeactivate() {
    if (!confirming) {
      return
    }
    const target = confirming
    const done = await runRowAction(target, 'deactivate', () =>
      deactivateTeacher(target.id),
    )
    if (mounted.current) {
      setConfirming(undefined)
      // The reload swaps Deactivate for Reactivate; focus follows it.
      if (done) {
        setRefocusId(target.id)
      }
    }
  }

  function onCreated(
    created: { id: string; name: string; email: string; link: string },
    issuer: HTMLButtonElement,
  ) {
    if (!mounted.current) {
      return
    }
    showLink({
      id: created.id,
      name: created.name,
      link: created.link,
      issuer,
    })
    setCreating(undefined)
    // An earlier pin ends with the new create; the lookup below may pin the new teacher.
    pinSeq.current++
    setPinTo(undefined)
    void load()
    void pinCreated(created.id, created.email.trim())
  }

  function closeLink(issuer?: HTMLButtonElement) {
    setShownLink(undefined)
    if (issuer?.isConnected && !issuer.disabled) {
      issuer.focus()
    } else {
      addTeacher.current?.focus()
    }
  }

  // The new teacher's row goes first, with the lookup's data, until the next search or page
  // change (a pin made for another view is not shown).
  const pinned =
    pin && pin.q === q && pin.page === page ? pin.teacher : undefined
  const pinnedId = pinned?.id
  const teachers = loaded?.teachers
  const shown = teachers
    ? [
        ...(pinned ? [pinned] : []),
        ...teachers.filter((item) => item.id !== pinnedId),
      ]
    : undefined

  // The pin ended because its lookup failed: focus that fell to the body with its row goes
  // to Add teacher, unless a Try again press is about to place it on the search field.
  useLayoutEffect(() => {
    if (!pin && pinLost.current) {
      pinLost.current = false
      if (document.activeElement === document.body && !retryPressed.current) {
        addTeacher.current?.focus()
      }
    }
  }, [pin])

  const linkRowShown =
    shownLink !== undefined && shown?.some((item) => item.id === shownLink.id)
  const linkBox = shownLink ? (
    <IssuedLink
      key={`${shownLink.id}:${shownLink.link}`}
      name={shownLink.name}
      link={shownLink.link}
      copy={linkCopy}
      onCopyChange={setLinkCopy}
      focusMemoryRef={linkFocus}
      onClose={() => closeLink(shownLink.issuer)}
    />
  ) : null

  const count = loaded
    ? new Intl.NumberFormat(i18n.resolvedLanguage).format(loaded.total)
    : undefined

  return (
    <Page layout="full">
      <PageHeader
        title={title}
        phoneTitleBar
        count={count}
        action={
          <Button
            ref={addTeacher}
            icon="plus"
            onClick={(event) => setCreating({ opener: event.currentTarget })}
          >
            {t('adminTeachers.add')}
          </Button>
        }
      />
      <PageContent>
        <FrameBanner />
        {!linkRowShown ? linkBox : null}
        {actionError ? (
          <StatusMessage tone="danger">{actionError}</StatusMessage>
        ) : null}
      </PageContent>
      <Toolbar>
        <SearchField
          label={t('adminTeachers.search.label')}
          value={draft}
          inputRef={searchField}
          onChange={(value) => {
            setDraft(value)
            search.schedule(value)
          }}
          onSubmit={() => {
            cancelSearch()
            commitSearch(draft)
          }}
        />
        {showPager ? pager(false) : null}
      </Toolbar>
      <div
        ref={listArea}
        aria-busy={loading && loaded !== undefined ? true : undefined}
      >
        <PageContent>
          {loadError ? (
            <div ref={errorBox}>
              <ErrorWithRetry
                message={loadError}
                retryVariant="secondary"
                onRetry={() => {
                  retryPressed.current = true
                  void load()
                }}
              />
            </div>
          ) : null}
          {shown === undefined ? (
            loadError ? null : (
              <Text>{t('ui.loading')}</Text>
            )
          ) : shown.length === 0 ? (
            loaded && loaded.q !== '' ? (
              <>
                <Text>
                  {t('adminTeachers.search.noMatch', { query: loaded.q })}
                </Text>
                <ButtonRow flush>
                  <Button variant="secondary" onClick={clearSearch}>
                    {t('adminTeachers.search.clear')}
                  </Button>
                </ButtonRow>
              </>
            ) : (
              <Text>{t('adminTeachers.empty')}</Text>
            )
          ) : null}
        </PageContent>
        {shown && shown.length > 0 ? (
          <DataTable label={title} columns={columns} equalNarrowTracks>
            {shown.map((teacher) => (
              <TeacherRow
                key={teacher.id}
                teacher={teacher}
                from={location.search}
                busyAction={busyActions[teacher.id]}
                justAdded={teacher.id === pinnedId}
                linkBox={shownLink?.id === teacher.id ? linkBox : undefined}
                refocus={teacher.id === refocusId && !confirming}
                onRefocused={clearRefocus}
                onDeactivate={(opener) =>
                  setConfirming({ id: teacher.id, name: teacher.name, opener })
                }
                onReactivate={() =>
                  void runRowAction(teacher, 'reactivate', () =>
                    reactivateTeacher(teacher.id),
                  )
                }
                onLink={(issuer) =>
                  void runRowAction(
                    teacher,
                    teacher.hasPassword ? 'reset' : 'invite',
                    () => issueResetLink(teacher.id),
                    issuer,
                  )
                }
              />
            ))}
          </DataTable>
        ) : null}
      </div>
      {showPager ? <Toolbar end>{pager(true)}</Toolbar> : null}
      <LiveStatus message={status} />
      {confirming ? (
        <Dialog
          title={t('adminTeachers.deactivate.title', { name: confirming.name })}
          returnFocusTo={confirming.opener}
          initialFocus={cancelDeactivate}
          onCancel={() => {
            if (!(confirming.id in busyActions)) {
              setConfirming(undefined)
            }
          }}
          // The browser closed it anyway: unmount it, or keep it open while the request runs.
          onClose={() => setConfirming(undefined)}
          busy={confirming.id in busyActions}
        >
          <Text>
            {t('adminTeachers.deactivate.body', { name: confirming.name })}
          </Text>
          <DialogActions>
            <Button
              ref={cancelDeactivate}
              variant="secondary"
              disabled={confirming.id in busyActions}
              onClick={() => setConfirming(undefined)}
            >
              {t('adminTeachers.deactivate.cancel')}
            </Button>
            <Button
              variant="danger"
              disabled={confirming.id in busyActions}
              busy={busyActions[confirming.id] === 'deactivate'}
              busyLabel={t('adminTeachers.deactivate.confirming')}
              onClick={() => void onConfirmDeactivate()}
            >
              {t('adminTeachers.deactivate.confirm')}
            </Button>
          </DialogActions>
        </Dialog>
      ) : null}
      {creating ? (
        <CreateDialog
          opener={creating.opener}
          fallbackFocus={addTeacher}
          onCancel={() => setCreating(undefined)}
          onCreated={(created) => onCreated(created, creating.opener)}
        />
      ) : null}
    </Page>
  )
}
