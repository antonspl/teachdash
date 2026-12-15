import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { useEffect } from 'react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { setWide } from '../test-viewport'
import { ItemPicker, useItemPicker } from './ItemPicker'

// Two parts, each with "Add item" and its picker, a row outside them and a control after the
// pickers, like the lesson page. `api` hands the hook's seams (busy, fail, finish) to a test.
let api: ReturnType<typeof useItemPicker>
const picked = vi.fn<(type: string, partId: string) => void>()

function Harness() {
  const pickers = useItemPicker()
  useEffect(() => {
    api = pickers
  })
  return (
    <div>
      <button type="button">Row</button>
      {['p1', 'p2'].map((partId) => (
        <section key={partId} aria-label={partId}>
          <ItemPicker
            {...pickers.propsFor(partId)}
            onPick={(type) => picked(type, partId)}
          />
        </section>
      ))}
      <button type="button">Next</button>
    </div>
  )
}

// jsdom lays nothing out: the rectangles are the ones a test says. The panel is 320 x 65,
// the button of the first part is `anchor`, any other element has no size.
const anchor = { left: 100, top: 200, right: 220, bottom: 240 }
let box = { ...anchor }
const PANEL = { width: 320, height: 65 }

beforeEach(async () => {
  await i18next.changeLanguage('en')
  picked.mockReset()
  box = { ...anchor }
  // jsdom has no scrollIntoView
  Element.prototype.scrollIntoView = vi.fn()
  const root = document.documentElement
  root.style.setProperty('--space-inline', '0.5rem')
  root.style.setProperty('--space-adjacent', '0.25rem')
  Object.defineProperty(root, 'clientWidth', {
    configurable: true,
    value: 1280,
  })
  Object.defineProperty(root, 'clientHeight', {
    configurable: true,
    value: 800,
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const isPanel = this.getAttribute('data-floating') !== null
      const trigger =
        this.tagName === 'BUTTON' && this.textContent === en.items.add
      const first =
        trigger && this.closest('section')?.getAttribute('aria-label') === 'p1'
      const rect = isPanel
        ? {
            left: 0,
            top: 0,
            right: PANEL.width,
            bottom: PANEL.height,
            width: PANEL.width,
            height: PANEL.height,
          }
        : first
          ? {
              ...box,
              width: box.right - box.left,
              height: box.bottom - box.top,
            }
          : trigger
            ? {
                left: 100,
                top: 300,
                right: 220,
                bottom: 340,
                width: 120,
                height: 40,
              }
            : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }
      return { ...rect, x: rect.left, y: rect.top, toJSON: () => rect }
    },
  )
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('style')
  await i18next.changeLanguage('en')
})

const add = (part: string) =>
  within(screen.getByRole('region', { name: part })).getByRole('button', {
    name: en.items.add,
  })
const panel = () => screen.queryByRole('list', { name: en.items.picker.label })
// The first entry, "Theory" (the picker has two); busy, its name reads "Adding…".
const entries = () => within(panel()!).getAllByRole('button')
const entry = () => entries()[0]

function open(part = 'p1') {
  fireEvent.click(add(part))
}

function scrollBy(dy: number) {
  box = { ...box, top: box.top - dy, bottom: box.bottom - dy }
  act(() => {
    window.dispatchEvent(new Event('scroll'))
  })
}

test('[web-content-items/R2-S1] The closed picker is the quiet "Add item" with aria-expanded false and the panel it names, and no panel is rendered', () => {
  render(<Harness />)
  const button = add('p1')
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(button.getAttribute('aria-controls')).toBeTruthy()
  expect(button.querySelector('svg')).not.toBeNull()
  expect(panel()).toBeNull()
  expect(
    document.getElementById(button.getAttribute('aria-controls')!),
  ).toBeNull()
})

