import type { RefObject } from 'react'
import { IconButton } from './IconButton'
import { Title } from './Title'
import styles from './TitleBar.module.css'

export type Back = {
  label: string
  onClick: () => void
  avoidBelow: RefObject<HTMLElement | null>
}

export function TitleBar({
  title,
  back,
  reading,
}: {
  title: string
  back?: Back
  reading?: boolean
}) {
  return (
    <div className={reading ? `${styles.bar} ${styles.reading}` : styles.bar}>
      {back && (
        <IconButton
          icon="chevLeft"
          labelKey="titleBar.back"
          labelContext={back.label}
          avoidBelow={back.avoidBelow}
          data-frame-back
          onClick={back.onClick}
        />
      )}
      <div className={styles.text}>
        {back && <p className={styles.parent}>{back.label}</p>}
        <Title tabIndex={-1} noMargin={!reading}>
          {title}
        </Title>
      </div>
    </div>
  )
}
