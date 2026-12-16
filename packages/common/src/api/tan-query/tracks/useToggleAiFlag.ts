import { Id } from '@audius/sdk'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models/Identifiers'

import { useCurrentUserId } from '../users/account/useCurrentUserId'
import { primeTrackData } from '../utils/primeTrackData'

import { getTrackQueryKey } from './useTrack'

type ToggleAiFlagArgs = {
  trackId: ID
}

/**
 * Flags a track as AI-generated, or takes the flag back if the current user
 * already flagged it. One flag per account. Enough flags from established
 * accounts send the track to the review queue.
 */
export const useToggleAiFlag = () => {
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()
  const { data: currentUserId } = useCurrentUserId()

  return useMutation({
    mutationFn: async ({ trackId }: ToggleAiFlagArgs) => {
      if (!currentUserId) throw new Error('User ID is required')
      const track = queryClient.getQueryData(getTrackQueryKey(trackId))
      const sdk = await audiusSdk()
      const params = {
        trackId: Id.parse(trackId),
        userId: Id.parse(currentUserId)
      }
      // onMutate has already flipped the cached value
      return track?.has_current_user_flagged_ai
        ? await sdk.tracks.flagTrackAsAI(params)
        : await sdk.tracks.unflagTrackAsAI(params)
    },
    onMutate: async ({ trackId }) => {
      await queryClient.cancelQueries({ queryKey: getTrackQueryKey(trackId) })
      const previousTrack = queryClient.getQueryData(getTrackQueryKey(trackId))
      if (!previousTrack) throw new Error('Track not found')
      if (previousTrack.owner_id === currentUserId) {
        throw new Error('Cannot flag your own track')
      }
      primeTrackData({
        tracks: [
          {
            ...previousTrack,
            has_current_user_flagged_ai:
              !previousTrack.has_current_user_flagged_ai
          }
        ],
        queryClient,
        forceReplace: true
      })
      return { previousTrack }
    },
    onError: (error, _args, context) => {
      if (context?.previousTrack) {
        primeTrackData({
          tracks: [context.previousTrack],
          queryClient,
          forceReplace: true
        })
      }
      console.error(error)
    }
  })
}
