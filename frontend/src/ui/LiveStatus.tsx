import styles from './LiveStatus.module.css'

// One always-rendered, visually hidden status region: it has to be in the page before its
// text changes, or assistive technology does not announce the change. The owner writes the
// message after a search or a page response and clears it before the next one.
export function LiveStatus({ message }: { message: string }) {
  return (
    <div role="status" className={styles.status}>
      {message}
    </div>
  )
}
