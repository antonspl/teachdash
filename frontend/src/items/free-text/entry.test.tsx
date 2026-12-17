import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'
import { freeTextEntry, type FreeTextContent } from './entry'

// The free-text entry and its View (web-item-free-text R1-S1, R3-S1 to R3-S5, R3-S7, R3-S9 and
// R4-S3), rendered directly: the entry is registered in the application's registry by task
// 4.1, which covers the position (index 6) there. The look and the layout of R3-S4, R3-S6 and
// R3-S8 are computed styles and native key behaviour, which are in `e2e/itemFreeText.spec.ts`.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = freeTextEntry.View
const NBSP = ' '

const area = (name = 'Your answer') =>
  screen.getByRole('textbox', { name }) as HTMLTextAreaElement
// The text of what the text area's `aria-describedby` names: the counter.
const described = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(' | ')
const status = () => screen.getByRole('status')
const type = (length: number, field = area()) =>
  fireEvent.change(field, { target: { value: 'x'.repeat(length) } })
const counter = () => described(area())

test.each([
  {
    ui: 'en',
    placeholder: 'Write the task for students here.',
    names: [
      'Text',
      'Written answer',
      'The student writes an answer, the teacher reads it.',
    ],
  },
  {
    ui: 'ru',
    placeholder: 'Напишите здесь задание для учеников.',
    names: [
      'Текст',
      'Письменный ответ',
      'Ученик пишет ответ, учитель читает его.',
    ],
  },
])(
  '[web-item-free-text/R1-S1] The free-text entry: names, icon, starting prompt and no answer frame, UI language $ui',
  async ({ ui, placeholder, names }) => {
    // given the UI language
    await i18next.changeLanguage(ui)

    // when the entry is read and `initialPayload` is called with each content language
    const entry = freeTextEntry

    // then it has the code, the catalogue's names and the icon tFreeText
    expect(entry.code).toBe('free-text')
    expect(entry.names).toEqual({
      short: 'items.types.freeText.short',
      full: 'items.types.freeText.full',
      description: 'items.types.freeText.description',
    })
    expect([
      i18next.t(entry.names.short),
      i18next.t(entry.names.full),
      i18next.t(entry.names.description),
    ]).toEqual(names)
    expect(entry.icon).toBe('tFreeText')

    // and both calls return the starting prompt of the UI language, a new object each time,
    // with no limit key, so a pick creates the item at once and there is no draft
    expect(entry.initialPayload('en')).toEqual({ prompt: placeholder })
    expect(entry.initialPayload('ru')).toEqual({ prompt: placeholder })
    expect(Object.keys(entry.initialPayload('en') ?? {})).toEqual(['prompt'])
    expect(entry.initialPayload('en')).not.toBe(entry.initialPayload('en'))
    expect('draftPayload' in entry).toBe(false)

    // and it has no answer frame
    expect(entry.AnswerResult).toBeUndefined()
    expect(entry.answerBody).toBeUndefined()
  },
)

const R1: FreeTextContent = {
  prompt: '## Write\n\nDescribe **your day**:\n\n- when\n- where',
  minLength: 50,
  maxLength: 500,
}

test('[web-item-free-text/R3-S1] The View shows the Markdown prompt, a named text area and the counter', () => {
  // given the content of R3-S1 and no controlled prop
  const { container } = render(<View content={R1} lang="en" />)

  // then the prompt is drawn by the Markdown renderer: a heading of level 4, strong text, a list
  const root = container.querySelector('[lang="en"]') as HTMLElement
  expect(root.querySelector('h4')?.textContent).toBe('Write')
  expect(root.querySelector('strong')?.textContent).toBe('your day')
  expect(root.querySelectorAll('li')).toHaveLength(2)

  // and the text area is empty, six rows, named "Your answer", with no placeholder and no
  // maxlength, in the content language
  const field = area()
  expect(field.value).toBe('')
  expect(field.rows).toBe(6)
  expect(field.hasAttribute('placeholder')).toBe(false)
  expect(field.hasAttribute('maxlength')).toBe(false)
  expect(field.getAttribute('lang')).toBe('en')

  // and the counter is its description, with no role and no live region
  expect(described(field)).toBe(`0 of 500, at least 50`)
  const line = document.getElementById(
    field.getAttribute('aria-describedby')!,
  ) as HTMLElement
  expect(line.hasAttribute('role')).toBe(false)
  expect(line.closest('[aria-live]')).toBeNull()

  // and there is no Send button and no visible label
  expect(screen.queryByRole('button')).toBeNull()
  const label = document.querySelector(`label[for="${field.id}"]`)!
  expect(label.textContent).toBe('Your answer')
  expect(label.className).toMatch(/visuallyHidden/)
})

