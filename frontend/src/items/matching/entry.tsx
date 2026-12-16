import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LiveStatus } from '../../ui/LiveStatus'
import { catalogueRowOf } from '../catalogue'
import { PlainText } from '../PlainText'
import type { ItemTypeEntry, Lang, ViewProps } from '../registry'
import { firstLine } from '../text'
import { MatchingEditor, type MatchingPayload } from './Editor'
import { isBlank } from './messages'
import { shuffledRights } from './shuffle'
import styles from './entry.module.css'

// The content of a matching item for a student: the left items in the stored order and the
// right items shuffled, with no sign of which belongs to which (web-item-matching R3-S5; the
// mirror of item-matching's student shape).
export type MatchingContent = { left: string[]; right: string[] }

type Pair = { left: string; right: string }

// The complete pairs of a payload, as the student gets them: a pair that is not an object, has
// a side that is not a text or a blank one, or repeats an earlier left or right is left out, so
// the View never holds two equal values on one side (D16). Total over `null` and unknown data.
function completePairs(payload: unknown): Pair[] {
  const pairs =
    typeof payload === 'object' && payload !== null
      ? (payload as { pairs?: unknown }).pairs
      : undefined
  if (!Array.isArray(pairs)) return []
  const lefts = new Set<string>()
  const rights = new Set<string>()
  const kept: Pair[] = []
  for (const pair of pairs) {
    if (typeof pair !== 'object' || pair === null) continue
    const { left, right } = pair as { left?: unknown; right?: unknown }
    if (typeof left !== 'string' || typeof right !== 'string') continue
    if (isBlank(left) || isBlank(right)) continue
    if (lefts.has(left) || rights.has(right)) continue
    lefts.add(left)
    rights.add(right)
    kept.push({ left, right })
  }
  return kept
}

// `{left, right}`: the lefts in the stored order and the rights shuffled by the texts alone
// (the same texts give the same order), rotated by one position when the shuffle equals the
// stored order of the rights, so a student never gets the pairs in line (D8, R3-S5).
function project(payload: MatchingPayload | null): MatchingContent {
  const kept = completePairs(payload)
  const left = kept.map((pair) => pair.left)
  const stored = kept.map((pair) => pair.right)
  let right = shuffledRights(left, stored)
  if (right.length > 1 && right.every((value, at) => value === stored[at])) {
    right = [...right.slice(1), right[0]]
  }
  return { left, right }
}

// The row's text: the first pair that is an object as "left - right" (an ASCII hyphen), each
// side as its first non-blank line; the one non-blank side alone; empty for nothing. Never
// throws, never clamps (D14, R4-S3).
function outlineText(payload: MatchingPayload | null): string {
  const pairs =
    typeof payload === 'object' && payload !== null
      ? (payload as { pairs?: unknown }).pairs
      : undefined
  if (!Array.isArray(pairs)) return ''
  const first = pairs.find(
    (pair) => typeof pair === 'object' && pair !== null,
  ) as { left?: unknown; right?: unknown } | undefined
  if (!first) return ''
  const side = (value: unknown) =>
    typeof value === 'string' ? firstLine(value) : ''
  return [side(first.left), side(first.right)]
    .filter((text) => text !== '')
    .join(' - ')
}

// A pair made in the View: the index of the left item, the value of the right one and its
// number.
type Made = { left: number; right: string; number: number }
// The pick that waits for its match: a left item by its index, a right item by its value.
type Pending =
  { side: 'left'; index: number } | { side: 'right'; value: string }

const textsOf = (list: unknown): string[] =>
  Array.isArray(list)
    ? list.filter((item): item is string => typeof item === 'string')
    : []

// The lowest positive integer no pair uses.
function freeNumber(made: readonly Made[]): number {
  let number = 1
  while (made.some((pair) => pair.number === number)) number += 1
  return number
}

function Item({
  text,
  lang,
  number,
  pressed,
  onPress,
}: {
  text: string
  lang: Lang
  // The formatted pair number of a paired item.
  number?: string
  pressed: boolean
  onPress: () => void
}) {
  const { t } = useTranslation()
  return (
    <li>
      <button
        type="button"
        className={styles.item}
        aria-pressed={number === undefined ? pressed : undefined}
        aria-label={
          number === undefined
            ? undefined
            : `${text}${t('items.matching.view.pairSuffix', { number })}`
        }
        onClick={onPress}
      >
        {number === undefined ? null : (
          <span className={styles.badge} aria-hidden="true">
            {number}
          </span>
        )}
        <span className={styles.label}>
          <PlainText text={text} lang={lang || undefined} />
        </span>
      </button>
    </li>
  )
}

