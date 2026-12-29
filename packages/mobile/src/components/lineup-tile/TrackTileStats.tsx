import { useTrack } from '@audius/common/api'
import { useIsTrackUnlockable } from '@audius/common/hooks'
import type { ID } from '@audius/common/models'
import { formatCount } from '@audius/common/utils'

import { Flex, Text } from '@audius/harmony-native'

import { TrackDownloadStatusIndicator } from '../offline-downloads'
import { TrackAccessTypeLabel } from '../track/TrackAccessTypeLabel'
import { TrackLockedStatusBadge } from '../track/TrackLockedStatusBadge'

import { LineupTileRankIcon } from './LineupTileRankIcon'
import {
  CommentMetric,
  PlayMetric,
  RepostsMetric,
  SavesMetric
} from './TrackTileMetrics'

type TrackTileStatsProps = {
  compact?: boolean
  trackId: ID
  isTrending?: boolean
  rankIndex?: number
  playbackSource?: string
}

export const TrackTileStats = (props: TrackTileStatsProps) => {
  const { trackId, isTrending, rankIndex, playbackSource } = props

  const isUnlockable = useIsTrackUnlockable(trackId)

  const { data: partialTrack } = useTrack(trackId, {
    select: (track) => {
      return {
        hasDuration: !!track.duration,
        plays:
          track.field_visibility?.play_count === false ? 0 : track.play_count,
        isUnlisted: track.is_unlisted,
        noMetrics:
          !track.repost_count && !track.save_count && !track.comment_count
      }
    }
  })
  const { isUnlisted, noMetrics } = partialTrack ?? {}

  if (props.compact)
    return (
      <>
        {isTrending && rankIndex !== undefined ? (
          <LineupTileRankIcon index={rankIndex} />
        ) : null}
        <TrackAccessTypeLabel trackId={trackId} />
        {!isUnlisted ? (
          <TrackDownloadStatusIndicator size='s' trackId={trackId} />
        ) : null}
        {isUnlockable ? (
          <TrackLockedStatusBadge trackId={trackId} />
        ) : !isUnlisted && partialTrack?.plays ? (
          <Text size='xs' color='subdued'>
            {formatCount(partialTrack.plays)}{' '}
            {partialTrack.plays === 1 ? 'play' : 'plays'}
            {partialTrack.hasDuration ? ' ·' : null}
          </Text>
        ) : null}
      </>
    )
  return (
    <Flex row justifyContent='space-between' alignItems='center' p='s' h={32}>
      <Flex direction='row' gap='m' alignItems='center'>
        {isTrending && rankIndex !== undefined ? (
          <LineupTileRankIcon index={rankIndex} />
        ) : null}
        <TrackAccessTypeLabel trackId={trackId} />
        {isUnlisted ? null : (
          <>
            <RepostsMetric trackId={trackId} />
            <SavesMetric trackId={trackId} />
            <CommentMetric
              trackId={trackId}
              playbackSource={playbackSource}
              showLeaveCommentText={noMetrics}
            />
            <TrackDownloadStatusIndicator size='s' trackId={trackId} />
          </>
        )}
      </Flex>
      {isUnlockable ? (
        <TrackLockedStatusBadge trackId={trackId} />
      ) : isUnlisted ? null : (
        <PlayMetric trackId={trackId} />
      )}
    </Flex>
  )
}
