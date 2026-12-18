import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { afterEach, expect, test } from 'vitest'
import { usePendingFocus } from './usePendingFocus'

afterEach(() => {
  cleanup()
})

// What the page shows when the focus runs.
function shown() {
  return document.querySelector('p')?.textContent
}

// The page after a state change: the focus slot is set in the same task as the change.
function Probe({
  seen,
  setInLayout,
}: {
  seen: string[]
  setInLayout?: boolean
}) {
  const pendingFocus = usePendingFocus()
  const [label, setLabel] = useState('old')
  const [armed, setArmed] = useState(false)
  // Set while the passive effect of this very commit is still pending, with a state change
  // that renders next: React flushes that pending effect before the next render.
  useLayoutEffect(() => {
    if (!setInLayout || !armed) return
    pendingFocus.set(() => seen.push(`layout:${shown()}`))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the case under test
    setLabel('new')
    setArmed(false)
  }, [armed, setInLayout, pendingFocus, seen])
  useEffect(() => pendingFocus.run())
  return (
    <>
      <p>{label}</p>
      <button
        onClick={() => {
          pendingFocus.set(() => seen.push(`click:${shown()}`))
          setLabel('new')
        }}
      >
        press
      </button>
      <button onClick={() => setArmed(true)}>arm</button>
      <button onClick={() => setArmed((on) => on)}>idle</button>
    </>
  )
}

test('[web-content-structure/R9-S10] A slot set while the passive effect of an earlier commit is pending waits for the render it follows', () => {
  // given a slot set in the layout phase of a commit, with a state change that renders next
  const seen: string[] = []
  render(<Probe seen={seen} setInLayout />)
  act(() => fireEvent.click(screen.getByText('arm')))

  // then the focus ran once, and after the new render, not against the old DOM
  expect(seen).toEqual(['layout:new'])
})

test('[web-content-structure/R9-S10] A slot set with the state change of a click is consumed once, after the render', () => {
  // given a click that sets the slot and a state change
  const seen: string[] = []
  render(<Probe seen={seen} />)
  act(() => fireEvent.click(screen.getByText('press')))

  // then the focus ran once, with the new state
  expect(seen).toEqual(['click:new'])
  act(() => fireEvent.click(screen.getByText('idle')))
  expect(seen).toEqual(['click:new'])
})

test('[web-content-structure/R9-S10] A slot set on screen inside a passive effect runs in that effect pass, not a commit later', () => {
  // given a passive effect that sets the slot on screen and changes the state
  const seen: string[] = []
  function OnScreen() {
    const pendingFocus = usePendingFocus()
    const [label, setLabel] = useState('old')
    useEffect(() => {
      if (label !== 'old') return
      pendingFocus.setOnScreen(() => seen.push(`effect:${shown()}`))
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the case under test
      setLabel('new')
    }, [label, pendingFocus])
    useEffect(() => pendingFocus.run())
    return <p>{label}</p>
  }
  render(<OnScreen />)

  // then the focus ran once, against the commit the effect belongs to
  expect(seen).toEqual(['effect:old'])
})
