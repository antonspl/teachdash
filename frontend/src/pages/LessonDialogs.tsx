import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../api/client'
import {
  createLesson,
  deleteLesson,
  renameLesson,
  type Lesson,
} from '../api/lessons'
import { Button } from '../ui/Button'
import { Dialog, DialogActions } from '../ui/Dialog'
import { Form } from '../ui/Form'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextInput } from '../ui/TextInput'
import { useFieldErrors } from '../ui/useFieldErrors'
import { useRefocusAfterError, useSubmit } from './useSubmit'

// One Title field and no title rules of its own: the backend's codes are shown under it.
function LessonTitleDialog({
  heading,
  initialTitle,
  submitLabel,
  busyLabel,
  opener,
  send,
  onCancel,
  onNotFound,
}: {
  heading: string
  initialTitle: string
  submitLabel: string
  busyLabel: string
  opener: HTMLElement
  send: (title: string) => Promise<void>
  onCancel: () => void
  onNotFound: () => void
}) {
  const { t } = useTranslation()
  const [title, setTitle] = useState(initialTitle)
  const titleRef = useRef<HTMLInputElement>(null)
  const fieldErrors = useFieldErrors([
    { key: 'title', backend: 'title', ref: titleRef },
  ])
  const { errors } = fieldErrors
  const { error, submitting, inFlight, run } = useSubmit()
  useRefocusAfterError(titleRef, error, submitting)

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current) {
      return
    }
    fieldErrors.clearAll()
    void run(
      () => send(title),
      (failure) => {
        if (failure instanceof ApiError && failure.status === 404) {
          onNotFound()
          return true
        }
        return failure instanceof ApiError && fieldErrors.place(failure)
      },
    )
  }

  return (
    <Dialog
      title={heading}
      returnFocusTo={opener}
      initialFocus={titleRef}
      onCancel={() => {
        if (!inFlight.current) {
          onCancel()
        }
      }}
      // The browser closed it anyway: unmount it, or keep it open while the request runs.
      onClose={onCancel}
      busy={submitting}
    >
      <Form noValidate onSubmit={onSubmit}>
        <TextInput
          label={t('lessons.create.titleLabel')}
          required
          value={title}
          onChange={(value) => {
            setTitle(value)
            fieldErrors.clear('title')
          }}
          error={errors.title}
          inputRef={titleRef}
        />
        {error ? <StatusMessage tone="danger">{error}</StatusMessage> : null}
        <DialogActions>
          <Button variant="secondary" disabled={submitting} onClick={onCancel}>
            {t('lessons.create.cancel')}
          </Button>
          <Button type="submit" busy={submitting} busyLabel={busyLabel}>
            {submitLabel}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}

export function CreateLessonDialog({
  courseId,
  opener,
  onCancel,
  onCreated,
  onNotFound,
}: {
  courseId: string
  opener: HTMLElement
  onCancel: () => void
  onCreated: (lesson: Lesson) => void
  onNotFound: () => void
}) {
  const { t } = useTranslation()
  return (
    <LessonTitleDialog
      heading={t('lessons.create.title')}
      initialTitle=""
      submitLabel={t('lessons.create.submit')}
      busyLabel={t('lessons.create.submitting')}
      opener={opener}
      send={async (title) => onCreated(await createLesson(courseId, title))}
      onCancel={onCancel}
      onNotFound={onNotFound}
    />
  )
}

export function RenameLessonDialog({
  courseId,
  lesson,
  opener,
  onCancel,
  onRenamed,
  onGone,
}: {
  courseId: string
  lesson: Lesson
  opener: HTMLElement
  onCancel: () => void
  onRenamed: (lesson: Lesson) => void
  onGone: () => void
}) {
  const { t } = useTranslation()
  return (
    <LessonTitleDialog
      heading={t('lessons.rename.title')}
      initialTitle={lesson.title}
      submitLabel={t('lessons.rename.submit')}
      busyLabel={t('lessons.rename.submitting')}
      opener={opener}
      send={async (title) =>
        onRenamed(await renameLesson(courseId, lesson.id, title))
      }
      onCancel={onCancel}
      onNotFound={onGone}
    />
  )
}

export function DeleteLessonDialog({
  courseId,
  lesson,
  opener,
  onCancel,
  onDeleted,
  onGone,
}: {
  courseId: string
  lesson: Lesson
  opener: HTMLElement
  onCancel: () => void
  onDeleted: () => void
  onGone: () => void
}) {
  const { t } = useTranslation()
  const keep = useRef<HTMLButtonElement>(null)
  const { error, submitting, inFlight, run } = useSubmit()
  // The delete button leaves focus when it is disabled; bring it back into the dialog.
  useRefocusAfterError(keep, error, submitting)

  function onConfirm() {
    void run(
      async () => {
        await deleteLesson(courseId, lesson.id)
        onDeleted()
      },
      (failure) => {
        if (failure instanceof ApiError && failure.status === 404) {
          onGone()
          return true
        }
        return false
      },
    )
  }

  return (
    <Dialog
      title={t('lessons.delete.title', { title: lesson.title })}
      returnFocusTo={opener}
      initialFocus={keep}
      onCancel={() => {
        if (!inFlight.current) {
          onCancel()
        }
      }}
      onClose={onCancel}
      busy={submitting}
    >
      <Text>{t('lessons.delete.body')}</Text>
      {error ? <StatusMessage tone="danger">{error}</StatusMessage> : null}
      <DialogActions>
        <Button
          ref={keep}
          variant="secondary"
          disabled={submitting}
          onClick={onCancel}
        >
          {t('lessons.delete.cancel')}
        </Button>
        <Button
          variant="danger"
          busy={submitting}
          busyLabel={t('lessons.delete.confirming')}
          onClick={onConfirm}
        >
          {t('lessons.delete.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
