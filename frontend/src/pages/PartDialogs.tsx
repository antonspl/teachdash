import { useTranslation } from 'react-i18next'
import { partDeleteImpact } from '../api/deleteImpact'
import { createPart, deletePart, renamePart, type Part } from '../api/parts'
import { DeleteDialog, TitleDialog } from './LessonDialogs'

// The part dialogs are the lesson dialogs with the part copy: one Title field and no title
// rules of their own, and a confirmation with the affected-student count for the delete.
export function CreatePartDialog({
  courseId,
  lessonId,
  opener,
  onCancel,
  onCreated,
  onNotFound,
}: {
  courseId: string
  lessonId: string
  opener: HTMLElement
  onCancel: () => void
  onCreated: (part: Part) => void
  onNotFound: () => void
}) {
  const { t } = useTranslation()
  return (
    <TitleDialog
      heading={t('parts.create.title')}
      titleLabel={t('parts.create.titleLabel')}
      cancelLabel={t('parts.create.cancel')}
      initialTitle=""
      submitLabel={t('parts.create.submit')}
      busyLabel={t('parts.create.submitting')}
      opener={opener}
      send={async (title) =>
        onCreated(await createPart(courseId, lessonId, title))
      }
      onCancel={onCancel}
      onNotFound={onNotFound}
    />
  )
}

export function RenamePartDialog({
  courseId,
  lessonId,
  part,
  opener,
  onCancel,
  onRenamed,
  onGone,
}: {
  courseId: string
  lessonId: string
  part: Part
  opener: HTMLElement
  onCancel: () => void
  onRenamed: (part: Part) => void
  onGone: () => void
}) {
  const { t } = useTranslation()
  return (
    <TitleDialog
      heading={t('parts.rename.title')}
      titleLabel={t('parts.create.titleLabel')}
      cancelLabel={t('parts.create.cancel')}
      initialTitle={part.title}
      submitLabel={t('parts.rename.submit')}
      busyLabel={t('parts.rename.submitting')}
      opener={opener}
      send={async (title) =>
        onRenamed(await renamePart(courseId, lessonId, part.id, title))
      }
      onCancel={onCancel}
      onNotFound={onGone}
    />
  )
}

export function DeletePartDialog({
  courseId,
  lessonId,
  part,
  opener,
  onCancel,
  onDeleted,
  onGone,
}: {
  courseId: string
  lessonId: string
  part: Part
  opener: HTMLElement
  onCancel: () => void
  onDeleted: () => void
  onGone: () => void
}) {
  const { t } = useTranslation()
  return (
    <DeleteDialog
      heading={t('parts.delete.title', { title: part.title })}
      body={t('parts.delete.body')}
      keepLabel={t('parts.delete.cancel')}
      confirmLabel={t('parts.delete.confirm')}
      busyLabel={t('parts.delete.confirming')}
      opener={opener}
      impact={{
        read: (signal) => partDeleteImpact(courseId, lessonId, part.id, signal),
        pluralKey: 'parts.delete.impact',
      }}
      send={async () => {
        await deletePart(courseId, lessonId, part.id)
        onDeleted()
      }}
      onCancel={onCancel}
      onGone={onGone}
    />
  )
}