// The View of a matching item (web-item-matching R3): two lists of native buttons, select an
// item and then its match, a press on a paired item undoes its pair. The state is local, by
// the left item's index and the right item's value, and nothing is sent: it has no controlled
// mode until the answer issue (#532), so it ignores `answer`, `onAnswer`, `disabled` and
// `errors`. A pick or a pair whose item is no longer in the content is dropped (the preview
// follows the typing). One hidden polite status announces the pick, the pair and the undo;
// the instruction line is static, so the lists never move.
function MatchingView({ content, lang }: ViewProps<MatchingContent, unknown>) {
  const { t, i18n } = useTranslation()
  const headingId = useId()
  const left = textsOf(content?.left)
  const right = textsOf(content?.right)
  const [made, setMade] = useState<readonly Made[]>([])
  const [pending, setPending] = useState<Pending | null>(null)
  const [status, setStatus] = useState('')
  // The same message twice in a row would change nothing in the region and stay silent (a pick,
  // a deselect, the same pick): the repeat takes a trailing no-break space, which the region
  // reads as a change and a screen reader says the text again.
  const announce = (message: string) =>
    setStatus((before) => (before === message ? `${message}\u00a0` : message))

  // State derived from props is settled during the render, as React advises: what the content
  // no longer holds is dropped at once.
  const live = made.filter(
    (pair) => pair.left < left.length && right.includes(pair.right),
  )
  if (live.length !== made.length) setMade(live)
  const waiting =
    pending === null
      ? null
      : pending.side === 'left'
        ? pending.index < left.length
          ? pending
          : null
        : right.includes(pending.value)
          ? pending
          : null
  if (waiting !== pending) setPending(waiting)

  if (left.length === 0 && right.length === 0) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  const format = new Intl.NumberFormat(i18n.language)
  const select = (pick: Pending, text: string) => {
    setPending(pick)
    announce(t('items.matching.view.selected', { text }))
  }
  const undo = (pair: Made) => {
    setMade(live.filter((other) => other !== pair))
    announce(
      t('items.matching.view.unpaired', { number: format.format(pair.number) }),
    )
  }
  const join = (leftIndex: number, rightValue: string) => {
    const number = freeNumber(live)
    setMade([...live, { left: leftIndex, right: rightValue, number }])
    setPending(null)
    const paired = t('items.matching.view.paired', {
      number: format.format(number),
      left: left[leftIndex],
      right: rightValue,
    })
    announce(
      live.length + 1 === left.length
        ? `${paired} ${t('items.matching.view.allPaired')}`
        : paired,
    )
  }

  const pressLeft = (index: number) => {
    const own = live.find((pair) => pair.left === index)
    if (own) return undo(own)
    if (waiting?.side === 'right') return join(index, waiting.value)
    if (waiting?.side === 'left' && waiting.index === index) {
      return setPending(null)
    }
    select({ side: 'left', index }, left[index])
  }
  const pressRight = (value: string) => {
    const own = live.find((pair) => pair.right === value)
    if (own) return undo(own)
    if (waiting?.side === 'left') return join(waiting.index, value)
    if (waiting?.side === 'right' && waiting.value === value) {
      return setPending(null)
    }
    select({ side: 'right', value }, value)
  }

  return (
    <div className={styles.view}>
      <p className={styles.hint}>{t('items.matching.view.hint')}</p>
      <div className={styles.lists}>
        <div className={styles.list}>
          <h4 id={`${headingId}-left`} className={styles.heading}>
            {t('items.matching.view.itemsHeading')}
          </h4>
          <ul className={styles.items} aria-labelledby={`${headingId}-left`}>
            {left.map((text, index) => {
              const own = live.find((pair) => pair.left === index)
              return (
                <Item
                  key={index}
                  text={text}
                  lang={lang}
                  number={own ? format.format(own.number) : undefined}
                  pressed={waiting?.side === 'left' && waiting.index === index}
                  onPress={() => pressLeft(index)}
                />
              )
            })}
          </ul>
        </div>
        <div className={styles.list}>
          <h4 id={`${headingId}-right`} className={styles.heading}>
            {t('items.matching.view.matchesHeading')}
          </h4>
          <ul className={styles.items} aria-labelledby={`${headingId}-right`}>
            {right.map((text, index) => {
              const own = live.find((pair) => pair.right === text)
              return (
                <Item
                  key={`${index}-${text}`}
                  text={text}
                  lang={lang}
                  number={own ? format.format(own.number) : undefined}
                  pressed={waiting?.side === 'right' && waiting.value === text}
                  onPress={() => pressRight(text)}
                />
              )
            })}
          </ul>
        </div>
      </div>
      <LiveStatus message={status} />
    </div>
  )
}

const MATCHING = catalogueRowOf('matching')

export const matchingEntry: ItemTypeEntry<
  MatchingPayload,
  MatchingContent,
  unknown
> = {
  code: MATCHING.code,
  names: MATCHING.names,
  icon: MATCHING.icon,
  // No valid payload exists before two pairs are written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({
    pairs: [
      { left: '', right: '' },
      { left: '', right: '' },
    ],
  }),
  outlineText,
  Editor: MatchingEditor,
  project,
  View: MatchingView,
}
