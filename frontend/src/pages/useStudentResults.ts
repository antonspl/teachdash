import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import { getCourse } from '../api/courses'
import { listStudentResults, type StudentResult } from '../api/studentResults'

type Page = 'loading' | 'failed' | 'notFound' | 'ready'

type State = {
  // The lesson this state belongs to; another key reads as loading again.
  key: string
  page: Page
  // "Try again" is pending.
  retrying: boolean
  results: StudentResult[]
  // The content language from the course (target, else instruction); undefined when the course
  // request failed other than 404.
  language?: string
  // Set once a retry has ended with the page ready or not found: the page moves focus to its
  // `h1`. `seq` changes with every move.
  focus?: { seq: number }
}

function isNotFound(failure: unknown) {
  return failure instanceof ApiError && failure.status === 404
}

// The loader of the teacher's results page: the answers and the course (for the content
// language) load together. A 404 of either is `notFound`; any other failure of the answers is
// `failed` with a retry that reads both again; a failure of the course alone is tolerated (the
// content then takes the UI language and carries no `lang`). A 401 is handled by the API client
// (the session-ended flow), so here it only marks the request as failed.
export function useStudentResults(
  courseId: string,
  studentId: string,
  lessonId: string,
) {
  const key = `${courseId}/${studentId}/${lessonId}`
  const [state, setState] = useState<State>({
    key,
    page: 'loading',
    retrying: false,
    results: [],
  })
  const mounted = useRef(false)
  // The newest load; an answer of an older one is dropped.
  const generation = useRef(0)
  const retrying = useRef(false)
  const focusSeq = useRef(0)

  const load = useCallback(
    async (isRetry: boolean) => {
      const gen = ++generation.current
      const [answers, course] = await Promise.allSettled([
        listStudentResults(courseId, studentId, lessonId),
        getCourse(courseId),
      ])
      if (!mounted.current || gen !== generation.current) return
      const missing = [answers, course].some(
        (result) => result.status === 'rejected' && isNotFound(result.reason),
      )
      const language =
        course.status === 'fulfilled'
          ? (course.value.targetLanguage ?? course.value.instructionLanguage)
          : undefined
      if (missing) {
        setState({
          key,
          page: 'notFound',
          retrying: false,
          results: [],
          focus: isRetry ? { seq: ++focusSeq.current } : undefined,
        })
      } else if (answers.status === 'rejected') {
        // A failed retry keeps focus on "Try again": no focus move.
        setState({
          key,
          page: 'failed',
          retrying: false,
          results: [],
          language,
        })
      } else {
        setState({
          key,
          page: 'ready',
          retrying: false,
          results: answers.value,
          language,
          focus: isRetry ? { seq: ++focusSeq.current } : undefined,
        })
      }
    },
    [courseId, studentId, lessonId, key],
  )

  useEffect(() => {
    mounted.current = true
    void load(false)
    return () => {
      mounted.current = false
    }
  }, [load])

  // A second press while one is pending sends nothing.
  const retry = useCallback(async () => {
    if (retrying.current) return
    retrying.current = true
    setState((current) => ({ ...current, retrying: true }))
    try {
      await load(true)
    } finally {
      retrying.current = false
    }
  }, [load])

  const current = state.key === key ? state : undefined
  return {
    page: current?.page ?? 'loading',
    retrying: current?.retrying ?? false,
    results: current?.results ?? [],
    contentLanguage: current?.language,
    focus: current?.focus,
    retry,
  }
}
