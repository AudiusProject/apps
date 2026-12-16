import { useTrack } from '@audius/common/api'
import { useFeatureFlag } from '@audius/common/hooks'
import { ID } from '@audius/common/models'
import { FeatureFlags } from '@audius/common/services'
import { IconSparkles, IconText } from '@audius/harmony'

const messages = {
  aiGenerated: 'AI-Generated'
}

/**
 * Shown on tracks the artist marked as AI-generated, or that a reviewer
 * confirmed after listeners flagged them.
 */
export const AiGeneratedTag = ({ trackId }: { trackId: ID }) => {
  const { isEnabled } = useFeatureFlag(FeatureFlags.AI_TRACK_LABELS)
  const { data: isAiLabeled } = useTrack(trackId, {
    select: (track) => !!track.is_ai_labeled
  })
  if (!isEnabled || !isAiLabeled) return null
  return (
    <IconText icons={[{ icon: IconSparkles }]}>{messages.aiGenerated}</IconText>
  )
}