test('[web-item-free-text/R3-S1] The Russian run and the run with no limit', async () => {
  // given the Russian UI and the content of the second run
  await i18next.changeLanguage('ru')
  render(
    <View
      content={{ prompt: 'Опишите свой день.', minLength: 50, maxLength: 500 }}
      lang="ru"
    />,
  )

  // then the name and the counter are Russian
  expect(described(area('Ваш ответ'))).toBe('0 из 500, не меньше 50')
  expect(area('Ваш ответ').getAttribute('lang')).toBe('ru')
  cleanup()

  // and in the third run, with no limit, the counter is "0 characters"
  await i18next.changeLanguage('en')
  render(<View content={{ prompt: 'Describe your room.' }} lang="en" />)
  expect(counter()).toBe(`0${NBSP}characters`)
})

test('[web-item-free-text/R3-S1] The backend shape and the projected shape give the same View', () => {
  // given the backend's own shape and what `project` returns for the stored payload
  const backend = { prompt: 'Describe.', minLength: 5, maxLength: 20 }
  const stored = { prompt: 'Describe.', minLength: 5, maxLength: 20 }
  const projected = freeTextEntry.project(stored)

  // when each is shown in turn
  const first = render(<View content={backend} lang="en" />)
  const html = first.container.innerHTML.replace(/_r_\d+_/g, '')
  first.unmount()
  const second = render(<View content={projected} lang="en" />)

  // then both give the same View
  expect(second.container.innerHTML.replace(/_r_\d+_/g, '')).toBe(html)
  expect(projected).toEqual(backend)
})

test.each([
  {
    ui: 'en',
    // the counts typed: 0, 1, 12
    none: [`0${NBSP}characters`, `1${NBSP}character`, `12${NBSP}characters`],
    min: `12${NBSP}characters, at least 50`,
    max: '12 of 500',
    both: '12 of 500, at least 50',
    big: '1,234 of 10,000',
  },
  {
    ui: 'ru',
    none: [`0${NBSP}символов`, `1${NBSP}символ`, `12${NBSP}символов`],
    min: `12${NBSP}символов, не меньше 50`,
    max: '12 из 500',
    both: '12 из 500, не меньше 50',
    big: `1${NBSP}234 из 10${NBSP}000`,
  },
])(
  '[web-item-free-text/R3-S2] The counter reads the four forms, UI language $ui',
  async ({ ui, none, min, max, both, big }) => {
    // given the language
    await i18next.changeLanguage(ui)

    // when 0, 1 and 12 characters are typed with no limit
    const view = render(<View content={{ prompt: 'P' }} lang={ui} />)
    const name = ui === 'ru' ? 'Ваш ответ' : 'Your answer'
    expect(described(area(name))).toBe(none[0])
    type(1, area(name))
    expect(described(area(name))).toBe(none[1])
    type(12, area(name))
    expect(described(area(name))).toBe(none[2])
    view.unmount()

    // then the minimum only, the maximum only and both give their forms
    for (const [content, expected] of [
      [{ prompt: 'P', minLength: 50 }, min],
      [{ prompt: 'P', maxLength: 500 }, max],
      [{ prompt: 'P', minLength: 50, maxLength: 500 }, both],
    ] as const) {
      const run = render(<View content={content} lang={ui} />)
      type(12, area(name))
      expect(described(area(name))).toBe(expected)
      run.unmount()
    }

    // and the numbers go through the language's formatting
    render(<View content={{ prompt: 'P', maxLength: 10000 }} lang={ui} />)
    type(1234, area(name))
    expect(described(area(name))).toBe(big)
  },
)

