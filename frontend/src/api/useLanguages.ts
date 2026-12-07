import { useCallback, useEffect, useState } from 'react'
import { listContentLanguages, listLanguages } from './languages'

export type Languages = {
  codes: string[]
  failed: boolean
  retry: () => void
}

// Loads the list when the form mounts; no cache beyond the component. `contentOnly` keeps
// the languages a course can use.
export function useLanguages(contentOnly = false): Languages {
  const [codes, setCodes] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const load = contentOnly ? listContentLanguages : listLanguages
    load(controller.signal).then(
      (list) => {
        if (!controller.signal.aborted) {
          setCodes(list)
          setFailed(false)
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setFailed(true)
        }
      },
    )
    return () => controller.abort()
  }, [attempt, contentOnly])

  const retry = useCallback(() => {
    setFailed(false)
    setAttempt((value) => value + 1)
  }, [])

  return { codes, failed, retry }
}
