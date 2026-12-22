import { Id, OptionalHashId, OptionalId } from '@audius/sdk'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { useQueryContext } from '~/api/tan-query/utils'
import { useFeatureFlag } from '~/hooks/useFeatureFlag'
import { ID } from '~/models/Identifiers'
import { FeatureFlags } from '~/services/remote-config'
import type { FavoriteMoment } from '~/utils/favoriteMoments'

import { QUERY_KEYS } from '../queryKeys'
import { QueryKey } from '../types'
import { useCurrentUserId } from '../users/account/useCurrentUserId'
import { primeRelatedData } from '../utils/primeRelatedData'

import { getTrackQueryKey } from './useTrack'

const NO_MOMENTS: FavoriteMoment[] = []

export const getTrackFavoriteMomentsQueryKey = (
  trackId: ID | null | undefined,
  currentUserId: ID | null | undefined
) =>
  [
    QUERY_KEYS.trackFavoriteMoments,
    trackId,
    { currentUserId }
  ] as unknown as QueryKey<FavoriteMoment[]>

export const useTrackFavoriteMoments = (
  trackId: ID | null | undefined,
  enabled: boolean
) => {
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()
  const { data: currentUserId } = useCurrentUserId()
  const { isEnabled: isFlagEnabled } = useFeatureFlag(
    FeatureFlags.FAVORITE_MOMENTS
  )
  const isEnabled = enabled && !!isFlagEnabled

  const { data } = useQuery({
    queryKey: getTrackFavoriteMomentsQueryKey(trackId, currentUserId),
    queryFn: async () => {
      const sdk = await audiusSdk()
      const { data = [], related } = await sdk.tracks.getTrackFavoriteMoments({
        trackId: Id.parse(trackId),
        userId: OptionalId.parse(currentUserId),
        shareKey:
          queryClient.getQueryData(getTrackQueryKey(trackId))?.share_key ??
          undefined
      })
      primeRelatedData({ related, queryClient })
      return data.map(({ trackTimestampS, count, followedUserId }) => ({
        trackTimestampS,
        count,
        followedUserId: OptionalHashId.parse(followedUserId)
      }))
    },
    enabled: isEnabled && !!trackId && trackId > 0,
    retry: false
  })

  return isEnabled && data ? data : NO_MOMENTS
}
