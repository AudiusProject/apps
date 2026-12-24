import { Id, OptionalHashId, OptionalId } from '@audius/sdk'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models/Identifiers'
import type { FavoriteMoment } from '~/utils/favoriteMoments'

import { QUERY_KEYS } from '../queryKeys'
import { QueryKey } from '../types'
import { useCurrentUserId } from '../users/account/useCurrentUserId'
import { primeRelatedData } from '../utils/primeRelatedData'

import { getTrackQueryKey } from './useTrack'

const NO_MOMENTS: FavoriteMoment[] = []

const SAMPLE_USER = OptionalHashId.parse('eJ57D') ?? undefined
const SAMPLE_MOMENTS: FavoriteMoment[] = [
  { trackTimestampS: 20, count: 1, followedUserId: SAMPLE_USER },
  { trackTimestampS: 40, count: 10 },
  { trackTimestampS: 60, count: 12, followedUserId: SAMPLE_USER },
  { trackTimestampS: 80, count: 1 },
  { trackTimestampS: 100, count: 2 },
  { trackTimestampS: 120, count: 12, followedUserId: SAMPLE_USER },
  { trackTimestampS: 135, count: 10 },
  { trackTimestampS: 150, count: 12, followedUserId: SAMPLE_USER },
  { trackTimestampS: 160, count: 12, followedUserId: SAMPLE_USER }
]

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
    enabled: enabled && !!trackId && trackId > 0,
    retry: false
  })

  if (enabled) return SAMPLE_MOMENTS
  return enabled && data ? data : NO_MOMENTS
}
