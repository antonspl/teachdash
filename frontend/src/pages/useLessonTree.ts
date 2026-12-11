import { useCallback, useEffect, useRef, useState } from 'react'
import { listParts } from '../api/parts'
import type { TreeParts } from '../ui/LessonTree'

// The tree's open lessons and the parts of the lessons other than the current one, which
// load when the lesson is opened. The current lesson's parts are the page's own: they come in
// as `currentParts`, so the tree and the outline never disagree.
export function useLessonTree(
  courseId: string,
  currentId: string,
  currentParts: TreeParts,
) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set([currentId]),
  )
  const [others, setOthers] = useState<Readonly<Record<string, TreeParts>>>({})
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const load = useCallback(
    async (lessonId: string) => {
      setOthers((current) => ({
        ...current,
        [lessonId]: { status: 'loading' },
      }))
      let next: TreeParts
      try {
        const parts = await listParts(courseId, lessonId)
        next = { status: 'ok', parts }
      } catch {
        next = { status: 'error' }
      }
      if (mounted.current) {
        setOthers((current) => ({ ...current, [lessonId]: next }))
      }
    },
    [courseId],
  )

  function toggle(lessonId: string) {
    const opening = !expanded.has(lessonId)
    const next = new Set(expanded)
    if (opening) {
      next.add(lessonId)
      if (lessonId !== currentId && !others[lessonId]) {
        void load(lessonId)
      }
    } else {
      next.delete(lessonId)
    }
    setExpanded(next)
  }

  function partsOf(lessonId: string): TreeParts | undefined {
    return lessonId === currentId ? currentParts : others[lessonId]
  }

  return { expanded, toggle, partsOf, reload: load }
}
