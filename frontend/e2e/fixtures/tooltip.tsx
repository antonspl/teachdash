import i18next from 'i18next'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import en from '../../src/i18n/en.json'
import ru from '../../src/i18n/ru.json'
import '../../src/styles/base.css'
import '../../src/styles/tokens.css'
import { IconButton } from '../../src/ui/IconButton'
import './tooltip.css'

const i18n = i18next.createInstance()
void i18n.init({
  lng: 'en',
  resources: { en: { translation: en }, ru: { translation: ru } },
})

function Fixture() {
  const [disabled, setDisabled] = useState(false)
  const [count, setCount] = useState(0)
  const lowerRow = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function changeLanguage() {
      void i18n.changeLanguage('ru')
    }
    function disable() {
      setDisabled(true)
    }
    document.addEventListener('fixture-language', changeLanguage)
    document.addEventListener('fixture-disable', disable)
    return () => {
      document.removeEventListener('fixture-language', changeLanguage)
      document.removeEventListener('fixture-disable', disable)
    }
  }, [])

  return (
    <I18nextProvider i18n={i18n}>
      <button type="button">Before</button>
      <div id="middle">
        <IconButton
          icon="close"
          labelKey="ui.closeDialog"
          labelContext="Lesson"
          disabled={disabled}
          onClick={() => setCount((value) => value + 1)}
        />
      </div>
      <output aria-label="Activations">{count}</output>
      <div id="top">
        <IconButton icon="close" labelKey="ui.closeDialog" />
      </div>
      <div id="scroll">
        <div id="compact">
          <span>
            <span id="lesson-label">Lesson </span>
            <IconButton
              compact
              icon="close"
              labelKey="ui.closeDialog"
              avoidBelow={lowerRow}
            />
            <span id="lesson-punctuation">.</span>
          </span>
        </div>
        <div id="lower" ref={lowerRow}>
          Next row
        </div>
      </div>
      <button type="button">After</button>
    </I18nextProvider>
  )
}

createRoot(document.body).render(<Fixture />)