test('[web-content-items/R2-S2] From 64rem the popover opens one space-adjacent right of the button, top aligned, with two entries, Theory having focus', () => {
  setWide(true)
  render(<Harness />)
  open()
  const button = add('p1')
  expect(button.getAttribute('aria-expanded')).toBe('true')
  const list = panel()!
  const floating = list.parentElement!
  expect(floating.id).toBe(button.getAttribute('aria-controls'))
  expect(floating.hasAttribute('data-floating')).toBe(true)
  expect(floating.style.left).toBe('224px')
  expect(floating.style.top).toBe('200px')
  expect(floating.dataset.side).toBe('below')
  const buttons = within(list).getAllByRole('button')
  expect(buttons).toHaveLength(2)
  expect(buttons[0].textContent).toContain(en.items.types.theory.full)
  expect(buttons[0].textContent).toContain(en.items.types.theory.description)
  expect(buttons[0].querySelector('svg')).not.toBeNull()
  expect(buttons[1].textContent).toContain(en.items.types.gapFill.full)
  expect(buttons[1].textContent).toContain(en.items.types.gapFill.description)
  expect(buttons[1].querySelector('svg')).not.toBeNull()
  expect(document.activeElement).toBe(buttons[0])
})

test('[web-content-items/R2-S3] The popover flips up when there is no room below: its bottom edge is level with the button and it is inside the viewport', () => {
  setWide(true)
  box = { left: 100, top: 740, right: 220, bottom: 780 }
  render(<Harness />)
  open()
  const floating = panel()!.parentElement!
  expect(floating.dataset.side).toBe('above')
  expect(floating.style.left).toBe('224px')
  const top = parseFloat(floating.style.top)
  expect(top + PANEL.height).toBe(780)
  expect(top).toBeGreaterThanOrEqual(8)
})

