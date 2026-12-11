import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router'
import { ApiError } from '../api/client'
import { getCourse } from '../api/courses'
import { listLessons, type Lesson } from '../api/lessons'
import { listParts, type Part } from '../api/parts'
import { FrameBanner } from '../ui/AppFrame'
import { BuilderHeader } from '../ui/BuilderHeader'
import { Button } from '../ui/Button'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { LessonTree, type TreeParts } from '../ui/LessonTree'
import { BuilderBody, Page } from '../ui/Page'
import { PartHead, PartList } from '../ui/PartOutline'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import { TreeDrawer, TreePane } from '../ui/TreePane'
import { TREE_IN_PLACE_QUERY, useMediaQuery } from '../ui/useMediaQuery'
import { useLessonTree } from './useLessonTree'

// What the link that opened the page passes: the titles, so the h1 and the course name exist
// at navigation time, and the part to pick once the parts have loaded (R9-S12).
type LinkState = { title?: string; courseTitle?: string; partId?: string }

function readState(state: unknown): LinkState {
  const raw = (state ?? {}) as Record<string, unknown>
  const text = (value: unknown) =>
    typeof value === 'string' && value !== '' ? value : undefined
  return {
    title: text(raw.title),
    courseTitle: text(raw.courseTitle),
    partId: text(raw.partId),
  }
}

function isNotFound(failure: unknown) {
  return failure instanceof ApiError && failure.status === 404
}

export function LessonPage() {
  const { courseId = '', lessonId = '' } = useParams()
  // Another lesson or course starts a fresh page state.
  return (
    <LessonView
      key={`${courseId}/${lessonId}`}
      courseId={courseId}
      lessonId={lessonId}
    />
  )
}

