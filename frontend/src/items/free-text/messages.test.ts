import { expect, test } from 'vitest'
import { freeTextErrors, freeTextMessages, type Snapshot } from './messages'

// The check and the mapper of the Written answer Editor (web-item-free-text R2), without the
// page.

const snap = (extra: Partial<Snapshot> = {}): Snapshot => ({
  prompt: 'Describe your room.',
  minLength: '',
  maxLength: '',
  ...extra,
})

test('[web-item-free-text/R2-S1] A blank prompt is REQUIRED by the shared isBlank, never trim()', () => {
  expect(freeTextErrors(snap())).toBeNull()
  for (const prompt of ['', '  \n\r\n ', '\t']) {
    expect(freeTextErrors(snap({ prompt })), prompt).toEqual({
      'payload.prompt': ['REQUIRED'],
    })
  }
  // U+00A0 is not whitespace for the backend, so the client accepts it too
  expect(freeTextErrors(snap({ prompt: '\u00a0' }))).toBeNull()
})

test('[web-item-free-text/R2-S2] A limit is INVALID_FORMAT outside 1 to 10,000 and INVALID_TYPE when not all ASCII digits', () => {
  for (const [value, code] of [
    ['0', 'INVALID_FORMAT'],
    ['000', 'INVALID_FORMAT'],
    ['10001', 'INVALID_FORMAT'],
    ['99999999999', 'INVALID_FORMAT'],
    ['-3', 'INVALID_TYPE'],
    ['5.0', 'INVALID_TYPE'],
    ['1e3', 'INVALID_TYPE'],
    ['+5', 'INVALID_TYPE'],
    ['1,5', 'INVALID_TYPE'],
    ['1 000', 'INVALID_TYPE'],
    ['٣', 'INVALID_TYPE'],
    ['５', 'INVALID_TYPE'],
    ['abc', 'INVALID_TYPE'],
  ]) {
    expect(freeTextErrors(snap({ minLength: value })), value).toEqual({
      'payload.minLength': [code],
    })
    expect(freeTextErrors(snap({ maxLength: value })), value).toEqual({
      'payload.maxLength': [code],
    })
  }
  for (const value of ['1', '10000', '007', '']) {
    expect(freeTextErrors(snap({ maxLength: value })), value).toBeNull()
  }
})

test('[web-item-free-text/R2-S3] A minimum above the maximum is INVALID_FORMAT at the maximum only when both are valid', () => {
  expect(freeTextErrors(snap({ minLength: '500', maxLength: '50' }))).toEqual({
    'payload.maxLength': ['INVALID_FORMAT'],
  })
  for (const pair of [
    { minLength: '50', maxLength: '50' },
    { minLength: '10', maxLength: '' },
    { minLength: '', maxLength: '5' },
  ]) {
    expect(freeTextErrors(snap(pair)), JSON.stringify(pair)).toBeNull()
  }
  expect(freeTextErrors(snap({ minLength: '50', maxLength: 'abc' }))).toEqual({
    'payload.maxLength': ['INVALID_TYPE'],
  })
  expect(freeTextErrors(snap({ minLength: '0', maxLength: '5' }))).toEqual({
    'payload.minLength': ['INVALID_FORMAT'],
  })
})

test('[web-item-free-text/R2-S4] Everything is found in one pass', () => {
  expect(
    freeTextErrors({ prompt: '', minLength: '0', maxLength: '10001' }),
  ).toEqual({
    'payload.prompt': ['REQUIRED'],
    'payload.minLength': ['INVALID_FORMAT'],
    'payload.maxLength': ['INVALID_FORMAT'],
  })
})

test('[web-item-free-text/R2-S5] Each path gives one message from its first code, an unknown path none', () => {
  const placed = freeTextMessages(
    {
      'payload.prompt': ['TOO_LONG', 'REQUIRED'],
      'payload.minLength': ['INVALID_TYPE'],
      'payload.maxLength': ['TOO_LONG'],
      payload: ['INVALID_FORMAT'],
      'payload.extra': ['UNKNOWN_FIELD'],
    },
    snap({ minLength: '10', maxLength: '20' }),
  )
  expect(placed).toEqual({
    prompt: {
      key: 'items.freeText.errors.prompt.TOO_LONG',
      values: { max: 20000 },
    },
    minLength: {
      key: 'items.freeText.errors.limit.INVALID_FORMAT',
      values: { min: 1, max: 10000 },
    },
    maxLength: { key: 'fieldErrors.TOO_LONG', values: {} },
  })
  expect(
    freeTextMessages(
      { 'payload.prompt': ['REQUIRED'], 'payload.minLength': ['REQUIRED'] },
      snap(),
    ),
  ).toEqual({
    prompt: { key: 'items.freeText.errors.prompt.REQUIRED', values: {} },
    minLength: { key: 'fieldErrors.REQUIRED', values: {} },
  })
  expect(
    freeTextMessages({ 'payload.prompt': ['INVALID_FORMAT'] }, snap()),
  ).toEqual({ prompt: { key: 'fieldErrors.INVALID_FORMAT', values: {} } })
})

test('[web-item-free-text/R2-S6] The order message is chosen from the snapshot only', () => {
  const errors = { 'payload.maxLength': ['INVALID_FORMAT'] }
  expect(
    freeTextMessages(errors, snap({ minLength: '500', maxLength: '50' })),
  ).toEqual({
    maxLength: {
      key: 'items.freeText.errors.maxLength.BELOW_MIN',
      values: { min: 500 },
    },
  })
  // the maximum was itself out of range at the Save press: the range message
  expect(
    freeTextMessages(errors, snap({ minLength: '10', maxLength: '0' })),
  ).toEqual({
    maxLength: {
      key: 'items.freeText.errors.limit.INVALID_FORMAT',
      values: { min: 1, max: 10000 },
    },
  })
  // a snapshot with a padded text reads like the cleaned one
  expect(
    freeTextMessages(errors, snap({ minLength: ' 500 ', maxLength: ' 50 ' }))
      .maxLength?.key,
  ).toBe('items.freeText.errors.maxLength.BELOW_MIN')
})

test('[web-item-free-text/R2-S2] A limit of U+001F alone is not blank: it is INVALID_TYPE, as emittedLimit sends it', () => {
  expect(freeTextErrors(snap({ minLength: '\u001F' }))).toEqual({
    'payload.minLength': ['INVALID_TYPE'],
  })
})
