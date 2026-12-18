import {
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { Button } from '../../ui/Button'
import { Choice } from '../../ui/Choice'
import { FieldErrors } from '../../ui/FieldErrors'
import { IconButton } from '../../ui/IconButton'
import { InfoIcon } from '../../ui/icons'
import { LiveStatus } from '../../ui/LiveStatus'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import { isBlank } from '../isBlank'
import type { EditorProps } from '../registry'
import {
  MAX_OPTION_LENGTH,
  MAX_OPTIONS,
  MAX_QUESTION_LENGTH,
  MAX_QUESTIONS,
  MIN_OPTIONS,
  MIN_QUESTIONS,
} from './limits'
import {
  testErrors,
  testMessages,
  type Message,
  type Option,
  type Question,
} from './messages'
import { RemoveQuestionDialog } from './RemoveQuestionDialog'
import styles from './Editor.module.css'

export type TestPayload = { questions: unknown }

// The ids of the questions and the options: a counter, never sent and never in the DOM as data.
// Module-level, so a resync during the render can make new ones.
let lastId = 0
const newId = () => (lastId += 1)

type PlainOption = { text: string; correct: boolean }
type PlainQuestion = { text: string; multiple: boolean; options: PlainOption[] }

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

// The questions of a payload as the Editor reads them: a non-array gives none, a non-object
// question or option an empty one, a non-string text an empty text, and `multiple` and
// `correct` are true only for `true` (an absent key is false).
function plainFrom(payload: TestPayload | null | undefined): PlainQuestion[] {
  const questions = payload?.questions
  if (!Array.isArray(questions)) return []
  return questions.map((question) => {
    const { text, multiple, options } = objectOf(question)
    return {
      text: typeof text === 'string' ? text : '',
      multiple: multiple === true,
      options: Array.isArray(options)
        ? options.map((option) => {
            const { text: optionText, correct } = objectOf(option)
            return {
              text: typeof optionText === 'string' ? optionText : '',
              correct: correct === true,
            }
          })
        : [],
    }
  })
}

// The questions of some plain ones; a position that `before` already has keeps its id, and so
// does an option by its position inside its question, so a payload that only changes texts
// leaves the inputs mounted and the focus where it is (R1-S13).
const withIds = (
  plain: PlainQuestion[],
  before: readonly Question[] = [],
): Question[] =>
  plain.map((question, at) => ({
    id: before[at]?.id ?? newId(),
    ...question,
    options: question.options.map((option, index) => ({
      id: before[at]?.options[index]?.id ?? newId(),
      ...option,
    })),
  }))

const plainOf = (questions: readonly Question[]): PlainQuestion[] =>
  questions.map(({ text, multiple, options }) => ({
    text,
    multiple,
    options: options.map((option) => ({
      text: option.text,
      correct: option.correct,
    })),
  }))

const blankOption = (): Option => ({ id: newId(), text: '', correct: false })

// The kind of a question's marks (R1-S6): checkboxes when `multiple` or two or more options are
// marked (only a corrupt stored payload has the second case), radios otherwise.
const markedCount = (question: Question) =>
  question.options.filter((option) => option.correct).length
const hasCheckboxes = (question: Question) =>
  question.multiple || markedCount(question) >= 2

// The control that takes the focus after the next render, by part and id.
const key = (part: string, id: number) => `${part}:${id}`

// The test Editor: 1 to 25 questions of a text, the checkbox "Several answers are correct" and
// 2 to 10 options of a mark, a text and "Remove option" (web-item-test R1). It holds the
// questions and options itself, each with a local id, and emits `{questions}` on each change,
// never on mount; they are re-derived from the payload only when the payload no longer matches
// them (Discard, "Load saved version"), so the caret and the focus stay (R1-S13). The
// registered check validates the payload Save would send; the messages are built once, when the
// errors arrive, from the snapshot of the Save press and kept by id at both levels (R2).
export function TestEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<TestPayload>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const hintId = `${base}-hint`
  const listId = `${base}-list`
  const [rows, setRows] = useState(() => withIds(plainFrom(payload)))
  // The questions whose "only the first marked option stays marked" notice shows, and the text
  // of the hidden status that says it once.
  const [kept, setKept] = useState<ReadonlySet<number>>(() => new Set())
  const [status, setStatus] = useState('')
  const [removing, setRemoving] = useState<{
    id: number
    opener: HTMLElement | null
  } | null>(null)
  // Resync during the render, as React advises for state derived from a prop: the questions are
  // compared with the payload as they would read it, so a stored payload of another shape (a
  // null question, an absent `multiple`) settles on its own rows and does not loop.
  const derived = plainFrom(payload)
  if (!jsonEqual(derived, plainOf(rows))) {
    setRows(withIds(derived, rows))
    if (kept.size > 0) setKept(new Set())
    if (status !== '') setStatus('')
    // ids are reused by position, so a dialog opened over the old rows must not outlive them
    if (removing !== null) setRemoving(null)
  }

  const latest = useRef(rows)
  const snapshot = useRef<readonly Question[] | undefined>(undefined)
  useEffect(() => {
    latest.current = rows
  })
  useEffect(() => {
    registerCheck(() => {
      snapshot.current = latest.current
      // a new Save: the notice of an earlier change goes, and the status is reset with it
      setKept((before) => (before.size === 0 ? before : new Set()))
      setStatus('')
      return testErrors(latest.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])

  // The controls by part and id, and the one that takes the focus after the next render (Add,
  // Remove, Up, Down, "Clear correct option").
  const controls = useRef(new Map<string, HTMLElement>())
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    focusNext.current = null
    controls.current.get(target)?.focus()
  })
  // Add focuses its new row in the commit that renders it: a passive effect can run after a
  // later flush has moved the page on (the Remove and Move focus stays passive, a closing
  // dialog hands focus back first).
  const focusAdded = useRef<string | null>(null)
  useLayoutEffect(() => {
    const target = focusAdded.current
    if (target === null) return
    focusAdded.current = null
    controls.current.get(target)?.focus()
  })
  // Where the focus goes when the "Remove question" dialog closes over an opener that is gone or
  // disabled (a resync shrank the list): the first question's text.
  const listRef = useRef<HTMLOListElement>(null)
  const fallbackFocus = useMemo(
    () => ({
      get current() {
        return listRef.current?.querySelector('textarea') ?? null
      },
    }),
    [],
  )
  const register = (name: string) => (element: HTMLElement | null) => {
    if (element === null) controls.current.delete(name)
    else controls.current.set(name, element)
  }

  const format = new Intl.NumberFormat(i18n.language)

  // Built once per set of errors (and UI language); a later edit changes nothing (R2-S10). A
  // code with no message of its own and none of `fieldErrors` shows nothing.
  const shown = useMemo(() => {
    const text = (message: Message | undefined) => {
      if (message === undefined || !i18n.exists(message.key)) return undefined
      const values = { ...message.values }
      for (const name of ['max', 'min']) {
        if (values[name] !== undefined) {
          values[name] = format.format(Number(values[name]))
        }
      }
      return t(message.key, values)
    }
    const each = (messages: Map<number, Message>) =>
      new Map(
        [...messages].flatMap(([id, message]) => {
          const shownText = text(message)
          return shownText === undefined ? [] : [[id, shownText] as const]
        }),
      )
    const all = (messages: readonly Message[]) =>
      messages.flatMap((message) => {
        const shownText = text(message)
        return shownText === undefined ? [] : [shownText]
      })
    if (Object.keys(errors).length === 0) {
      return {
        text: new Map<number, string>(),
        option: new Map<number, string>(),
        options: new Map<number, string[]>(),
        list: [] as string[],
      }
    }
    // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
    const placed = testMessages(errors, snapshot.current ?? latest.current)
    return {
      text: each(placed.text),
      option: each(placed.option),
      options: new Map(
        [...placed.options].map(([id, messages]) => [id, all(messages)]),
      ),
      list: all(placed.list),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors, i18n.language])

  function change(next: Question[], focus?: string) {
    focusNext.current = focus ?? null
    setRows(next)
    onChange({ questions: plainOf(next) })
  }

  function editQuestion(
    id: number,
    edit: (question: Question) => Question,
    focus?: string,
  ) {
    change(
      rows.map((question) => (question.id === id ? edit(question) : question)),
      focus,
    )
  }

  // The notice of a question goes with any change of its marks; the status is reset with it, so
  // the same notice later changes the node and is said again (R1-S8).
  function clearNotice(id: number) {
    if (!kept.has(id)) return
    const next = new Set(kept)
    next.delete(id)
    setKept(next)
    setStatus('')
  }

  // The same message twice in a row would change nothing in the region and stay silent: the
  // repeat takes a trailing no-break space, which the region reads as a change.
  const announce = (message: string) =>
    setStatus((before) => (before === message ? `${message}\u00a0` : message))

  function addQuestion() {
    const question: Question = {
      id: newId(),
      text: '',
      multiple: false,
      options: [blankOption(), blankOption()],
    }
    focusAdded.current = key('text', question.id)
    change([...rows, question])
  }

  function confirmRemove(id: number) {
    const at = rows.findIndex((question) => question.id === id)
    setRemoving(null)
    if (at < 0) return
    const next = rows.filter((question) => question.id !== id)
    clearNotice(id)
    // the question that took its place, else (the last one went) the one before it
    const target = next[at] ?? next[at - 1]
    change(next, target === undefined ? undefined : key('text', target.id))
  }

  // Up and Down: the same button of the moved question; a question that reaches the first
  // position gets the focus on its "Down" and one that reaches the last on its "Up", since the
  // button just pressed is now disabled (web-content-items R3-S8 and R3-S9).
  function move(index: number, by: -1 | 1, part: 'up' | 'down') {
    const at = index + by
    const next = [...rows]
    ;[next[index], next[at]] = [next[at], next[index]]
    const target = at === 0 ? 'down' : at === next.length - 1 ? 'up' : part
    change(next, key(target, rows[index].id))
  }

  function setMultiple(question: Question, on: boolean) {
    const marked = question.options.filter((option) => option.correct)
    if (on || marked.length < 2) {
      clearNotice(question.id)
      editQuestion(question.id, (each) => ({ ...each, multiple: on }))
      return
    }
    // Off with two or more marked: the first marked option in option order stays marked.
    const first = marked[0].id
    setKept(new Set(kept).add(question.id))
    announce(
      t('items.test.keptLive', {
        number: format.format(rows.indexOf(question) + 1),
      }),
    )
    editQuestion(question.id, (each) => ({
      ...each,
      multiple: false,
      options: each.options.map((option) => ({
        ...option,
        correct: option.id === first,
      })),
    }))
  }

  function mark(question: Question, option: Option, on: boolean) {
    clearNotice(question.id)
    const radios = !hasCheckboxes(question)
    editQuestion(question.id, (each) => ({
      ...each,
      options: each.options.map((other) =>
        other.id === option.id
          ? { ...other, correct: on }
          : radios
            ? { ...other, correct: false }
            : other,
      ),
    }))
  }

  function addOption(question: Question) {
    clearNotice(question.id)
    const option = blankOption()
    focusAdded.current = key('opt', option.id)
    editQuestion(question.id, (each) => ({
      ...each,
      options: [...each.options, option],
    }))
  }

  function removeOption(question: Question, index: number) {
    clearNotice(question.id)
    const options = question.options.filter((_, at) => at !== index)
    // the option that took its place, else (the last one went) the one before it
    const target = options[index] ?? options[index - 1]
    editQuestion(
      question.id,
      (each) => ({ ...each, options }),
      target === undefined ? undefined : key('opt', target.id),
    )
  }

  function clearCorrect(question: Question) {
    clearNotice(question.id)
    editQuestion(
      question.id,
      (each) => ({
        ...each,
        options: each.options.map((option) => ({ ...option, correct: false })),
      }),
      key('opt', question.options[0].id),
    )
  }

  const removingAt =
    removing === null
      ? -1
      : rows.findIndex((question) => question.id === removing.id)

  return (
    <fieldset className={styles.group} aria-describedby={hintId}>
      <legend className={styles.legend}>{t('items.test.label')}</legend>
      <div className={styles.body}>
        <p id={hintId} className={styles.hint}>
          {t('items.test.hint', {
            minQuestions: format.format(MIN_QUESTIONS),
            maxQuestions: format.format(MAX_QUESTIONS),
            minOptions: format.format(MIN_OPTIONS),
            maxOptions: format.format(MAX_OPTIONS),
            textLength: format.format(MAX_QUESTION_LENGTH),
            optionLength: format.format(MAX_OPTION_LENGTH),
          })}
        </p>
        <ol ref={listRef} className={styles.questions}>
          {rows.map((question, index) => {
            const number = format.format(index + 1)
            const heading = t('items.test.questionHeading', { number })
            const headingId = `${base}-h-${question.id}`
            const keptId = `${base}-kept-${question.id}`
            const noneId = `${base}-none-${question.id}`
            const optionsId = `${base}-opts-${question.id}`
            const checkboxes = hasCheckboxes(question)
            const noCorrect = markedCount(question) === 0
            return (
              <li key={question.id} className={styles.question}>
                <div
                  role="group"
                  aria-labelledby={headingId}
                  aria-describedby={noCorrect ? noneId : undefined}
                  className={styles.block}
                >
                  <div className={styles.head}>
                    <h3 id={headingId} className={styles.heading}>
                      {heading}
                    </h3>
                    <div className={styles.actions}>
                      <Button
                        variant="muted"
                        ref={register(key('up', question.id))}
                        ariaLabel={t('items.move.upFor', { title: heading })}
                        disabled={index === 0}
                        onClick={() => move(index, -1, 'up')}
                      >
                        {t('items.move.up')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('down', question.id))}
                        ariaLabel={t('items.move.downFor', { title: heading })}
                        disabled={index === rows.length - 1}
                        onClick={() => move(index, 1, 'down')}
                      >
                        {t('items.move.down')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('remove', question.id))}
                        ariaLabel={t('items.test.removeQuestionFor', {
                          number,
                        })}
                        disabled={rows.length <= MIN_QUESTIONS}
                        onClick={(event) =>
                          setRemoving({
                            id: question.id,
                            opener: event.currentTarget,
                          })
                        }
                      >
                        {t('items.test.removeQuestion')}
                      </Button>
                    </div>
                  </div>
                  <TextArea
                    flush
                    hideLabel
                    rows={2}
                    label={t('items.test.questionName', { number })}
                    value={question.text}
                    lang={lang}
                    textareaRef={register(key('text', question.id))}
                    error={shown.text.get(question.id)}
                    onChange={(value) =>
                      editQuestion(question.id, (each) => ({
                        ...each,
                        text: value,
                      }))
                    }
                  />
                  <div className={styles.multiple}>
                    <Choice
                      type="checkbox"
                      checked={question.multiple}
                      describedBy={kept.has(question.id) ? keptId : undefined}
                      onChange={(on) => setMultiple(question, on)}
                    >
                      {t('items.test.multiple')}
                    </Choice>
                    {kept.has(question.id) ? (
                      <p id={keptId} className={styles.note}>
                        <InfoIcon size="small" />
                        {t('items.test.kept')}
                      </p>
                    ) : null}
                  </div>
                  <div className={styles.options}>
                    <div className={styles.headings} aria-hidden="true">
                      <span className={styles.markHeading}>
                        {t('items.test.correctHeading')}
                      </span>
                      <span className={styles.textHeading}>
                        {t('items.test.optionHeading')}
                      </span>
                    </div>
                    <ul className={styles.rows}>
                      {question.options.map((option, at) => {
                        const optionNumber = format.format(at + 1)
                        const names = { question: number, number: optionNumber }
                        const optionName = t('items.test.optionName', names)
                        return (
                          <li key={option.id} className={styles.option}>
                            <Choice
                              type={checkboxes ? 'checkbox' : 'radio'}
                              name={
                                checkboxes
                                  ? undefined
                                  : `${base}-q${question.id}`
                              }
                              checked={option.correct}
                              ariaLabel={t('items.test.markName', names)}
                              onChange={(on) => mark(question, option, on)}
                            />
                            <TextInput
                              flush
                              label={optionName}
                              value={option.text}
                              lang={lang}
                              autoComplete="off"
                              inputRef={register(key('opt', option.id))}
                              error={shown.option.get(option.id)}
                              onChange={(value) =>
                                editQuestion(question.id, (each) => ({
                                  ...each,
                                  options: each.options.map((other) =>
                                    other.id === option.id
                                      ? { ...other, text: value }
                                      : other,
                                  ),
                                }))
                              }
                            />
                            <IconButton
                              icon="close"
                              compact
                              labelKey="items.test.removeOption"
                              labelContext={
                                isBlank(option.text) ? optionName : option.text
                              }
                              disabled={question.options.length <= MIN_OPTIONS}
                              onClick={() => removeOption(question, at)}
                            />
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                  <div className={styles.addRow}>
                    <div className={styles.buttons}>
                      <Button
                        variant="quiet"
                        icon="plus"
                        disabled={question.options.length >= MAX_OPTIONS}
                        onClick={() => addOption(question)}
                      >
                        {t('items.test.addOption')}
                      </Button>
                      {checkboxes ? null : (
                        <Button
                          variant="muted"
                          disabled={noCorrect}
                          onClick={() => clearCorrect(question)}
                        >
                          {t('items.test.clearCorrect')}
                        </Button>
                      )}
                    </div>
                    <span className={styles.counter}>
                      {t('items.test.optionCounter', {
                        count: format.format(question.options.length),
                        max: format.format(MAX_OPTIONS),
                      })}
                    </span>
                  </div>
                  <FieldErrors
                    id={optionsId}
                    messages={shown.options.get(question.id) ?? []}
                  />
                  {noCorrect ? (
                    <p id={noneId} className={styles.note}>
                      <InfoIcon size="small" />
                      {t('items.test.noCorrect')}
                    </p>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ol>
        <div className={styles.listEnd}>
          <div className={styles.addRow}>
            <Button
              variant="quiet"
              icon="plus"
              disabled={rows.length >= MAX_QUESTIONS}
              onClick={addQuestion}
            >
              {t('items.test.addQuestion')}
            </Button>
            <span className={styles.counter}>
              {t('items.test.questionCounter', {
                count: format.format(rows.length),
                max: format.format(MAX_QUESTIONS),
              })}
            </span>
          </div>
          <FieldErrors id={listId} messages={shown.list} />
          <LiveStatus message={status} />
        </div>
      </div>
      {removing !== null && removingAt >= 0 ? (
        <RemoveQuestionDialog
          number={format.format(removingAt + 1)}
          opener={removing.opener}
          fallbackFocus={fallbackFocus}
          onCancel={() => setRemoving(null)}
          onConfirm={() => confirmRemove(removing.id)}
        />
      ) : null}
    </fieldset>
  )
}
