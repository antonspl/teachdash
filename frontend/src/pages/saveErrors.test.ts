import { expect, test } from 'vitest'
import { ApiError } from '../api/client'
import '../i18n'
import { saveErrorsFor, withUnshownBanner } from './saveErrors'

// The placement of a failed Save's errors (design.md decision 4, web-client R17's rule).

const failed = (
  status: number | undefined,
  code: string | undefined,
  fieldErrors: { field: string; code: string }[] = [],
) => new ApiError({ message: 'failed', status, code, fieldErrors })

test('Field errors go to the Title field and to the payload paths, the first title entry counting', () => {
  expect(
    saveErrorsFor(
      failed(400, 'VALIDATION_FAILED', [
        { field: 'title', code: 'TOO_LONG' },
        { field: 'title', code: 'INVALID_FORMAT' },
      ]),
    ),
  ).toEqual({ title: 'items.editor.titleErrors.TOO_LONG', payload: {} })
  expect(
    saveErrorsFor(
      failed(400, 'VALIDATION_FAILED', [{ field: 'title', code: 'REQUIRED' }]),
    ),
  ).toEqual({ title: 'fieldErrors.REQUIRED', payload: {} })
  expect(
    saveErrorsFor(
      failed(400, 'VALIDATION_FAILED', [
        { field: 'payload.items.1.text', code: 'TOO_LONG' },
        { field: 'payload.items.1.text', code: 'REQUIRED' },
        { field: 'payload.text', code: 'SOMETHING_NEW' },
      ]),
    ),
  ).toEqual({
    title: undefined,
    payload: {
      'payload.items.1.text': ['TOO_LONG', 'REQUIRED'],
      'payload.text': ['SOMETHING_NEW'],
    },
  })
})

test('Errors that name no shown field, or a title code with no message, are the banner', () => {
  for (const fieldErrors of [
    [{ field: 'payload', code: 'INVALID_FORMAT' }],
    [{ field: 'version', code: 'REQUIRED' }],
    [{ field: 'title', code: 'SOMETHING_NEW' }],
    [
      { field: 'title', code: 'TOO_LONG' },
      { field: 'version', code: 'REQUIRED' },
    ],
  ]) {
    expect(
      saveErrorsFor(failed(400, 'VALIDATION_FAILED', fieldErrors)),
    ).toEqual({ payload: {}, banner: 'errors.VALIDATION_FAILED' })
  }
  expect(saveErrorsFor(failed(400, 'VALIDATION_FAILED'))).toEqual({
    payload: {},
    banner: 'errors.VALIDATION_FAILED',
  })
  expect(saveErrorsFor(failed(400, 'MALFORMED_REQUEST'))).toEqual({
    payload: {},
    banner: 'errors.MALFORMED_REQUEST',
  })
})

test('A 409 ITEM_LIMIT_REACHED shows the limit banner, any other 409 the generic one', () => {
  expect(saveErrorsFor(failed(409, 'ITEM_LIMIT_REACHED'))).toEqual({
    payload: {},
    banner: 'errors.ITEM_LIMIT_REACHED',
  })
  expect(saveErrorsFor(failed(409, 'VERSION_CONFLICT'))).toEqual({
    payload: {},
    banner: 'errors.generic',
  })
})

test('5xx, network errors and other codes show the generic banner, and a 401 shows nothing', () => {
  for (const failure of [
    failed(500, 'INTERNAL_ERROR'),
    failed(503, undefined),
    failed(undefined, undefined),
    failed(403, 'FORBIDDEN'),
    new Error('not an API error'),
  ]) {
    expect(saveErrorsFor(failure)).toEqual({
      payload: {},
      banner: 'errors.generic',
    })
  }
  expect(saveErrorsFor(failed(401, 'UNAUTHENTICATED'))).toBeUndefined()
})

test('A payload error no control shows adds the banner and keeps the paths', () => {
  const placed = saveErrorsFor(
    failed(400, 'VALIDATION_FAILED', [
      { field: 'payload.items.5.text', code: 'REQUIRED' },
    ]),
  )!
  expect(withUnshownBanner(placed)).toEqual({
    title: undefined,
    payload: { 'payload.items.5.text': ['REQUIRED'] },
    banner: 'errors.VALIDATION_FAILED',
  })
})
