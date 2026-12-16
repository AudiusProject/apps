import { Id } from '@audius/sdk'
import { useMutation } from '@tanstack/react-query'

import { useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models/Identifiers'

import { useCurrentUserId } from '../users/account/useCurrentUserId'

type AppealAiLabelArgs = {
  trackId: ID
}

/**
 * Lets an artist ask for a second look at an AI-generated label that a
 * reviewer confirmed. The label stays until a reviewer decides again.
 */
export const useAppealAiLabel = () => {
  const { audiusSdk } = useQueryContext()
  const { data: currentUserId } = useCurrentUserId()

  return useMutation({
    mutationFn: async ({ trackId }: AppealAiLabelArgs) => {
      if (!currentUserId) throw new Error('User ID is required')
      const sdk = await audiusSdk()
      return await sdk.tracks.appealTrackAIReview({
        trackId: Id.parse(trackId),
        userId: Id.parse(currentUserId)
      })
    }
  })
}