test('[web-item-free-text/R3-S2] The Russian plural forms of the noun', async () => {
  // given the Russian UI and no limit
  await i18next.changeLanguage('ru')
  render(<View content={{ prompt: 'P' }} lang="ru" />)

  // then 2, 5, 11 and 21 characters take their forms, the count joined by a no-break space
  for (const [count, expected] of [
    [2, 'символа'],
    [5, 'символов'],
    [11, 'символов'],
    [21, 'символ'],
  ] as const) {
    type(count, area('Ваш ответ'))
    expect(described(area('Ваш ответ'))).toBe(`${count}${NBSP}${expected}`)
  }
})

test('[web-item-free-text/R3-S3] The counter counts UTF-16 units and trims nothing', () => {
  // given the View with a maximum of 500
  render(<View content={{ prompt: 'P', maxLength: 500 }} lang="en" />)
  const typed = (value: string) =>
    fireEvent.change(area(), { target: { value } })
  const count = () => Number(counter().split(' ')[0])

  // when each text is typed, the field being cleared between them
  const steps: [string, number][] = [
    ['\u{1F600}', 2],
    ['\u{1F468}‍\u{1F469}‍\u{1F467}‍\u{1F466}', 11],
    ['é', 2],
    ['é', 1],
    ['\n', 1],
    ['  ', 2],
    [' a b \n', 6],
  ]

  // then the count is `value.length` of the text
  for (const [text, expected] of steps) {
    typed('')
    typed(text)
    expect(count()).toBe(expected)
    expect(area().value.length).toBe(expected)
  }

  // and a pasted "a", a carriage return, a line feed and "b" counts 3: the text area
  // normalises the line break to one character
  typed('')
  typed('a\r\n' + 'b')
  expect(area().value).toBe('a\nb')
  expect(count()).toBe(3)
})

test.each([
  { ui: 'en', name: 'Your answer' },
  { ui: 'ru', name: 'Ваш ответ' },
])(
  '[web-item-free-text/R3-S4] The counter is muted up to the maximum and takes the error look over it, UI language $ui',
  async ({ ui, name }) => {
    // given minimum 5 and maximum 10
    await i18next.changeLanguage(ui)
    render(
      <View content={{ prompt: 'P', minLength: 5, maxLength: 10 }} lang={ui} />,
    )
    const marked = () => area(name).getAttribute('aria-invalid')
    const line = () =>
      document.getElementById(area(name).getAttribute('aria-describedby')!)!
    const of = ui === 'ru' ? 'из' : 'of'
    const least = ui === 'ru' ? 'не меньше' : 'at least'

    // when 3, 5 and 10 characters are typed
    for (const n of [3, 5, 10]) {
      type(n, area(name))

      // then the counter is the same muted line and the field is not marked
      expect(described(area(name))).toBe(`${n} ${of} 10, ${least} 5`)
      expect(marked()).toBeNull()
      expect(line().querySelector('svg')).toBeNull()
    }

    // and at 11 the line is the field error: the alert icon, "1 too many", the mark
    type(11, area(name))
    expect(described(area(name))).toBe(
      ui === 'ru' ? '11 из 10, лишних: 1' : '11 of 10, 1 too many',
    )
    expect(marked()).toBe('true')
    expect(line().querySelector('svg')).not.toBeNull()

    // and at 20 "10 too many", nothing is cut and no `maxlength` exists
    type(20, area(name))
    expect(area(name).value).toHaveLength(20)
    expect(described(area(name))).toBe(
      ui === 'ru' ? '20 из 10, лишних: 10' : '20 of 10, 10 too many',
    )
    expect(area(name).hasAttribute('maxlength')).toBe(false)

    // and back at 10 the muted counter returns and the mark is gone
    type(10, area(name))
    expect(described(area(name))).toBe(`10 ${of} 10, ${least} 5`)
    expect(marked()).toBeNull()
    expect(line().querySelector('svg')).toBeNull()
  },
)