test('[web-content-items/R2-S6] The idle popover closes when "Add item" scrolls out, focus on "Add item"', () => {
  setWide(true)
  render(<Harness />)
  open()
  scrollBy(500)
  expect(panel()).toBeNull()
  expect(add('p1').getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(add('p1'))
})

test('[web-content-items/R2-S7] Below 64rem the picker is an inline panel right after the button, not floating, with focus on its entry', () => {
  render(<Harness />)
  open()
  const floating = panel()!.parentElement!
  expect(floating.hasAttribute('data-floating')).toBe(false)
  expect(floating.style.left).toBe('')
  expect(floating.style.top).toBe('')
  // the panel follows the button in the DOM, in the same block
  expect(add('p1').nextElementSibling).toBe(floating)
  expect(document.activeElement).toBe(entry())
})

test.each([true, false])(
  '[web-content-items/R2-S8] Escape closes the picker and returns focus to "Add item" (wide: %s)',
  (wide) => {
    setWide(wide)
    render(<Harness />)
    open()
    fireEvent.keyDown(entry(), { key: 'Escape' })
    expect(panel()).toBeNull()
    expect(add('p1').getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(add('p1'))
  },
)

test('[web-content-items/R2-S9] Tab out of the picker closes it and focus goes on to the next control; Shift+Tab ends on "Add item"', () => {
  render(<Harness />)
  open()
  // what the key does natively: it moves focus, and the panel sees it leave
  act(() => screen.getByRole('button', { name: 'Next' }).focus())
  expect(panel()).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Next' }),
  )
  open()
  act(() => add('p1').focus())
  expect(panel()).toBeNull()
  expect(add('p1').getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(add('p1'))
})

test('[web-content-items/R2-S13] A pointer press on an entry is no Tab out: where the press moves focus to the page (Safari), the panel stays open until the click picks', () => {
  render(<Harness />)
  open()
  // a press inside the panel: the browser takes focus from the entry before the click
  fireEvent.pointerDown(entry())
  act(() => screen.getByRole('button', { name: 'Next' }).focus())
  expect(panel()).not.toBeNull()
  fireEvent.pointerUp(entry())
  fireEvent.click(entry())
  expect(picked).toHaveBeenCalledTimes(1)
  expect(picked).toHaveBeenCalledWith('theory', 'p1')
})

test('[web-content-items/R2-S10] A press outside the picker closes it, sends nothing and is not consumed', () => {
  setWide(true)
  render(<Harness />)
  for (const target of [
    screen.getByRole('button', { name: 'Row' }),
    document.body,
  ]) {
    open()
    const seen = vi.fn()
    target.addEventListener('pointerdown', seen, { once: true })
    const press = new Event('pointerdown', { bubbles: true, cancelable: true })
    act(() => {
      target.dispatchEvent(press)
    })
    expect(panel()).toBeNull()
    expect(add('p1').getAttribute('aria-expanded')).toBe('false')
    expect(press.defaultPrevented).toBe(false)
    expect(seen).toHaveBeenCalledTimes(1)
  }
  expect(picked).not.toHaveBeenCalled()
})

test('[web-content-items/R2-S10] Below 64rem the inline panel stays through the pointerdown and closes on the click, which is not consumed', () => {
  setWide(false)
  render(<Harness />)
  for (const target of [
    screen.getByRole('button', { name: 'Row' }),
    document.body,
  ]) {
    open()
    fireEvent.pointerDown(target)
    // the tapped control takes focus from the entry: the panel is not closed by that
    fireEvent.blur(entry(), { relatedTarget: target })
    expect(panel()).not.toBeNull()
    const seen = vi.fn()
    target.addEventListener('click', seen, { once: true })
    const click = new Event('click', { bubbles: true, cancelable: true })
    act(() => {
      target.dispatchEvent(click)
    })
    expect(panel()).toBeNull()
    expect(add('p1').getAttribute('aria-expanded')).toBe('false')
    expect(click.defaultPrevented).toBe(false)
    expect(seen).toHaveBeenCalledTimes(1)
  }
  expect(picked).not.toHaveBeenCalled()
})

test('[web-content-items/R2-S11] Pressing "Add item" again closes the picker and focus stays on it', () => {
  render(<Harness />)
  open()
  // a press: the button takes focus first, then the click comes
  fireEvent.pointerDown(add('p1'))
  act(() => add('p1').focus())
  expect(panel()).not.toBeNull()
  fireEvent.pointerUp(add('p1'))
  fireEvent.click(add('p1'))
  expect(panel()).toBeNull()
  expect(add('p1').getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(add('p1'))
})

test("[web-content-items/R2-S12] Opening the picker of another part closes the first, and focus is on the second panel's entry", () => {
  render(<Harness />)
  open('p1')
  open('p2')
  expect(add('p1').getAttribute('aria-expanded')).toBe('false')
  expect(add('p2').getAttribute('aria-expanded')).toBe('true')
  expect(
    screen.getAllByRole('list', { name: en.items.picker.label }),
  ).toHaveLength(1)
  expect(
    within(screen.getByRole('region', { name: 'p2' })).getByRole('list'),
  ).toBe(panel())
  expect(document.activeElement).toBe(entry())
})

test('[web-content-items/R2-S20] The panel follows its button in the DOM, so Tab goes from the button to the entry and on; no key handler but Escape', () => {
  render(<Harness />)
  open()
  const controls = Array.from(document.querySelectorAll('button')).map(
    (button) => button.textContent,
  )
  expect(controls.slice(0, 4)).toEqual([
    'Row',
    en.items.add,
    expect.stringContaining(en.items.types.theory.full),
    expect.stringContaining(en.items.types.gapFill.full),
  ])
  expect(controls.at(-1)).toBe('Next')
  // Enter and Space are the native button's: only a click picks, a key down alone does not
  fireEvent.keyDown(entry(), { key: 'Enter' })
  fireEvent.keyDown(entry(), { key: ' ' })
  expect(picked).not.toHaveBeenCalled()
  fireEvent.click(entry())
  expect(picked).toHaveBeenCalledWith('theory', 'p1')
})

test('[web-content-items/R2-S22] The popover follows its button while the page scrolls, and closes only when the button leaves the visible area', () => {
  setWide(true)
  render(<Harness />)
  open()
  const floating = panel()!.parentElement!
  scrollBy(40)
  expect(panel()).not.toBeNull()
  expect(floating.style.top).toBe('160px')
  expect(floating.style.left).toBe('224px')
  // the window is resized: the panel is placed again
  box = { left: 100, top: 160, right: 300, bottom: 200 }
  act(() => {
    window.dispatchEvent(new Event('resize'))
  })
  expect(floating.style.left).toBe('304px')
  scrollBy(1000)
  expect(panel()).toBeNull()
})

test('[web-content-items/R2-S23] While a create runs the panel is locked: Escape, a press outside, "Add item", Tab, the button scrolling out and crossing 64rem keep it open', () => {
  setWide(true)
  render(<Harness />)
  open()
  act(() => api.begin('theory'))
  const pressed = entry()
  expect(pressed.getAttribute('aria-busy')).toBe('true')
  expect(pressed.textContent).toContain(en.items.adding)
  expect((pressed as HTMLButtonElement).disabled).toBe(true)

  const stillOpen = () => {
    expect(panel()).not.toBeNull()
    expect(add('p1').getAttribute('aria-expanded')).toBe('true')
  }
  fireEvent.keyDown(pressed, { key: 'Escape' })
  stillOpen()
  act(() => {
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  })
  stillOpen()
  fireEvent.click(add('p1'))
  stillOpen()
  act(() => screen.getByRole('button', { name: 'Next' }).focus())
  stillOpen()
  scrollBy(1000)
  stillOpen()
  // a locked picker also takes no change of the page's other pickers
  fireEvent.click(add('p2'))
  stillOpen()
  expect(add('p2').getAttribute('aria-expanded')).toBe('false')
  // crossing 64rem: the panel takes the placement of the new width and stays busy
  act(() => setWide(false))
  stillOpen()
  const floating = panel()!.parentElement!
  expect(floating.hasAttribute('data-floating')).toBe(false)
  expect(entry().getAttribute('aria-busy')).toBe('true')
  expect(picked).not.toHaveBeenCalled()

  // it fails: the panel stays with the banner, the entries are enabled again
  act(() => api.fail(en.errors.ITEM_LIMIT_REACHED))
  expect(screen.getByRole('alert').textContent).toBe(
    en.errors.ITEM_LIMIT_REACHED,
  )
  expect((entry() as HTMLButtonElement).disabled).toBe(false)
  // it succeeds: the panel closes
  act(() => api.finish())
  expect(panel()).toBeNull()
})

test('[web-content-items/R2-S24] A panel reopened after a failure has no banner and every entry is idle', () => {
  render(<Harness />)
  open()
  act(() => api.begin('theory'))
  act(() => api.fail(en.errors.ITEM_LIMIT_REACHED))
  expect(screen.getByRole('alert')).not.toBeNull()
  fireEvent.keyDown(entry(), { key: 'Escape' })
  expect(panel()).toBeNull()
  open()
  expect(screen.queryByRole('alert')).toBeNull()
  expect((entry() as HTMLButtonElement).disabled).toBe(false)
  expect(entry().getAttribute('aria-busy')).toBeNull()
  expect(entry().textContent).toContain(en.items.types.theory.full)
  expect(document.activeElement).toBe(entry())
})

test('[web-content-items/R2-S25] Crossing 64rem with an idle panel open closes it, in both directions, focus on "Add item"', () => {
  setWide(true)
  render(<Harness />)
  open()
  act(() => setWide(false))
  expect(panel()).toBeNull()
  expect(add('p1').getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(add('p1'))
  open()
  expect(panel()).not.toBeNull()
  act(() => setWide(true))
  expect(panel()).toBeNull()
  expect(document.activeElement).toBe(add('p1'))
})

test('[web-content-items/R2-S26] While a create runs, the press on another part\'s "Add item" is ignored and nothing is requested', () => {
  render(<Harness />)
  open()
  act(() => api.begin('theory'))
  fireEvent.click(add('p2'))
  expect(add('p2').getAttribute('aria-expanded')).toBe('false')
  expect(add('p1').getAttribute('aria-expanded')).toBe('true')
  expect(picked).not.toHaveBeenCalled()
})

test('The picker names and describes its types in Russian', async () => {
  await i18next.changeLanguage('ru')
  render(<Harness />)
  fireEvent.click(
    within(screen.getByRole('region', { name: 'p1' })).getByRole('button', {
      name: ru.items.add,
    }),
  )
  const list = screen.getByRole('list', { name: ru.items.picker.label })
  const [theory, gapFill] = within(list).getAllByRole('button')
  expect(theory.textContent).toContain(ru.items.types.theory.description)
  expect(gapFill.textContent).toContain(ru.items.types.gapFill.description)
})
