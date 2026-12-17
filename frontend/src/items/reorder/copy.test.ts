import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'

const NBSP = ' '

afterEach(async () => {
  await i18next.changeLanguage('en')
})

test('[web-item-reorder/R2-S1] The count joins the max and its noun by a no-break space and "of" by ordinary spaces', async () => {
  expect(en.items.reorder.unitCount).toBe(
    `{{count, number}} of {{max, number}}${NBSP}units`,
  )
  expect(ru.items.reorder.unitCount).toBe(
    `{{count, number}} из {{max, number}}${NBSP}элементов`,
  )
  await i18next.changeLanguage('en')
  const text = i18next.t('items.reorder.unitCount', { count: 4, max: 25 })
  expect(text).toBe(`4 of 25${NBSP}units`)
  expect(text.charCodeAt(1)).toBe(0x20)
  expect(text.charCodeAt(4)).toBe(0x20)
  expect(text.charCodeAt(7)).toBe(0xa0)
  await i18next.changeLanguage('ru')
  const ruText = i18next.t('items.reorder.unitCount', { count: 4, max: 25 })
  expect(ruText).toBe(`4 из 25${NBSP}элементов`)
  expect(ruText.charCodeAt(1)).toBe(0x20)
  expect(ruText.charCodeAt(4)).toBe(0x20)
  expect(ruText.charCodeAt(7)).toBe(0xa0)
})

test('[web-item-reorder/R2-S1] The counters have ordinary spaces and no noun', async () => {
  await i18next.changeLanguage('en')
  expect(i18next.t('items.reorder.entryCounter', { count: 2, max: 25 })).toBe(
    'Entries: 2 of 25',
  )
  expect(i18next.t('items.reorder.totalCounter', { count: 7, max: 200 })).toBe(
    'Units in all entries: 7 of 200',
  )
  await i18next.changeLanguage('ru')
  expect(i18next.t('items.reorder.entryCounter', { count: 2, max: 25 })).toBe(
    'Заданий: 2 из 25',
  )
  expect(i18next.t('items.reorder.totalCounter', { count: 7, max: 200 })).toBe(
    'Элементов во всех заданиях: 7 из 200',
  )
})

test.each([
  [
    1,
    `1${NBSP}unit is longer than 4${NBSP}characters. Shorten it or change the mode.`,
  ],
  [
    2,
    `2${NBSP}units are longer than 4${NBSP}characters. Shorten it or change the mode.`,
  ],
])(
  '[web-item-reorder/R2-S13] The unit line for %i in English joins the count, the noun, the max and "characters" by U+00A0',
  async (count, text) => {
    await i18next.changeLanguage('en')
    expect(
      i18next.t('items.reorder.errors.units.tooLongUnit', { count, max: 4 }),
    ).toBe(text)
  },
)

test.each([
  [1, 'элемент'],
  [2, 'элемента'],
  [5, 'элементов'],
  [21, 'элемент'],
  [0, 'элементов'],
])(
  '[web-item-reorder/R2-S13] The Russian unit line for %i uses the plural form %s',
  async (count, noun) => {
    await i18next.changeLanguage('ru')
    const text = i18next.t('items.reorder.errors.units.tooLongUnit', {
      count,
      max: 4,
    })
    expect(text).toBe(
      `${count}${NBSP}${noun} длиннее 4${NBSP}символов. Сократите его или смените режим.`,
    )
    const at = text.indexOf(noun)
    expect(text.charCodeAt(at - 1)).toBe(0xa0)
  },
)

test('[web-item-reorder/R2-S13] The line under the mode group has its three forms in both languages', () => {
  expect(en.items.reorder.modeFlag).toEqual({
    one: 'Entry {{numbers}} does not fit this mode.',
    other: 'Entries {{numbers}} do not fit this mode.',
    and: 'and',
  })
  expect(ru.items.reorder.modeFlag).toEqual({
    one: 'Задание {{numbers}} не подходит для этого режима.',
    other: 'Задания {{numbers}} не подходят для этого режима.',
    and: 'и',
  })
})

test('[web-item-reorder/R2-S1] The copy has no spaced dash, curly quotes in en and guillemets in ru', () => {
  const all = (bundle: unknown): string[] =>
    typeof bundle === 'string'
      ? [bundle]
      : Object.values(bundle as Record<string, unknown>).flatMap(all)
  for (const text of [...all(en.items.reorder), ...all(ru.items.reorder)]) {
    expect(text).not.toMatch(/–|—|\.\.\.| - /)
    expect(text).not.toContain('"')
  }
  expect(en.items.reorder.mode.hint.letters).toContain('“ch a t”')
  expect(ru.items.reorder.mode.hint.letters).toContain('«ст о л»')
})