test.each([
  { content: { prompt: 'P' }, text: 'no maximum' },
  { content: { prompt: 'P', minLength: 5 }, text: 'a minimum only' },
])(
  '[web-item-free-text/R3-S4] With $text the counter shows no cap up to 10,000 and errors past it',
  ({ content }) => {
    // given no maximum
    render(<View content={content} lang="en" />)

    // when 10,000 characters are pasted and then one more
    type(10000)

    // then the counter is muted, with no cap shown
    expect(counter()).toBe(
      'minLength' in content
        ? `10,000${NBSP}characters, at least 5`
        : `10,000${NBSP}characters`,
    )
    expect(area().getAttribute('aria-invalid')).toBeNull()
    type(10001)

    // and past it the error look shows with 10,000 as the maximum, the minimum dropped
    expect(counter()).toBe('10,001 of 10,000, 1 too many')
    expect(area().getAttribute('aria-invalid')).toBe('true')
  },
)

test('[web-item-free-text/R3-S4] A minimum above the maximum is ignored', () => {
  // given the minimum 500 and the maximum 50
  render(
    <View content={{ prompt: 'P', minLength: 500, maxLength: 50 }} lang="en" />,
  )

  // when 30, 100 and 50 characters are in the field
  type(30)
  expect(counter()).toBe('30 of 50')
  expect(area().getAttribute('aria-invalid')).toBeNull()
  type(100)
  expect(counter()).toBe('100 of 50, 50 too many')
  expect(area().getAttribute('aria-invalid')).toBe('true')
  type(50)

  // then the counter is the maximum form, muted, with no "at least"
  expect(counter()).toBe('50 of 50')
  expect(area().getAttribute('aria-invalid')).toBeNull()

  // and the status never reads "Below the minimum length."
  expect(status().textContent).not.toBe(en.items.freeText.status.short)
})

test.each([
  { ui: 'en', bundle: en.items.freeText.status, name: 'Your answer' },
  { ui: 'ru', bundle: ru.items.freeText.status, name: 'Ваш ответ' },
])(
  '[web-item-free-text/R3-S5] The hidden status speaks only on a change of state, UI language $ui',
  async ({ ui, bundle, name }) => {
    // given minimum 5 and maximum 10
    await i18next.changeLanguage(ui)
    render(
      <View content={{ prompt: 'P', minLength: 5, maxLength: 10 }} lang={ui} />,
    )
    const field = () => area(name)
    const said = () => status().textContent

    // then the status is in the DOM at mount, hidden and empty though the field is below
    expect(status().getAttribute('role')).toBe('status')
    expect(said()).toBe('')

    // when characters are typed one at a time up to 11
    const seen: string[] = []
    for (let n = 1; n <= 11; n += 1) {
      type(n, field())
      seen.push(said() ?? '')
    }

    // then 1 to 4 change nothing, the fifth reads "within", 6 to 10 change nothing, the
    // eleventh reads "over"
    expect(seen.slice(0, 4)).toEqual(['', '', '', ''])
    expect(seen.slice(4, 10)).toEqual(Array(6).fill(bundle.ok))
    expect(seen[10]).toBe(bundle.over)

    // and a paste up to 20 changes nothing, the deletion to 8 reads "within", to 4 "short"
    type(20, field())
    expect(said()).toBe(bundle.over)
    type(8, field())
    expect(said()).toBe(bundle.ok)
    type(4, field())
    expect(said()).toBe(bundle.short)

    // and clearing the field and pasting 7 at once gives one announcement, "within"
    type(0, field())
    expect(said()).toBe(bundle.short)
    type(7, field())
    expect(said()).toBe(bundle.ok)

    // and the counter itself is no live region
    const line = document.getElementById(
      field().getAttribute('aria-describedby')!,
    )!
    expect(line.hasAttribute('role')).toBe(false)
    expect(line.closest('[aria-live]')).toBeNull()
  },
)

