import { Id } from '@audius/sdk'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models/Identifiers'

import { useCurrentUserId } from '../users/account/useCurrentUserId'
import { primeTrackData } from '../utils/primeTrackData'

import { getTrackQueryKey } from './useTrack'

type ResetTrackShareKeyArgs = {
  trackId: ID
}

export const useResetTrackShareKey = () => {
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()
  const { data: currentUserId } = useCurrentUserId()

  return useMutation({
    mutationFn: async ({ trackId }: ResetTrackShareKeyArgs) => {
      if (!currentUserId) throw new Error('User ID is required')
      const sdk = await audiusSdk()
      const { data } = await sdk.tracks.resetTrackShareKey({
        trackId: Id.parse(trackId),
        userId: Id.parse(currentUserId)
      })
      return data?.shareKey ?? null
    },
    onSuccess: (shareKey, { trackId }) => {
      const track = queryClient.getQueryData(getTrackQueryKey(trackId))
      if (!track || !shareKey) return
      primeTrackData({
        tracks: [{ ...track, share_key: shareKey }],
        queryClient,
        forceReplace: true
      })
    }
  })
}
