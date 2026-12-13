import { useTranslation } from 'react-i18next'
import { Text } from '../ui/Text'
import type { DeleteImpactState } from './useDeleteImpact'

// The delete dialog's count line: a muted paragraph in a polite status region that is there from
// the first frame. `pluralKey` names the dialog's count sentence (`<key>_one`, `<key>_other`, …);
// a count of 0 leaves the region with no text and no paragraph.
export function DeleteImpactLine({
  impact,
  pluralKey,
}: {
  impact: DeleteImpactState
  pluralKey: string
}) {
  const { t } = useTranslation()
  let text = ''
  if (impact.kind === 'loading') {
    text = t('deleteImpact.loading')
  } else if (impact.kind === 'failed') {
    text = t('deleteImpact.failed')
  } else if (impact.count > 0) {
    text = t(pluralKey, { count: impact.count })
  }
  return <Text live>{text}</Text>
}
