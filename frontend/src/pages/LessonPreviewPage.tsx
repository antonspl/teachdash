import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router'
import { BackLink } from '../ui/BackLink'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { LessonItemView } from '../ui/LessonItemView'
import { Page, PageIntro } from '../ui/Page'
import { Section } from '../ui/Section'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextLink } from '../ui/TextLink'
import { TitleBar } from '../ui/TitleBar'
import { type PreviewPart, useLessonPreview } from './useLessonPreview'

// A title the lesson page passed in the navigation state: only a non-empty string counts.
function stateText(state: unknown, key: 'title' | 'courseTitle') {
  if (typeof state === 'object' && state !== null && key in state) {
    const value = (state as Record<string, unknown>)[key]
    return typeof value === 'string' && value !== '' ? value : undefined
  }
  return undefined
}

export function LessonPreviewPage() {
  const { courseId = '', lessonId = '' } = useParams()
  // Another lesson is another page: nothing of the old one is kept.
  return (
    <Preview
      key={`${courseId}/${lessonId}`}
      courseId={courseId}
      lessonId={lessonId}
    />
  )
}

function Preview({
  courseId,
  lessonId,
}: {
  courseId: string
  lessonId: string
}) {
  const { t, i18n } = useTranslation()
  const wide = useOutletContext<boolean>()
  const navigate = useNavigate()
  const location = useLocation()
  // Read once: the state of the link names the lesson and the course before anything loads.
  const [fromState] = useState(() => ({
    title: stateText(location.state, 'title'),
    courseTitle: stateText(location.state, 'courseTitle'),
  }))
  const preview = useLessonPreview(courseId, lessonId)
  const title = useRef<HTMLHeadingElement>(null)
  const intro = useRef<HTMLDivElement>(null)
  const headings = useRef(new Map<string, HTMLHeadingElement>())

  // A successful retry has removed the pressed button: focus goes to the heading it leaves
  // behind, never to <body> (D15).
  const { focus } = preview
  useLayoutEffect(() => {
    if (!focus) return
    if (focus.target === 'page') title.current?.focus()
    else headings.current.get(focus.partId)?.focus()
  }, [focus])

  const notFound = preview.page === 'notFound'
  const uiLanguage = i18n.resolvedLanguage ?? i18n.language
  const fallback = t('parts.pageTitleFallback')
  const heading = notFound
    ? fallback
    : (fromState.title ?? preview.lessonTitle ?? fallback)
  const lessonName = preview.lessonTitle ?? fromState.title ?? fallback
  const courseName =
    preview.courseTitle ??
    (preview.page === 'loading' ? fromState.courseTitle : undefined) ??
    t('tree.course')
  const lessonHref = `/teacher/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`
  const courseHref = `/teacher/courses/${encodeURIComponent(courseId)}`
  // The course language, else the UI language; with no course the content has no `lang` of its
  // own (D16).
  const lang = preview.contentLanguage ?? uiLanguage

  function renderPart({ part, items }: PreviewPart) {
    return (
      <Section
        key={part.id}
        title={part.title}
        headingRef={(element) => {
          if (element) headings.current.set(part.id, element)
          else headings.current.delete(part.id)
        }}
      >
        {items.status === 'loading' ? (
          <Text>{t('ui.loading')}</Text>
        ) : items.status === 'failed' ? (
          <ErrorWithRetry
            message={t('items.loadFailed')}
            retryVariant="secondary"
            busy={items.retrying}
            onRetry={() => void preview.retryPart(part.id)}
          />
        ) : items.items.length === 0 ? (
          <Text>{t('studentLesson.partEmpty')}</Text>
        ) : (
          items.items.map((item) => (
            <LessonItemView
              key={item.id}
              itemId={item.id}
              type={item.type}
              title={item.title === '' ? null : item.title}
              lang={lang}
              source={{ payload: item.payload }}
            />
          ))
        )}
      </Section>
    )
  }

  return (
    <Page layout="lesson">
      {wide ? (
        <BackLink to={lessonHref}>
          {t('lessonPreview.back', { lesson: lessonName })}
        </BackLink>
      ) : null}
      <TitleBar
        title={heading}
        reading
        titleRef={title}
        back={
          wide
            ? undefined
            : {
                label: courseName,
                target: lessonName,
                onClick: () => void navigate(lessonHref),
                avoidBelow: intro,
              }
        }
      />
      <PageIntro ref={intro}>
        {notFound ? (
          <>
            <StatusMessage tone="danger">
              {t('parts.lessonNotFound')}
            </StatusMessage>
            <Text>
              <TextLink to={courseHref}>{t('parts.toCourse')}</TextLink>
            </Text>
          </>
        ) : (
          <>
            <StatusMessage tone="neutral">
              {t('lessonPreview.notice')}
            </StatusMessage>
            {preview.page === 'loading' ? (
              <Text>{t('ui.loading')}</Text>
            ) : preview.page === 'failed' ? (
              <ErrorWithRetry
                message={t('parts.loadFailed')}
                retryVariant="secondary"
                busy={preview.retrying}
                onRetry={() => void preview.retry()}
              />
            ) : preview.parts.length === 0 ? (
              <Text>{t('studentLesson.empty')}</Text>
            ) : null}
          </>
        )}
      </PageIntro>
      {preview.page === 'ready' ? preview.parts.map(renderPart) : null}
    </Page>
  )
}
