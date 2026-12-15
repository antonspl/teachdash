import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { StoredAnswer } from '../api/studentLessons'
import type { AnyItemTypeEntry, Lang } from '../items/registry'
import styles from './AnswerFrame.module.css'
import { Button } from './Button'
import { ItemBoundary } from './ItemBoundary'
import { LiveStatus } from './LiveStatus'
import { ResultLine } from './ResultLine'
import { StatusMessage } from './StatusMessage'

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
}: {
  entry: AnyItemTypeEntry
  itemId: string
  content: unknown
  lang: Lang
  // The stored entry the page read with the lesson, if the item has one.
  stored: StoredAnswer | undefined
  // The `PUT` of the answer with its body.
  send: (itemId: string, body: unknown) => Promise<unknown>
  // The answers read again after a 200.
  reread: () => Promise<StoredAnswer[]>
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
    const now = document.activeElement
    const free =
      now === null ||
      now === document.body ||
      form.current?.contains(now) === true
    if (!free) return
    const before = focusAtSend.current
    const target =
      before instanceof HTMLElement &&
      before.isConnected &&
      !(before as HTMLInputElement).disabled
        ? before
        : sendButton.current
    target?.focus()
  }, [restore])

  // The one place a failed send is handled; the error paths of task 4.2 plug in here. For now
  // the typed answer stays and the frame ends busy.
  const handleFailure = useCallback((failure: unknown) => {
    void failure
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    inFlight.current = true
    const active = document.activeElement
    focusAtSend.current =
      active && form.current?.contains(active) ? active : null
    setStatus('')
    setBusy(true)
    try {
      await send(
        itemId,
        entry.answerBody ? entry.answerBody(value) : { answer: value },
      )
      const answers = await reread()
      if (!mounted.current) return
      const fresh = answers.find((answer) => answer.itemId === itemId)
      setShown(fresh)
      if (fresh && ['correct', 'wrong', 'unchecked'].includes(fresh.result)) {
        setStatus(t(`studentLesson.result.${fresh.result}`))
      }
    } catch (failure) {
      if (mounted.current) handleFailure(failure)
    } finally {
      inFlight.current = false
      if (mounted.current) {
        setBusy(false)
        setRestore((count) => count + 1)
      }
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
        disabled={busy}
      />
      <div className={styles.send}>
        <Button
          type="submit"
          ref={sendButton}
          busy={busy}
          busyLabel={t('studentLesson.sending')}
        >
          {t('studentLesson.send')}
        </Button>
      </div>
      <LiveStatus message={status} />
      {shown ? (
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
