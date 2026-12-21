import { useMemo } from 'react'

import {
  useProfileUser,
  useProfileTracks,
  getProfileTracksQueryKey
} from '@audius/common/api'
import { useFeatureFlag } from '@audius/common/hooks'
import { FeatureFlags } from '@audius/common/services'

import { TrackLineup } from 'app/components/lineup/TrackLineup'

import { EmptyProfileTile } from '../EmptyProfileTile'
import { LatestPostCard } from '../LatestPostCard'

export const TracksTab = () => {
  const { isEnabled: isTrackRowsEnabled } = useFeatureFlag(
    FeatureFlags.TRACK_ROWS
  )
  const {
    handle,
    user_id,
    track_count = 0,
    artist_pick_track_id
  } = useProfileUser({
    select: (user) => ({
      handle: user.handle,
      user_id: user.user_id,
      track_count: user.track_count,
      artist_pick_track_id: user.artist_pick_track_id
    })
  }).user ?? {}

  const handleLower = handle?.toLowerCase() ?? ''

  const queryArgs = useMemo(() => ({ handle: handleLower }), [handleLower])

  const {
    trackIds,
    isPending,
    isFetching,
    hasNextPage,
    loadNextPage,
    refetch
  } = useProfileTracks(queryArgs, { enabled: !!handleLower })

  const querySource = useMemo(
    () => ({ queryKey: [...getProfileTracksQueryKey(queryArgs)] as unknown[] }),
    [queryArgs]
  )

  const canShowEmptyTile = track_count === 0 || (!isPending && !isFetching)

  return (
    <TrackLineup
      tileVariant={isTrackRowsEnabled ? 'row' : 'tile'}
      trackIds={trackIds}
      source='PROFILE_TRACKS'
      querySource={querySource}
      isPending={isPending}
      isFetching={isFetching}
      hasNextPage={hasNextPage}
      loadNextPage={loadNextPage}
      pullToRefresh
      refresh={() => {
        refetch()
      }}
      artistPickTrackId={artist_pick_track_id}
      header={<LatestPostCard userId={user_id} />}
      disableTopTabScroll
      LineupEmptyComponent={
        canShowEmptyTile ? <EmptyProfileTile tab='tracks' /> : undefined
      }
    />
  )
}