test('[web-item-free-text/R3-S5] With no limit the status stays empty until the 10,001st character', () => {
  // given no limit
  render(<View content={{ prompt: 'P' }} lang="en" />)

  // when 10,001 characters are pasted
  type(10000)
  expect(status().textContent).toBe('')
  type(10001)

  // then the status reads "Over the maximum length."
  expect(status().textContent).toBe(en.items.freeText.status.over)
})

test('[web-item-free-text/R3-S5] A change of limits under typed text writes nothing', () => {
  // given minimum 5, maximum 20 and 12 characters pasted
  const view = render(
    <View content={{ prompt: 'P', minLength: 5, maxLength: 20 }} lang="en" />,
  )
  type(12)
  expect(status().textContent).toBe(en.items.freeText.status.ok)

  // when the same content is rendered again with the maximum 10
  view.rerender(
    <View content={{ prompt: 'P', minLength: 5, maxLength: 10 }} lang="en" />,
  )

  // then the counter and the look follow, the status keeps what it said, and never reads over
  expect(counter()).toBe('12 of 10, 2 too many')
  expect(area().getAttribute('aria-invalid')).toBe('true')
  expect(status().textContent).toBe(en.items.freeText.status.ok)

  // and the deletion to 3 reads "Below the minimum length." once
  type(3)
  expect(status().textContent).toBe(en.items.freeText.status.short)
})

test('[web-item-free-text/R3-S5] After a change of limits the same state is announced again', () => {
  // given maximum 5 and six characters typed: "Over the maximum length."
  const view = render(
    <View content={{ prompt: 'P', maxLength: 5 }} lang="en" />,
  )
  type(6)
  expect(status().textContent).toBe(en.items.freeText.status.over)

  // when the maximum is raised to 10
  view.rerender(<View content={{ prompt: 'P', maxLength: 10 }} lang="en" />)

  // then nothing is written: the region still holds the earlier text
  expect(status().textContent).toBe(en.items.freeText.status.over)

  // and typing up to 11 empties the region and then writes "Over" again, so it is announced
  const seen: string[] = []
  const observer = new MutationObserver(() => {})
  observer.observe(status(), {
    childList: true,
    characterData: true,
    subtree: true,
  })
  type(11)
  for (const record of observer.takeRecords()) {
    for (const node of record.removedNodes) seen.push(`-${node.textContent}`)
    for (const node of record.addedNodes) seen.push(`+${node.textContent}`)
  }
  observer.disconnect()
  expect(seen).toEqual([
    `-${en.items.freeText.status.over}`,
    `+${en.items.freeText.status.over}`,
  ])
  expect(status().textContent).toBe(en.items.freeText.status.over)
})

test.each([{ prompt: '' }, { prompt: '  \n ' }])(
  '[web-item-free-text/R3-S7] A blank prompt $prompt shows the muted line and no text area',
  ({ prompt }) => {
    // given a blank prompt
    render(<View content={{ prompt }} lang="en" />)

    // then the muted line shows in the UI language and there is no text area
    expect(screen.getByText(en.items.editor.preview.empty)).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
  },
)

test('[web-item-free-text/R3-S7] The Russian blank line', async () => {
  await i18next.changeLanguage('ru')
  render(<View content={{ prompt: '' }} lang="en" />)
  expect(screen.getByText(ru.items.editor.preview.empty)).toBeTruthy()
})

