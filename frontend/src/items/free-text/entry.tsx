import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '../../i18n'
import { Content } from '../../ui/Content'
import { LiveStatus } from '../../ui/LiveStatus'
import { TextArea } from '../../ui/TextArea'
import { catalogueRowOf } from '../catalogue'
import { isBlank } from '../isBlank'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { firstLine } from '../text'
import { FreeTextEditor, type FreeTextPayload } from './Editor'
import { MAX_LIMIT, MIN_LIMIT } from './limits'
import styles from './entry.module.css'

// The content of a free-text item for a student: the prompt and the limits that are usable
// (the backend's own shape, item-free-text R1).
export type FreeTextContent = {
  prompt: string
  minLength?: number
  maxLength?: number
}

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

// A limit a student can use: a JSON integer from 1 to 10,000; anything else is no limit.
const limitOf = (value: unknown): number | undefined =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= MIN_LIMIT &&
  value <= MAX_LIMIT
    ? value
    : undefined

const promptOf = (value: unknown): string =>
  typeof value === 'string' ? value : ''

// `{prompt, minLength?, maxLength?}`: total over `null` and unknown payloads (a non-string
// prompt is ""); a limit is present only when it is a usable integer, both kept as they are
// when the minimum is above the maximum (the View ignores that minimum, D16).
function project(payload: FreeTextPayload | null): FreeTextContent {
  const fields = objectOf(payload)
  const minLength = limitOf(fields.minLength)
  const maxLength = limitOf(fields.maxLength)
  return {
    prompt: promptOf(fields.prompt),
    ...(minLength === undefined ? {} : { minLength }),
    ...(maxLength === undefined ? {} : { maxLength }),
  }
}

// The row's text: the first non-blank line of the prompt as written; empty for a blank or
// non-string prompt. Never throws, never clamps (R4-S3).
const outlineText = (payload: FreeTextPayload | null): string =>
  firstLine(promptOf(objectOf(payload).prompt))

type Limits = { min?: number; max: number; stored: boolean }
type State = 'below' | 'within' | 'over'

// The limits the counter reads: the maximum is the stored one or 10,000 when none is stored
// (the backend caps an answer there); a minimum above that maximum is ignored (D16).
function limitsOf(content: unknown): Limits {
  const fields = objectOf(content)
  const stored = limitOf(fields.maxLength)
  const max = stored ?? MAX_LIMIT
  const min = limitOf(fields.minLength)
  return {
    min: min !== undefined && min <= max ? min : undefined,
    max,
    stored: stored !== undefined,
  }
}

function stateOf(count: number, { min, max }: Limits): State {
  if (count > max) return 'over'
  return min !== undefined && count < min ? 'below' : 'within'
}

const STATUS_KEY: Record<State, string> = {
  below: 'items.freeText.status.short',
  within: 'items.freeText.status.ok',
  over: 'items.freeText.status.over',
}

// The View of a free-text item (web-item-free-text R3): the prompt through `Content`, then a
// six-row text area named "Your answer" whose description is the counter. The text is local
// and kept as typed; nothing is sent. It has no controlled mode until the answer issue
// (#535), so it ignores `answer`, `onAnswer`, `disabled` and `errors`. The count is the
// UTF-16 length like the backend's; the limits are soft (no `maxLength`). One always-rendered
// status speaks only when typing changes the state: the previous state is the one the old
// text had under the current limits, so a change of limits alone writes nothing (D8, D17).
function FreeTextView({ content, lang }: ViewProps<FreeTextContent, unknown>) {
  const { t, i18n } = useTranslation()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const prompt = promptOf(objectOf(content).prompt)
  const limits = limitsOf(content)
  // A message that equals the text the region already holds (possible after a silent change
  // of limits) is not a change for assistive technology: the region is emptied first and the
  // message is written in a later commit, by the effect below.
  const [queued, setQueued] = useState<string | null>(null)
  useEffect(() => {
    if (queued === null) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the write must be a later commit than the emptying
    setStatus(queued)
    setQueued(null)
  }, [queued])

  if (isBlank(prompt)) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  const count = text.length
  const state = stateOf(count, limits)
  const counter = (() => {
    if (state === 'over') {
      return t('items.freeText.counter.over', {
        n: count,
        max: limits.max,
        over: count - limits.max,
      })
    }
    if (limits.stored) {
      return limits.min === undefined
        ? t('items.freeText.counter.max', { n: count, max: limits.max })
        : t('items.freeText.counter.both', {
            n: count,
            max: limits.max,
            min: limits.min,
          })
    }
    return limits.min === undefined
      ? t('items.freeText.counter.none', { count })
      : t('items.freeText.counter.min', { count, min: limits.min })
  })()

  const type = (next: string) => {
    const after = stateOf(next.length, limits)
    if (after !== stateOf(count, limits)) {
      const message = t(STATUS_KEY[after])
      if (message === status) {
        setStatus('')
        setQueued(message)
      } else {
        setStatus(message)
      }
    }
    setText(next)
  }

  return (
    <div className={styles.view}>
      <Content text={prompt} lang={lang} headingLevel={4} />
      <TextArea
        label={t('items.freeText.view.answerLabel')}
        hideLabel
        flush
        rows={6}
        lang={lang || undefined}
        value={text}
        onChange={type}
        limits={state === 'over' ? undefined : counter}
        error={state === 'over' ? counter : undefined}
      />
      <LiveStatus message={status} />
    </div>
  )
}

const FREE_TEXT = catalogueRowOf('free-text')

export const freeTextEntry: ItemTypeEntry<FreeTextPayload, FreeTextContent> = {
  code: FREE_TEXT.code,
  names: FREE_TEXT.names,
  icon: FREE_TEXT.icon,
  // The starting prompt is in the UI language whatever the content language is (D3); a new
  // object on each call.
  initialPayload: () => ({ prompt: i18n.t('items.placeholder.free-text') }),
  outlineText,
  Editor: FreeTextEditor,
  project,
  View: FreeTextView,
}
