import {
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { Item } from '../api/items'
import {
  entryFor,
  ItemTypesContext,
  typeNames,
  type AnyItemTypeEntry,
  type PayloadErrors,
} from '../items/registry'
import { Button } from './Button'
import { EditorFooter } from './EditorFooter'
import { icons } from './icons'
import { StatusMessage } from './StatusMessage'
import { TextInput } from './TextInput'
import styles from './EditorPane.module.css'

// The draft of the open item as the form edits it; the page keeps it (`pages/useItemDraft`).
// `setTitle` and `setPayload` belong to the item they were made for.
export type EditorDraft = {
  title: string
  payload: unknown
  unsaved: boolean
  setTitle: (title: string) => void
  setPayload: (payload: unknown) => void
}

// A failed Save of the open item as the form shows it (design.md decision 4, web-client R17):
// the i18n key of the message at the Title field, the codes per backend path `payload.<path>`
// for the type's Editor, and the i18n key of the footer banner. Keys, not texts, so a
// language switch translates them again.
export type SaveErrors = {
  title?: string
  payload: PayloadErrors
  banner?: string
}

// What the pane shows: the prompt (no item, an unknown id, an id kept while a part failed),
// "Loading…" while the id is unresolved and a part loads, or the item.
export type EditorView =
  | { kind: 'prompt' }
  | { kind: 'loading' }
  | {
      kind: 'item'
      item: Item
      partTitle: string
      position: number
      total: number
      // The content language: the course's target language, else its instruction language
      // (the UI language when the course request failed).
      lang: string
      draft: EditorDraft
      // A Save of this item is in flight: "Save" shows "Saving…" and "Discard" is disabled.
      saving?: boolean
      // The errors of this item's last Save; cleared when the next one starts.
      errors?: SaveErrors
    }

// The actions of the head: "Up" and "Down" move the item, "Delete" opens the page's dialog.
// The page reads the buttons through the refs to give focus (R3-S8, R3-S9, R3-S15). The
// form's: `onSave` is its submit, given the form (not called while the type's Editor is busy
// or a Save runs), `onDiscard` the footer's "Discard", given the pressed button, and
// `onErrorsUnshown` the report that the type's Editor marked no control invalid for the
// payload errors it was given (R7-S13).
export type EditorActions = {
  onMove?: (direction: 'up' | 'down') => void
  onDelete?: () => void
  onSave?: (form: HTMLFormElement) => void
  onDiscard?: (opener: HTMLButtonElement) => void
  onErrorsUnshown?: () => void
  registerUp?: (element: HTMLButtonElement | null) => void
  registerDown?: (element: HTMLButtonElement | null) => void
  registerDelete?: (element: HTMLButtonElement | null) => void
}

// The head of the open item: the type icon, the heading and the position line, then the
// word buttons in the visual order "Up", "Down", "Delete". They sit at the right on the
// title's baseline when the column has room for the identity block's minimum, else they
// wrap under it (EH1, EH2). On phones "Delete" is at the right of the title's first line and
// "Up" and "Down" are on the line below, in that order in the DOM too (EV1, EV2).
function EditorHead({
  item,
  partTitle,
  position,
  total,
  actions,
  phone,
  headingRef,
}: {
  item: Item
  partTitle: string
  position: number
  total: number
  actions: EditorActions
  phone: boolean
  headingRef?: Ref<HTMLHeadingElement>
}) {
  const { t } = useTranslation()
  const entry = entryFor(item.type, use(ItemTypesContext))
  const Icon = entry ? icons[entry.icon] : null
  const heading = item.title?.trim() ? item.title : t(typeNames(entry).full)
  const upButton = (
    <Button
      ref={(element) => actions.registerUp?.(element)}
      variant="muted"
      disabled={position <= 1}
      ariaLabel={t('items.move.upFor', { title: heading })}
      onClick={() => actions.onMove?.('up')}
    >
      {t('items.move.up')}
    </Button>
  )
  const downButton = (
    <Button
      ref={(element) => actions.registerDown?.(element)}
      variant="muted"
      disabled={position >= total}
      ariaLabel={t('items.move.downFor', { title: heading })}
      onClick={() => actions.onMove?.('down')}
    >
      {t('items.move.down')}
    </Button>
  )
  const deleteButton = (
    <Button
      ref={(element) => actions.registerDelete?.(element)}
      variant="muted"
      ariaLabel={t('items.delete.actionFor', { title: heading })}
      onClick={() => actions.onDelete?.()}
    >
      {t('items.delete.action')}
    </Button>
  )
  return (
    <div className={styles.head}>
      <div className={styles.identity}>
        <span className={styles.icon} aria-hidden="true">
          {Icon ? <Icon /> : null}
        </span>
        <div className={styles.titles}>
          <h2 tabIndex={-1} ref={headingRef} className={styles.title}>
            {heading}
          </h2>
          <p className={styles.position}>
            {t('items.editor.position', {
              position,
              total,
              part: partTitle,
            })}
          </p>
        </div>
      </div>
      {phone ? (
        <>
          {deleteButton}
          <div className={styles.moves}>
            {upButton}
            {downButton}
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          {upButton}
          {downButton}
          {deleteButton}
        </div>
      )}
    </div>
  )
}

// No error at any payload path.
const NO_ERRORS: PayloadErrors = Object.freeze({})

// The form of an item of a registered type: the Title field, the type's Editor and the
// footer. It is mounted per item (keyed by its id), so the Editor's busy state belongs to one
// mounted Editor of one item: it starts "not busy" for another item and after a remount (the
// window crossing 64rem), and the `onChange` and `onBusy` calls of an Editor that has
// unmounted are ignored (design.md decision 1).
//
// A failed Save (design.md decision 4): the Title field shows its message, the Editor gets the
// payload errors, and once they have rendered focus goes to the first control marked invalid
// in document order (web-client R17); when the Editor marked none, the page is told so and
// shows the banner instead, focus going back to "Save" by the page's restore (R7-S13). The
// banner sits at the top of the footer from 64rem and in the flow directly above it below
// 64rem (`phone`), and is scrolled into view when it appears (design.md decision 9).
function ItemForm({
  entry,
  draft,
  lang,
  saving,
  errors,
  phone,
  actions,
  titleRef,
}: {
  entry: AnyItemTypeEntry
  draft: EditorDraft
  lang: string
  saving: boolean
  errors?: SaveErrors
  phone: boolean
  actions: EditorActions
  titleRef?: Ref<HTMLInputElement>
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  // The draft and the actions as last rendered, so the Editor's callbacks keep one identity
  // and the error effect reads the page's current report function.
  const latest = useRef(draft)
  const latestActions = useRef(actions)
  useLayoutEffect(() => {
    latest.current = draft
    latestActions.current = actions
  })
  const form = useRef<HTMLFormElement>(null)
  // The errors this form has acted on: those present when it mounted (a remount when the
  // window crosses 64rem moves no focus), then each new set once.
  const handled = useRef(errors)
  useEffect(() => {
    if (errors === handled.current) return
    const previous = handled.current
    handled.current = errors
    const element = form.current
    if (!errors || !element) return
    if (errors.banner !== undefined) {
      // A banner that has just appeared is brought into view (the focus stays where the page
      // puts it, on "Save").
      if (previous?.banner === undefined) {
        element
          .querySelector('[role="alert"]')
          ?.scrollIntoView?.({ block: 'nearest' })
      }
      return
    }
    const invalid = element.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (!invalid) {
      latestActions.current.onErrorsUnshown?.()
      return
    }
    // Focus moves only from the page body or from a control of this form (the pressed "Save",
    // or the field Enter was pressed in), never out of a dialog or another region the teacher
    // moved to meanwhile.
    const active = document.activeElement
    if (
      active === null ||
      active === document.body ||
      element.contains(active)
    ) {
      invalid.focus()
    }
  }, [errors])
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const onChange = useCallback((payload: unknown) => {
    if (mounted.current) latest.current.setPayload(payload)
  }, [])
  const onBusy = useCallback((next: boolean) => {
    if (mounted.current) setBusy(next)
  }, [])
  const Editor = entry.Editor
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!busy && !saving) actions.onSave?.(event.currentTarget)
      }}
    >
      <TextInput
        label={t('items.editor.titleLabel')}
        value={draft.title}
        lang={lang}
        onChange={draft.setTitle}
        inputRef={titleRef}
        error={errors?.title === undefined ? undefined : t(errors.title)}
      />
      <Editor
        payload={draft.payload}
        onChange={onChange}
        errors={errors?.payload ?? NO_ERRORS}
        lang={lang}
        onBusy={onBusy}
      />
      <EditorFooter
        unsaved={draft.unsaved}
        editorBusy={busy}
        saving={saving}
        onDiscard={actions.onDiscard}
        banner={
          errors?.banner === undefined ? undefined : (
            <StatusMessage tone="danger">{t(errors.banner)}</StatusMessage>
          )
        }
        bannerInFlow={phone}
      />
    </form>
  )
}