test('[web-item-free-text/R3-S7] Typed text stays when the content changes, and the controlled props are ignored', () => {
  // given the content of R3-S1 with "Hello" typed
  const view = render(<View content={R1} lang="en" />)
  fireEvent.change(area(), { target: { value: 'Hello' } })

  // when it is rendered again with another prompt and other limits
  view.rerender(
    <View
      content={{ prompt: 'Another.', minLength: 2, maxLength: 9 }}
      lang="en"
    />,
  )

  // then the typed text stays as typed and the counter follows the new limits
  expect(area().value).toBe('Hello')
  expect(counter()).toBe('5 of 9, at least 2')

  // and with the controlled props given the View still works on its own state
  const onAnswer = vi.fn()
  view.rerender(
    <View
      content={{ prompt: 'Another.', minLength: 2, maxLength: 9 }}
      lang="en"
      answer="controlled"
      onAnswer={onAnswer}
      disabled
      errors={{ 0: ['REQUIRED'] }}
    />,
  )
  expect(area().value).toBe('Hello')
  fireEvent.change(area(), { target: { value: 'Hello!' } })
  expect(area().value).toBe('Hello!')
  expect(onAnswer).not.toHaveBeenCalled()
  expect(area().disabled).toBe(false)
  expect(area().getAttribute('aria-invalid')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

test('[web-item-free-text/R3-S7] A blank prompt keeps the typed text for when the prompt returns', () => {
  // given typed text, then a blank prompt, then a prompt again
  const view = render(<View content={R1} lang="en" />)
  fireEvent.change(area(), { target: { value: 'Hello' } })
  view.rerender(<View content={{ prompt: '' }} lang="en" />)
  expect(screen.queryByRole('textbox')).toBeNull()
  view.rerender(<View content={R1} lang="en" />)

  // then the text is still there
  expect(area().value).toBe('Hello')
})

test('[web-item-free-text/R3-S9] `project` gives the student shape and leaves out a limit students cannot use', () => {
  // given the payloads of R3-S9
  const { project } = freeTextEntry
  const first = {
    prompt: 'Describe your day.',
    minLength: 50,
    maxLength: 500,
  }

  // when `project` is called with each, twice with the first
  const a = project(first)
  const b = project(first)

  // then the first result has the keys prompt, minLength and maxLength only, the same twice
  expect(Object.keys(a)).toEqual(['prompt', 'minLength', 'maxLength'])
  expect(a).toEqual(first)
  expect(b).toEqual(a)

  // and a missing limit stays missing
  expect(project({ prompt: 'Describe your day.' })).toEqual({
    prompt: 'Describe your day.',
  })
  expect(Object.keys(project({ prompt: 'D', minLength: 7 }))).toEqual([
    'prompt',
    'minLength',
  ])

  // and a limit that is not an integer from 1 to 10,000 is left out
  expect(project({ prompt: 'P', minLength: 'abc', maxLength: 0 })).toEqual({
    prompt: 'P',
  })
  expect(project({ prompt: 'P', minLength: 5.5, maxLength: 10001 })).toEqual({
    prompt: 'P',
  })

  // and a minimum above the maximum keeps both numbers
  expect(project({ prompt: 'P', minLength: 500, maxLength: 50 })).toEqual({
    prompt: 'P',
    minLength: 500,
    maxLength: 50,
  })

  // and null, a non-string prompt and an array give an empty prompt without throwing
  expect(project(null as never)).toEqual({ prompt: '' })
  expect(project({ prompt: 5 })).toEqual({ prompt: '' })
  expect(project([] as never)).toEqual({ prompt: '' })

  // and the backend's own shape comes back with the same keys
  expect(project({ prompt: 'A', maxLength: 300 })).toEqual({
    prompt: 'A',
    maxLength: 300,
  })
})

test('[web-item-free-text/R4-S3] `outlineText` gives the first line of the prompt as written and never throws', () => {
  // given the payloads of R4-S3
  const { outlineText } = freeTextEntry
  const long = 'x'.repeat(500)

  // when `outlineText` is called with each, then the results are as written
  expect(
    outlineText({ prompt: 'Describe your day in 3 to 5 sentences.' }),
  ).toBe('Describe your day in 3 to 5 sentences.')
  expect(outlineText({ prompt: '## Write\n\nDescribe your day.' })).toBe(
    '## Write',
  )
  expect(outlineText({ prompt: '\n\nlate line' })).toBe('late line')
  expect(outlineText({ prompt: '    ' })).toBe('')
  expect(outlineText({ prompt: '' })).toBe('')
  expect(outlineText({} as never)).toBe('')
  expect(outlineText(null as never)).toBe('')
  expect(outlineText({ prompt: 5 })).toBe('')

  // and 500 characters come back in full, never clamped or ended with an ellipsis
  expect(outlineText({ prompt: long })).toBe(long)
  expect(outlineText([] as never)).toBe('')
})
