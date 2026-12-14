import { useEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { ApiError } from '../api/client'

export type FieldSpec<K extends string> = {
  key: K
  // The field name the backend uses in `fieldErrors`.
  backend: string
  ref: RefObject<HTMLElement | null>
}

// Codes with a default message; any code can be overridden through `messages`, and one field's
// code through the key `<backend field>:<code>`.
const DEFAULT_MESSAGE_KEYS: Record<string, string> = {
  REQUIRED: 'fieldErrors.REQUIRED',
  TOO_SHORT: 'fieldErrors.TOO_SHORT',
  TOO_LONG: 'fieldErrors.TOO_LONG',
  INVALID_FORMAT: 'fieldErrors.INVALID_FORMAT',
  INVALID_TYPE: 'fieldErrors.INVALID_TYPE',
  EMAIL_TAKEN: 'errors.EMAIL_TAKEN',
  TITLE_TAKEN: 'courses.errors.titleTaken',
  UNSUPPORTED_COURSE_LANGUAGE: 'courses.errors.languageUnsupported',
}

// `fields` is in the form's top-to-bottom order.
export function useFieldErrors<K extends string>(
  fields: FieldSpec<K>[],
  messages?: Partial<Record<string, string>>,
) {
  const { t } = useTranslation()
  const [errors, setErrors] = useState<Partial<Record<K, string>>>({})
  // The focus requested by the last successful `place`. `active` is the element that
  // had the focus at that moment (usually the submit button). A ref, because only the
  // effect reads it; `place` also sets `errors`, which renders the form.
  const pendingFocus = useRef<{ key: K; active: Element | null } | null>(null)
  // The element that had the focus when the submit started, recorded by `clearAll`
  // (every form calls it first, before awaiting the request). `undefined` when
  // `clearAll` has not been called since the last `place`: then `place` falls back to
  // the element focused at that moment.
  const submitActive = useRef<Element | null | undefined>(undefined)
  // The focus restore after a request ends (web-profile R5), opt-in: only a form that
  // calls `rememberFocus` and `endRequest` gets it. `target` is the control to return
  // to, `submit` the form's submit button, `ended` says the request is over.
  const restore = useRef<{
    target: HTMLElement | null
    submit: HTMLElement | null
    // What had the focus when the request started: WebKit gives a clicked button no focus,
    // so it can be the page body or a focusable region such as `main`, not the button.
    started: Element | null
    ended: boolean
  } | null>(null)

  // Runs when no field focus is pending, so a field error (R17) always wins: `place`
  // drops the restore, whatever the order of the effects. Waits while the control is
  // disabled (the fields are enabled again once the request has ended); gives up when it
  // is no longer on the page; leaves the focus where the user moved it meanwhile.
  function restoreFocus() {
    const pending = restore.current
    if (pending === null || !pending.ended) {
      return
    }
    const element = pending.target
    if (!element?.isConnected) {
      restore.current = null
      return
    }
    if (element.matches(':disabled')) {
      return
    }
    restore.current = null
    const active = document.activeElement
    if (
      active === null ||
      active === document.body ||
      active === element ||
      active === pending.started
    ) {
      element.focus()
    }
  }

  // Runs after every render while a focus is pending. Inputs are disabled while a
  // request runs and `focus()` does nothing on them, so wait for an enabled one. Drop
  // the request when there is nothing to focus (no element), and do not take the focus
  // from an element the user moved it to meanwhile: only move it when it is on the page
  // body or still on the element that had it when the submit started.
  useEffect(() => {
    const pending = pendingFocus.current
    if (pending === null) {
      restoreFocus()
      return
    }
    const element = fields.find((field) => field.key === pending.key)?.ref
      .current
    if (!element) {
      pendingFocus.current = null
      return
    }
    if (element.matches(':disabled')) {
      return
    }
    pendingFocus.current = null
    const active = document.activeElement
    if (
      active === null ||
      active === document.body ||
      active === pending.active
    ) {
      element.focus()
    }
  })

  function messageFor(field: string, code: string): string | undefined {
    const override = messages?.[`${field}:${code}`] ?? messages?.[code]
    if (override) {
      return override
    }
    const key = DEFAULT_MESSAGE_KEYS[code]
    return key ? t(key) : undefined
  }

  // A call that returns false keeps the errors already shown (clear them with
  // `clearAll` first) but cancels any pending focus.
  function place(error: ApiError): boolean {
    pendingFocus.current = null
    if (error.fieldErrors.length === 0) {
      return false
    }
    const placed: Partial<Record<K, string>> = {}
    for (const entry of error.fieldErrors) {
      const field = fields.find(
        (candidate) => candidate.backend === entry.field,
      )
      const message = messageFor(entry.field, entry.code)
      if (!field || !message) {
        return false
      }
      if (placed[field.key] === undefined) {
        placed[field.key] = message
      }
    }
    const first = fields.find((field) => placed[field.key] !== undefined)
    const active =
      submitActive.current === undefined
        ? document.activeElement
        : submitActive.current
    submitActive.current = undefined
    pendingFocus.current = first ? { key: first.key, active } : null
    if (first && restore.current) {
      restore.current = null
    }
    setErrors(placed)
    return true
  }

  // Shows errors found by the form itself, all at once, and focuses the first field,
  // or `focus` when the form knows better (a field whose message is a hint, not an error).
  function show(shown: Partial<Record<K, string>>, focus?: K) {
    const first = fields.find(
      (field) =>
        field.key === focus ||
        (focus === undefined && shown[field.key] !== undefined),
    )
    const active =
      submitActive.current === undefined
        ? document.activeElement
        : submitActive.current
    submitActive.current = undefined
    pendingFocus.current = first ? { key: first.key, active } : null
    setErrors(shown)
  }

  // Call when a request starts: remembers the focused control if it is one of the
  // form's, else the submit button (Safari, Firefox on macOS and touch do not focus a
  // clicked button).
  function rememberFocus(form: HTMLFormElement) {
    const submit = form.querySelector<HTMLElement>('button[type="submit"]')
    const active = document.activeElement
    const own =
      active instanceof HTMLElement && active !== form && form.contains(active)
    restore.current = {
      target: own ? active : submit,
      submit,
      started: active,
      ended: false,
    }
  }

  // Call when the request ends, before the state that enables the fields; the restore
  // runs in the effect of the render after it. `toSubmit` for a success that remounts
  // the fields.
  function endRequest(toSubmit = false) {
    const pending = restore.current
    if (pending === null) {
      return
    }
    pending.ended = true
    if (toSubmit) {
      pending.target = pending.submit
    }
  }

  function clear(key: K) {
    if (pendingFocus.current?.key === key) {
      pendingFocus.current = null
    }
    setErrors((current) => {
      if (current[key] === undefined) {
        return current
      }
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  function clearAll() {
    pendingFocus.current = null
    submitActive.current = document.activeElement
    setErrors((current) => (Object.keys(current).length === 0 ? current : {}))
  }

  return { errors, place, show, clear, clearAll, rememberFocus, endRequest }
}