// The third pane of the lesson page, from 64rem, and the phone editor view. One column at most
// `--reading-width` wide, start-aligned: the head, then for a registered type the form (the
// Title field, the type's Editor and the footer). A type with no registry entry ("Other")
// shows the head alone (M8).
export function EditorPane({
  view,
  actions = {},
  phone = false,
  headingRef,
  titleRef,
  notice,
}: {
  view: EditorView
  actions?: EditorActions
  // The phone editor view (below 64rem): no pane chrome, the head of EV1 and EV2.
  phone?: boolean
  headingRef?: Ref<HTMLHeadingElement>
  // The Title input of a registered type's form, a focus target (R2-S14, R8-S12).
  titleRef?: Ref<HTMLInputElement>
  // An alert directly under the head, `--space-inline` below it (a failed move, M4).
  notice?: ReactNode
}) {
  const { t } = useTranslation()
  const types = use(ItemTypesContext)
  const entry =
    view.kind === 'item' ? entryFor(view.item.type, types) : undefined
  return (
    <section
      aria-label={t('items.editor.label')}
      className={phone ? styles.view : styles.pane}
    >
      {view.kind === 'prompt' ? (
        <p className={styles.muted}>{t('items.editor.empty')}</p>
      ) : view.kind === 'loading' ? (
        <p className={styles.muted}>{t('ui.loading')}</p>
      ) : (
        <div className={styles.column}>
          <div className={styles.headBlock}>
            <EditorHead
              item={view.item}
              partTitle={view.partTitle}
              position={view.position}
              total={view.total}
              actions={actions}
              phone={phone}
              headingRef={headingRef}
            />
            {notice}
          </div>
          {entry ? (
            <ItemForm
              key={view.item.id}
              entry={entry}
              draft={view.draft}
              lang={view.lang}
              saving={view.saving ?? false}
              errors={view.errors}
              phone={phone}
              actions={actions}
              titleRef={titleRef}
            />
          ) : null}
        </div>
      )}
    </section>
  )
}
