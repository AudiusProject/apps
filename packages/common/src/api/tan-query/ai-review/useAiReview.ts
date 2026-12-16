import { Id } from '@audius/sdk'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models/Identifiers'

import { QUERY_KEYS } from '../queryKeys'
import { getTrackQueryKey } from '../tracks/useTrack'
import { useCurrentUserId } from '../users/account/useCurrentUserId'

export const getAiReviewQueueQueryKey = () => [QUERY_KEYS.aiReviewQueue]
export const getAiReviewStatsQueryKey = () => [QUERY_KEYS.aiReviewStats]

/** Tracks waiting on an AI review, oldest first. Reviewers only. */
export const useAiReviewQueue = () => {
  const { audiusSdk } = useQueryContext()
  const { data: currentUserId } = useCurrentUserId()
  return useQuery({
    queryKey: getAiReviewQueueQueryKey(),
    queryFn: async () => {
      const sdk = await audiusSdk()
      const { data } = await sdk.tracks.getAIReviewQueue({
        userId: Id.parse(currentUserId),
        limit: 100
      })
      return data ?? []
    },
    enabled: !!currentUserId,
    retry: false
  })
}

/** Weekly flag and review counts, newest week first. Reviewers only. */
export const useAiReviewStats = () => {
  const { audiusSdk } = useQueryContext()
  const { data: currentUserId } = useCurrentUserId()
  return useQuery({
    queryKey: getAiReviewStatsQueryKey(),
    queryFn: async () => {
      const sdk = await audiusSdk()
      const { data } = await sdk.tracks.getAIReviewStats({
        userId: Id.parse(currentUserId)
      })
      return data ?? []
    },
    enabled: !!currentUserId,
    retry: false
  })
}

type ReviewAiTrackArgs = {
  trackId: ID
  decision: 'confirm' | 'dismiss'
}

/** Confirms or dismisses a queued track. Reviewers only. */
export const useReviewAiTrack = () => {
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()
  const { data: currentUserId } = useCurrentUserId()
  return useMutation({
    mutationFn: async ({ trackId, decision }: ReviewAiTrackArgs) => {
      if (!currentUserId) throw new Error('User ID is required')
      const sdk = await audiusSdk()
      return await sdk.tracks.reviewTrackAIFlags({
        trackId: Id.parse(trackId),
        userId: Id.parse(currentUserId),
        aiReviewRequest: { decision }
      })
    },
    onSuccess: (_, { trackId }) => {
      queryClient.invalidateQueries({ queryKey: getAiReviewQueueQueryKey() })
      queryClient.invalidateQueries({ queryKey: getAiReviewStatsQueryKey() })
      queryClient.invalidateQueries({ queryKey: getTrackQueryKey(trackId) })
    }
  })
}
