import { ApiError } from '../api/client'
import i18n from '../i18n'
import type { PayloadErrors } from '../items/registry'
import type { SaveErrors } from '../ui/EditorPane'

const NO_PAYLOAD_ERRORS: PayloadErrors = Object.freeze({})

// The message of a title error: the editor's own for the code, else the shared field message.
function titleKey(code: string): string | undefined {
  return [`items.editor.titleErrors.${code}`, `fieldErrors.${code}`].find(
    (key) => i18n.exists(key),
  )
}

// The field errors placed as web-client R17 places them: only when every entry names a field
// the editor shows, `title` with a message for its code or a `payload.<path>` for the type's
// Editor (which decides whether it shows a control for it, R7-S13). The first `title` entry
// counts; a payload path keeps every code in the order given.
function placeFields(failure: ApiError): SaveErrors | undefined {
  if (failure.fieldErrors.length === 0) return undefined
  let title: string | undefined
  const payload: Record<string, string[]> = {}
  for (const { field, code } of failure.fieldErrors) {
    if (field === 'title') {
      const key = titleKey(code)
      if (key === undefined) return undefined
      title ??= key
    } else if (field.startsWith('payload.')) {
      ;(payload[field] ??= []).push(code)
    } else {
      return undefined
    }
  }
  return {
    title,
    payload: Object.keys(payload).length === 0 ? NO_PAYLOAD_ERRORS : payload,
  }
}

// What a failed Save shows; `undefined` for a 401, where the session-ended flow of the API
// client runs instead. Field errors go to their controls; otherwise the banner reads
// "Some of the entered values are not valid." for a 400 `VALIDATION_FAILED` (a bare `payload`
// or `version`), "The request could not be understood." for `MALFORMED_REQUEST`, and the
// generic message for every other answer and a network error (R8-S14); a 409
// `ITEM_LIMIT_REACHED` (the first Save of a draft in a full part) reads "You have reached the
// item limit for this part.". No error is found on
// the client: blank and long values go to the backend as typed (M18).
export function saveErrorsFor(failure: unknown): SaveErrors | undefined {
  if (failure instanceof ApiError && failure.status === 401) return undefined
  if (failure instanceof ApiError) {
    const placed = placeFields(failure)
    if (placed) return placed
    if (failure.status === 409 && failure.code === 'ITEM_LIMIT_REACHED') {
      return { payload: NO_PAYLOAD_ERRORS, banner: 'errors.ITEM_LIMIT_REACHED' }
    }
    if (
      failure.status === 400 &&
      (failure.code === 'VALIDATION_FAILED' ||
        failure.code === 'MALFORMED_REQUEST')
    ) {
      return { payload: NO_PAYLOAD_ERRORS, banner: `errors.${failure.code}` }
    }
  }
  return { payload: NO_PAYLOAD_ERRORS, banner: 'errors.generic' }
}

// The banner of a payload error that the type's Editor shows at no control (R7-S13).
export function withUnshownBanner(errors: SaveErrors): SaveErrors {
  return { ...errors, banner: 'errors.VALIDATION_FAILED' }
}
