import type { ReactNode } from 'react'

import { useCurrentUserId } from '@audius/common/api'
import { playbackPositionSelectors } from '@audius/common/store'
import { formatLineupTileDuration } from '@audius/common/utils'
import { StyleSheet, View } from 'react-native'
import { useSelector } from 'react-redux'

import { IconCheck, IconPin, IconText } from '@audius/harmony-native'
import Text from 'app/components/text'
import { useThemeColors } from 'app/utils/theme'

import { AiGeneratedTag } from './AiGeneratedTag'
import { FeedbackWantedTag } from './FeedbackWantedTag'
import { useStyles as useTrackTileStyles } from './styles'

const { getTrackPosition } = playbackPositionSelectors

const messages = {
  timeLeft: 'left',
  played: 'Played',
  artistPick: 'Artist Pick'
}

const styles = StyleSheet.create({
  topRight: {
    top: 8,
    marginRight: 8
  }
})

type Props = {
  stats?: ReactNode
  duration?: number
  trackId?: number
  isCollection?: boolean
  isLongFormContent?: boolean
  isArtistPick?: boolean
}

export const LineupTileTopRight = ({
  stats,
  duration,
  trackId,
  isCollection,
  isLongFormContent,
  isArtistPick = false
}: Props) => {
  const { secondary } = useThemeColors()
  const trackTileStyles = useTrackTileStyles()
  const { data: currentUserId } = useCurrentUserId()
  const playbackPositionInfo = useSelector((state) =>
    getTrackPosition(state, { trackId, userId: currentUserId })
  )

  const isInProgress = playbackPositionInfo?.status === 'IN_PROGRESS'
  const isCompleted = playbackPositionInfo?.status === 'COMPLETED'

  const durationText = duration
    ? isInProgress
      ? `${formatLineupTileDuration(
          duration - playbackPositionInfo.playbackPosition,
          isLongFormContent,
          isCollection
        )} ${messages.timeLeft}`
      : formatLineupTileDuration(duration, isLongFormContent, isCollection)
    : null

  return (
    <View style={stats ? undefined : styles.topRight}>
      <View
        style={[
          trackTileStyles.statTextContainer,
          stats ? { flexWrap: 'wrap', gap: 4 } : null
        ]}
      >
        {isArtistPick ? (
          <View style={{ marginRight: 8 }}>
            <IconText icons={[{ icon: IconPin }]}>
              {messages.artistPick}
            </IconText>
          </View>
        ) : null}
        {!isCollection && trackId ? (
          stats ? (
            <FeedbackWantedTag trackId={trackId} />
          ) : (
            <View style={{ marginRight: 8 }}>
              <FeedbackWantedTag trackId={trackId} />
            </View>
          )
        ) : null}
        {!isCollection && trackId ? (
          stats ? (
            <AiGeneratedTag trackId={trackId} />
          ) : (
            <View style={{ marginRight: 8 }}>
              <AiGeneratedTag trackId={trackId} />
            </View>
          )
        ) : null}
        {stats}
        <Text
          style={[
            trackTileStyles.statText,
            isCompleted ? trackTileStyles.completeStatText : null
          ]}
        >
          {isCompleted ? messages.played : durationText}
          {isCompleted ? (
            <IconCheck height={12} width={14} fill={secondary} />
          ) : null}
        </Text>
      </View>
    </View>
  )
}
