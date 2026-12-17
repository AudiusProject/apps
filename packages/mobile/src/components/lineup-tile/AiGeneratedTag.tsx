import { useTrack } from '@audius/common/api'
import type { ID } from '@audius/common/models'

import { IconSparkles, IconText } from '@audius/harmony-native'

const messages = {
  aiGenerated: 'AI-Generated'
}

export const AiGeneratedTag = ({ trackId }: { trackId?: ID }) => {
  const { data: isAiLabeled } = useTrack(trackId, {
    select: (track) => !!track.is_ai_labeled,
    enabled: !!trackId
  })
  if (!isAiLabeled) return null
  return (
    <IconText icons={[{ icon: IconSparkles }]}>{messages.aiGenerated}</IconText>
  )
}
