import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../api/client'
import {
  answerProblem,
  type SentAnswer,
  type StoredAnswer,
} from '../api/studentLessons'
import type { AnyItemTypeEntry, Lang } from '../items/registry'
import styles from './AnswerFrame.module.css'
import { Button } from './Button'
import { ErrorWithRetry } from './ErrorWithRetry'
import { ItemBoundary } from './ItemBoundary'
import { LiveStatus } from './LiveStatus'
import { ResultLine } from './ResultLine'
import { StatusMessage } from './StatusMessage'

type Banner = 'sendFailed' | 'tooLarge' | 'locked' | 'answerInvalid'

const bannerKey = {
  sendFailed: 'studentLesson.sendFailed',
  tooLarge: 'studentLesson.tooLarge',
  locked: 'studentLesson.locked',
  answerInvalid: 'studentLesson.answerInvalid',
} as const

// The form of an answerable item: the entry's controlled `View`, one "Send" and the result
// block of the stored answer (web-student-content R4, R5; design.md decisions 4 to 6). The
// page wraps it in the item boundary, so a throwing `View` drops the whole form.
export function AnswerFrame({
  entry,
  itemId,
  content,
  lang,
  stored,
  send,
  reread,
  held,
  recheck,
  onNotFound,
  onReload,
}: {
  entry: AnyItemTypeEntry
  itemId: string
  content: unknown
  lang: Lang
  // The stored entry the page read with the lesson, if the item has one.
  stored: StoredAnswer | undefined
  // The `PUT` of the answer with its body.
  send: (itemId: string, body: unknown) => Promise<SentAnswer>
  // The answers read again after a 200.
  reread: () => Promise<StoredAnswer[]>
  // The stored answers of the page could not be read: the frame cannot send (R4-S14).
  held: boolean
  // After a 404 on send: reads the lesson again; "gone" when the page now shows the
  // not-available state (this frame is gone with it), "there" for anything else (R4-S12).
  recheck: () => Promise<'gone' | 'there'>
  // The retry of the answers read answered 404: the page shows the not-available state.
  onNotFound: () => void
  // "Reload": the page reads the lesson and the answers again (R4-S11).
  onReload: () => Promise<void>
}) {
  const { t } = useTranslation()
  const form = useRef<HTMLFormElement>(null)
  const sendButton = useRef<HTMLButtonElement>(null)
  const inFlight = useRef(false)
  const mounted = useRef(true)
  // The control that had focus when the send started, if it is inside the form.
  const focusAtSend = useRef<Element | null>(null)
  const [value, setValue] = useState<unknown>(stored?.answer)
  const [shown, setShown] = useState(stored)
  const [seenStored, setSeenStored] = useState(stored)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [restore, setRestore] = useState(0)
  const [banner, setBanner] = useState<Banner | null>(null)
  const [unitErrors, setUnitErrors] = useState<
    Readonly<Record<number, readonly string[]>> | undefined
  >()
  // The `PUT` answered 200 but the re-read failed: its item result stands alone.
  const [partial, setPartial] = useState<SentAnswer | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [reloading, setReloading] = useState(false)
  const [sendFocus, setSendFocus] = useState(0)
  // A 400 with unit errors is waiting for its first invalid input to be drawn.
  const unitFocus = useRef(false)

  // A new read of the page replaces what the frame shows; the typed value stays.
  if (stored !== seenStored) {
    setSeenStored(stored)
    setShown(stored)
  }

  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // After the request: focus goes back to the control that had it, else "Send", never
  // `<body>`; nothing moves when the student has focused something else meanwhile
  // (design.md decision 5).
  useLayoutEffect(() => {
    if (restore === 0) return
    // Read and disarm first: an early return must not leave it armed for a later send.
    const unitPending = unitFocus.current
    unitFocus.current = false
    const now = document.activeElement
    // Only a focus move to another control counts. `<body>` and an ancestor of the form
    // do not: Safari puts focus on `main` (tabindex -1) after a mouse click on "Send".
    const elsewhere =
      now !== null &&
      now !== document.body &&
      form.current?.contains(now) !== true &&
      !now.contains(form.current)
    if (unitPending) {
      const invalid = form.current?.querySelector<HTMLElement>(
        '[aria-invalid="true"]',
      )
      if (invalid) {
        if (!elsewhere) invalid.focus()
        return
      }
      // Nothing was drawn (an index past the gap count): the generic banner (R4-S17),
      // whatever has focus; only the focus move below waits for the student.
      setUnitErrors(undefined)
      setBanner('sendFailed')
    }
    if (elsewhere) return
    const before = focusAtSend.current
    const target =
      before instanceof HTMLElement &&
      before.isConnected &&
      !(before as HTMLInputElement).disabled
        ? before
        : sendButton.current
    target?.focus()
  }, [restore])

  // A retry that succeeded took its button away: focus goes to "Send".
  useLayoutEffect(() => {
    if (sendFocus > 0) sendButton.current?.focus()
  }, [sendFocus])

  // The one place a failed send is handled (design.md decision 3): the typed answer stays
  // in every case; an `answer` code wins over unit codes; a 400 that shows nothing is the
  // generic banner.
  async function handleFailure(failure: unknown) {
    const status = failure instanceof ApiError ? failure.status : undefined
    if (status === 400 && failure instanceof ApiError) {
      const problem = answerProblem(failure)
      if (problem.answer.length > 0) {
        setBanner('answerInvalid')
      } else if (Object.keys(problem.units).length > 0) {
        unitFocus.current = true
        setUnitErrors(problem.units)
      } else {
        setBanner('sendFailed')
      }
    } else if (status === 404) {
      if ((await recheck()) === 'gone') return
      setBanner('sendFailed')
    } else if (status === 409) {
      setBanner('locked')
    } else if (status === 413) {
      setBanner('tooLarge')
    } else {
      setBanner('sendFailed')
    }
  }

  function apply(answers: StoredAnswer[]) {
    const fresh = answers.find((answer) => answer.itemId === itemId)
    setShown(fresh)
    setPartial(null)
    if (fresh && ['correct', 'wrong', 'unchecked'].includes(fresh.result)) {
      setStatus(t(`studentLesson.result.${fresh.result}`))
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current || held || reloading) return
    inFlight.current = true
    unitFocus.current = false
    const active = document.activeElement
    focusAtSend.current =
      active && form.current?.contains(active) ? active : null
    setStatus('')
    setBanner(null)
    setUnitErrors(undefined)
    setBusy(true)
    try {
      let sent: SentAnswer
      try {
        sent = await send(
          itemId,
          entry.answerBody ? entry.answerBody(value) : { answer: value },
        )
      } catch (failure) {
        if (mounted.current) await handleFailure(failure)
        return
      }
      try {
        const answers = await reread()
        if (mounted.current) apply(answers)
      } catch {
        if (mounted.current) setPartial(sent)
      }
    } finally {
      inFlight.current = false
      if (mounted.current) {
        setBusy(false)
        setRestore((count) => count + 1)
      }
    }
  }

  // "Try again" under the item result alone (R4-S9): the pending press keeps focus on the
  // `aria-disabled` button; a success moves it to "Send", a 404 is the page's business.
  async function retryDetails() {
    if (inFlight.current) return
    inFlight.current = true
    setRetrying(true)
    try {
      const answers = await reread()
      if (!mounted.current) return
      apply(answers)
      setSendFocus((count) => count + 1)
    } catch (failure) {
      if (
        mounted.current &&
        failure instanceof ApiError &&
        failure.status === 404
      ) {
        onNotFound()
      }
    } finally {
      inFlight.current = false
      if (mounted.current) setRetrying(false)
    }
  }

  async function reload() {
    setReloading(true)
    try {
      await onReload()
    } finally {
      if (mounted.current) setReloading(false)
    }
  }

  const AnswerResult = entry.AnswerResult
  return (
    <form ref={form} className={styles.form} onSubmit={(e) => void submit(e)}>
      <entry.View
        content={content}
        lang={lang}
        answer={value}
        onAnswer={setValue}
        disabled={busy || held}
        errors={unitErrors}
      />
      {banner === 'answerInvalid' ? (
        <ErrorWithRetry
          message={t(bannerKey.answerInvalid)}
          retryLabel={t('studentLesson.reload')}
          retryVariant="secondary"
          busy={reloading}
          onRetry={() => void reload()}
        />
      ) : banner ? (
        <StatusMessage tone="danger">{t(bannerKey[banner])}</StatusMessage>
      ) : null}
      <div className={styles.send}>
        <Button
          type="submit"
          ref={sendButton}
          busy={busy}
          disabled={held || reloading}
          busyLabel={t('studentLesson.sending')}
          reserveLabel={t('studentLesson.sending')}
        >
          {t('studentLesson.send')}
        </Button>
      </div>
      <LiveStatus message={status} />
      {partial ? (
        <div className={styles.result} aria-busy={busy ? true : undefined}>
          <ResultLine result={partial.result} />
          <ErrorWithRetry
            message={t('studentLesson.resultLoadFailed')}
            retryVariant="secondary"
            busy={retrying || busy}
            onRetry={() => void retryDetails()}
          />
        </div>
      ) : shown ? (
        <div className={styles.result} aria-busy={busy ? true : undefined}>
          {shown.itemChanged ? (
            <StatusMessage tone="neutral">
              {t('studentLesson.itemChanged')}
            </StatusMessage>
          ) : null}
          <ResultLine result={shown.result} />
          {AnswerResult ? (
            <ItemBoundary resetKeys={[itemId, content, shown]} fallback={null}>
              <AnswerResult
                content={content}
                answer={shown.answer}
                marks={shown.marks}
                acceptedAnswers={shown.acceptedAnswers}
                lang={lang}
              />
            </ItemBoundary>
          ) : null}
        </div>
      ) : null}
    </form>
  )
}