function LessonView({
  courseId,
  lessonId,
}: {
  courseId: string
  lessonId: string
}) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const wide = useOutletContext<boolean>()
  const inPlace = useMediaQuery(TREE_IN_PLACE_QUERY)
  const linkState = readState(location.state)
  const treeId = useId()

  const [course, setCourse] = useState<{ title?: string; failed: boolean }>()
  const [lessons, setLessons] = useState<Lesson[]>()
  const [parts, setParts] = useState<Part[]>()
  const [lessonsFailed, setLessonsFailed] = useState(false)
  const [partsFailed, setPartsFailed] = useState(false)
  const [gone, setGone] = useState(false)
  const [retrying, setRetrying] = useState(false)
  // "Hide" is a state of this page: another lesson or a return starts shown (R9-S10).
  const [hidden, setHidden] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const mounted = useRef(false)
  const loadSeq = useRef(0)
  // Set once the person has acted (Try again), so a not-found that follows is a view change.
  const acted = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  // Slice 3's "Add part" button takes this ref; until it exists focus falls back to the h1.
  const addButton = useRef<HTMLButtonElement>(null)
  const showButton = useRef<HTMLButtonElement>(null)
  const hideButton = useRef<HTMLButtonElement>(null)
  const currentLink = useRef<HTMLAnchorElement>(null)
  const body = useRef<HTMLDivElement>(null)
  // The part heads by id, to scroll to them and focus them.
  const [heads] = useState(() => new Map<string, HTMLHeadingElement>())
  // Focus to give once the render that follows has finished.
  const pendingFocus = useRef<() => void>(undefined)

  // The course, the lessons and the parts load together. A 404 from any is the not-found
  // state, any other failure of the lessons or the parts is the load error, and a failure of
  // the course alone only means the course name falls back to "Course". Only the newest load
  // may change the state, and none after unmount.
  async function load(): Promise<boolean> {
    const seq = ++loadSeq.current
    const [courseResult, lessonsResult, partsResult] = await Promise.allSettled(
      [
        getCourse(courseId),
        listLessons(courseId),
        listParts(courseId, lessonId),
      ],
    )
    if (!mounted.current || seq !== loadSeq.current) {
      return true
    }
    setCourse(
      courseResult.status === 'fulfilled'
        ? { title: courseResult.value.title, failed: false }
        : { failed: true },
    )
    const results = [courseResult, lessonsResult, partsResult]
    const missing = results.some(
      (result) => result.status === 'rejected' && isNotFound(result.reason),
    )
    setGone(missing)
    if (lessonsResult.status === 'fulfilled') {
      setLessons(lessonsResult.value)
    }
    if (partsResult.status === 'fulfilled') {
      setParts(partsResult.value)
    }
    const lessonsBad = lessonsResult.status === 'rejected'
    const partsBad = partsResult.status === 'rejected'
    setLessonsFailed(lessonsBad && !missing)
    setPartsFailed(partsBad && !missing)
    return !missing && !lessonsBad && !partsBad
  }

  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load()
    return () => {
      mounted.current = false
    }
    // The page is keyed by course and lesson: it loads once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function retry() {
    if (retrying) return
    acted.current = true
    const hadFocus = document.activeElement === retryButton.current
    setRetrying(true)
    const loaded = await load()
    if (!mounted.current) return
    setRetrying(false)
    if (loaded && hadFocus) {
      // The retry button is gone; "Add part" (or the h1 until it exists) takes the focus.
      pendingFocus.current = () =>
        (addButton.current ?? heading.current)?.focus()
    }
  }

  const lesson = lessons?.find((item) => item.id === lessonId)
  const notFound = gone || (lessons !== undefined && lesson === undefined)
  const loadError = lessonsFailed || partsFailed
  const title = notFound
    ? t('parts.pageTitleFallback')
    : (lesson?.title ?? linkState.title ?? t('parts.pageTitleFallback'))
  const loadedCourseTitle = course?.failed ? undefined : course?.title
  const courseName =
    loadedCourseTitle ??
    (course === undefined ? linkState.courseTitle : undefined) ??
    t('tree.course')
  const currentParts: TreeParts = partsFailed
    ? { status: 'error' }
    : parts
      ? { status: 'ok', parts }
      : { status: 'loading' }
  const tree = useLessonTree(courseId, lessonId, currentParts)

  const lessonHref = (id: string) =>
    `/teacher/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(id)}`
  const courseHref = `/teacher/courses/${encodeURIComponent(courseId)}`
  // The tree is in place from 80rem unless hidden, a drawer from 64rem, absent below.
  const treeShown = wide && !notFound
  const treeInPlace = treeShown && inPlace && !hidden
  const showButtonShown = treeShown && !treeInPlace
  const drawerShown = treeShown && !inPlace && drawerOpen

  // Focus that waits for the render of the state it follows.
  useEffect(() => {
    pendingFocus.current?.()
    pendingFocus.current = undefined
  })

  // A reload that finds the lesson gone removes the focused button: the h1 takes the focus.
  useEffect(() => {
    if (notFound && acted.current && document.activeElement === document.body) {
      heading.current?.focus()
    }
  }, [notFound])

  function scrollToHead(partId: string, focus = true) {
    const head = heads.get(partId)
    if (!head) return false
    head.scrollIntoView({ block: 'start' })
    if (focus) head.focus({ preventScroll: true })
    return true
  }

  // The part that the opening link asks for: once the parts have loaded the outline scrolls
  // to its head and focuses it, else the h1 takes the focus; the state is then cleared so Back
  // or a reload does not scroll again (R9-S12).
  const wantedPart = linkState.partId
  useEffect(() => {
    if (!wantedPart || !parts) return
    if (!scrollToHead(wantedPart)) {
      heading.current?.focus()
    }
    void navigate(location.pathname, {
      replace: true,
      state: {
        title: linkState.title,
        courseTitle: linkState.courseTitle,
      },
    })
    // The pick runs once per state that carries a part.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedPart, parts])

  function closeDrawer(then?: () => void) {
    setDrawerOpen(false)
    pendingFocus.current = () => {
      showButton.current?.focus({ preventScroll: true })
      then?.()
    }
  }

  function openLesson(id: string, partId?: string) {
    const target = lessons?.find((item) => item.id === id)
    void navigate(lessonHref(id), {
      state: {
        title: target?.title,
        courseTitle: loadedCourseTitle ?? linkState.courseTitle,
        partId,
      },
    })
  }

  function onPickPart(id: string, partId: string) {
    if (id !== lessonId) {
      openLesson(id, partId)
    } else if (drawerShown) {
      // D5: the drawer closes, the head comes into view and focus returns to "Show lessons".
      closeDrawer(() => void scrollToHead(partId, false))
    } else {
      scrollToHead(partId)
    }
  }

  function onPickLesson(id: string) {
    if (id !== lessonId) {
      openLesson(id)
    } else if (drawerShown) {
      closeDrawer()
    } else {
      window.scrollTo({ top: 0 })
      heading.current?.focus()
    }
  }

  function renderTree(inDrawer: boolean) {
    return (
      <LessonTree
        courseName={courseName}
        lessons={lessons}
        lessonsStatus={lessons ? 'ok' : lessonsFailed ? 'error' : 'loading'}
        currentId={lessonId}
        lessonHref={lessonHref}
        expanded={tree.expanded}
        partsOf={tree.partsOf}
        onToggle={tree.toggle}
        onRetry={(id) =>
          id === lessonId ? void retry() : void tree.reload(id)
        }
        onPickPart={onPickPart}
        onPickLesson={onPickLesson}
        onHide={
          inDrawer
            ? undefined
            : () => {
                setHidden(true)
                pendingFocus.current = () => showButton.current?.focus()
              }
        }
        hideRef={hideButton}
        currentLinkRef={currentLink}
        paneId={treeId}
      />
    )
  }

  return (
    <Page
      layout="builder"
      aside={
        treeInPlace ? (
          <TreePane id={treeId}>{renderTree(false)}</TreePane>
        ) : null
      }
    >
      <BuilderHeader
        title={title}
        titleRef={heading}
        back={
          wide
            ? undefined
            : {
                label: courseName,
                onClick: () => void navigate(courseHref),
                avoidBelow: body,
              }
        }
        course={wide && !treeInPlace && !notFound ? courseName : undefined}
        treeButton={
          showButtonShown ? (
            <Button
              ref={showButton}
              variant="quiet"
              icon="sidebar"
              ariaExpanded={drawerShown}
              ariaControls={treeId}
              onClick={() => {
                if (inPlace) {
                  setHidden(false)
                  pendingFocus.current = () => currentLink.current?.focus()
                } else {
                  setDrawerOpen(true)
                }
              }}
            >
              {t('tree.show')}
            </Button>
          ) : undefined
        }
      />
      <BuilderBody ref={body}>
        <FrameBanner />
        {notFound ? (
          <>
            <StatusMessage tone="danger">
              {t('parts.lessonNotFound')}
            </StatusMessage>
            <Text>
              <TextLink to={courseHref}>{t('parts.toCourse')}</TextLink>
            </Text>
          </>
        ) : loadError ? (
          <ErrorWithRetry
            message={t('parts.loadFailed')}
            retryVariant="secondary"
            busy={retrying}
            retryRef={retryButton}
            onRetry={() => void retry()}
          />
        ) : parts === undefined ? (
          <Text>{t('ui.loading')}</Text>
        ) : parts.length === 0 ? (
          <Text>{t('parts.empty')}</Text>
        ) : (
          <PartList label={t('parts.listLabel')}>
            {parts.map((part) => (
              <PartHead
                key={part.id}
                title={part.title}
                headingRef={(element) => {
                  if (element) {
                    heads.set(part.id, element)
                  } else {
                    heads.delete(part.id)
                  }
                }}
              />
            ))}
          </PartList>
        )}
        {drawerShown ? (
          <TreeDrawer
            id={treeId}
            onClose={() => closeDrawer()}
            initialFocus={currentLink}
          >
            {renderTree(true)}
          </TreeDrawer>
        ) : null}
      </BuilderBody>
    </Page>
  )
}
