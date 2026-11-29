import i18next from 'i18next'
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import en from '../../src/i18n/en.json'
import '../../src/styles/base.css'
import '../../src/styles/tokens.css'
import { IconButton } from '../../src/ui/IconButton'
import { Menu } from '../../src/ui/Menu'
import styles from './menuFixture.module.css'

const wideLayout = window.matchMedia('(min-width: 64rem)')
const copy =
  document.documentElement.lang === 'ru'
    ? {
        before: 'До меню',
        after: 'После меню',
        label: 'Меню',
        tooltip: 'Действия меню',
        name: 'Анна Петрова',
        role: 'Учитель',
        stay: 'Остаться на странице',
        language: 'Посмотреть дополнительные настройки языка интерфейса',
        go: 'Перейти к следующему разделу',
        destination: 'Следующий раздел',
      }
    : {
        before: 'Before menu',
        after: 'After menu',
        label: 'Menu',
        tooltip: 'Menu actions',
        name: 'Anna Petrova',
        role: 'Teacher',
        stay: 'Keep this view',
        language: 'See additional interface language settings',
        go: 'Go to the next view',
        destination: 'Next view',
      }

function subscribe(listener: () => void) {
  wideLayout.addEventListener('change', listener)
  return () => wideLayout.removeEventListener('change', listener)
}

const i18n = i18next.createInstance()
void i18n.init({ lng: 'en', resources: { en: { translation: en } } })

function MenuFixture({ competingTooltip }: { competingTooltip: boolean }) {
  const wide = useSyncExternalStore(subscribe, () => wideLayout.matches)
  const [sameViewSelections, setSameViewSelections] = useState(0)
  const [destinationSelections, setDestinationSelections] = useState(0)
  const destination = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    if (destinationSelections) destination.current?.focus()
  }, [destinationSelections])

  return (
    <main
      className={styles.fixture}
      data-same-view-selections={sameViewSelections}
      data-destination-selections={destinationSelections}
    >
      <div className={styles.controls}>
        <input type="text" aria-label={copy.before} />
        <Menu
          label={copy.label}
          tooltip={copy.tooltip}
          name={copy.name}
          roleLabel={copy.role}
          placement={wide ? 'right' : 'above'}
          groups={[
            {
              id: 'preferences',
              actions: [
                {
                  id: 'stay',
                  label: copy.stay,
                  icon: 'check',
                  onSelect: (opener) => {
                    setSameViewSelections((count) => count + 1)
                    opener.focus()
                  },
                },
                {
                  id: 'language',
                  label: copy.language,
                  icon: 'globe',
                  onSelect: (opener) => opener.focus(),
                },
              ],
            },
            {
              id: 'navigation',
              actions: [
                {
                  id: 'go',
                  label: copy.go,
                  icon: 'profile',
                  href: '#destination',
                  onSelect: (_, event) => {
                    event.preventDefault()
                    setDestinationSelections((count) => count + 1)
                  },
                },
              ],
            },
          ]}
        />
        <input type="text" aria-label={copy.after} />
      </div>
      {competingTooltip && (
        <I18nextProvider i18n={i18n}>
          <IconButton icon="close" labelKey="ui.closeDialog" />
        </I18nextProvider>
      )}
      {destinationSelections > 0 && (
        <h1 id="destination" ref={destination} tabIndex={-1}>
          {copy.destination}
        </h1>
      )}
    </main>
  )
}

const container = document.getElementById('fixture')!
createRoot(container).render(
  <MenuFixture
    competingTooltip={container.dataset.competingTooltip === 'true'}
  />,
)
