import type { ReactNode } from 'react'

import type { ID } from '@audius/common/models'
import { playbackSelectors } from '@audius/common/store'
import { TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { useSelector } from 'react-redux'

import {
  IconVolumeLevel2,
  IconPlay,
  IconPause,
  IconCrown,
  Text as HarmonyText
} from '@audius/harmony-native'
import { Text, FadeInView } from 'app/components/core'
import { UserBadges } from 'app/components/user-badges'
import { useNavigation } from 'app/hooks/useNavigation'
import { makeStyles } from 'app/styles'
import type { GestureResponderHandler } from 'app/types/gesture'
import { useThemeColors } from 'app/utils/theme'

import { LineupTileArt } from './LineupTileArt'
import { LineupTileTopRight } from './LineupTileTopRight'
import type { ArtistNameCollaborator } from './artistNames'
import { getTrackArtistNames } from './artistNames'
import { useStyles as useTileStyles } from './styles'
import type { RenderImage } from './types'

const { getPlaying } = playbackSelectors

const useStyles = makeStyles(({ palette }) => ({
  metadata: {
    flexDirection: 'row',
    gap: 8,
    width: '100%'
  },
  playingIndicator: {
    marginLeft: 8
  },
  artistText: {
    flexShrink: 1,
    minWidth: 0
  },
  artistBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4
  },
  coSignLabel: {
    position: 'absolute',
    bottom: -3,
    left: 96,
    color: palette.primary,
    fontSize: 12,
    letterSpacing: 1,
    lineHeight: 15,
    textTransform: 'uppercase'
  }
}))

type Props = {
  hero?: boolean
  stats?: ReactNode
  onPressArtwork?: () => void
  onPressTitle?: GestureResponderHandler
  onPressWithPropagationBlock?: () => void
  renderImage: RenderImage
  title: string
  userId: ID
  userName: string
  collaborators?: ArtistNameCollaborator[] | null
  isPlayingUid: boolean
  type: 'track' | 'playlist' | 'album'
  trackId: ID
  duration: number
  isLongFormContent: boolean
  isArtistPick?: boolean
}

export const LineupTileMetadata = ({
  hero,
  stats,
  onPressArtwork,
  onPressTitle,
  onPressWithPropagationBlock,
  renderImage,
  title,
  userId,
  userName,
  collaborators,
  isPlayingUid,
  type,
  trackId,
  duration,
  isLongFormContent,
  isArtistPick = false
}: Props) => {
  const styles = useStyles()
  const tileStyles = useTileStyles()
  const { primary } = useThemeColors()
  const navigation = useNavigation()

  const isActive = isPlayingUid
  const artistNames = getTrackArtistNames(userName, collaborators)

  const isPlaying = useSelector((state) => {
    return getPlaying(state) && isActive
  })

  const handleTitlePress = () => {
    onPressWithPropagationBlock?.()
    onPressTitle?.()
  }

  const handlePressArtist = () => {
    onPressWithPropagationBlock?.()
    navigation.push('Profile', { id: userId })
  }

  const { width, fontScale } = useWindowDimensions()
  const stacked = hero || (!!stats && (width < 300 || fontScale > 1.5))
  const PlayIcon = isPlaying ? IconPause : IconPlay
  const details = (
    <LineupTileTopRight
      stats={stats}
      duration={duration}
      trackId={trackId}
      isLongFormContent={isLongFormContent}
      isCollection={false}
      isArtistPick={isArtistPick}
    />
  )
  const artwork = (
    <LineupTileArt
      renderImage={renderImage}
      style={stats ? undefined : tileStyles.imageContainer}
      artworkSize={
        hero ? Math.min(224, Math.round(width * 0.56)) : stats ? 80 : undefined
      }
      trackId={trackId}
    />
  )
  return (
    <View
      style={[
        styles.metadata,
        stats
          ? {
              padding: 12,
              gap: 12,
              alignItems: 'center',
              flexDirection: stacked ? 'column' : 'row'
            }
          : null
      ]}
    >
      {hero ? (
        <View
          style={{
            flexDirection: 'row',
            gap: 6,
            alignItems: 'center',
            alignSelf: 'flex-start'
          }}
        >
          <IconCrown size='m' color='default' />
          <HarmonyText strength='strong' color='heading'>
            #1 Trending
          </HarmonyText>
        </View>
      ) : null}
      {onPressArtwork ? (
        <TouchableOpacity
          accessibilityRole='button'
          accessibilityLabel={(isPlaying ? 'Pause ' : 'Play ') + title}
          onPress={onPressArtwork}
        >
          {artwork}
          {stats ? (
            <View
              style={{
                position: 'absolute',
                left: 5,
                bottom: 5,
                width: hero ? 40 : 26,
                height: hero ? 40 : 26,
                borderRadius: 24,
                backgroundColor: 'rgba(0,0,0,0.64)',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <PlayIcon color='white' size={hero ? 'l' : 's'} />
            </View>
          ) : null}
        </TouchableOpacity>
      ) : (
        artwork
      )}
      <FadeInView
        style={
          stats
            ? {
                gap: 4,
                alignSelf: 'stretch',
                ...(stacked ? {} : { flex: 1 }),
                justifyContent: 'center'
              }
            : type === 'track'
              ? tileStyles.titles
              : tileStyles.collectionTitles
        }
        startOpacity={0}
        duration={500}
      >
        {type !== 'track' ? (
          <Text
            variant='label'
            fontSize='xs'
            textTransform='uppercase'
            color='textIconSubdued'
          >
            {type}
          </Text>
        ) : null}

        <TouchableOpacity
          style={{
            ...tileStyles.title,
            ...(isPlaying ? tileStyles.titlePlaying : {})
          }}
          onPressIn={onPressWithPropagationBlock}
          onPress={handleTitlePress}
        >
          <Text
            color={isActive ? 'primary' : 'neutral'}
            style={
              stats ? { fontSize: hero ? 20 : 16, flexShrink: 1 } : undefined
            }
            weight='bold'
            numberOfLines={hero ? 2 : 1}
          >
            {title}
          </Text>
          {isPlaying ? (
            <IconVolumeLevel2
              fill={primary}
              style={styles.playingIndicator}
              size='m'
            />
          ) : null}
        </TouchableOpacity>
        <TouchableOpacity
          onPressIn={onPressWithPropagationBlock}
          onPress={handlePressArtist}
          activeOpacity={0.7}
          style={[
            tileStyles.artist,
            stats
              ? { paddingRight: 0, marginBottom: 0, flexWrap: 'wrap' }
              : null
          ]}
        >
          <Text
            color={isActive ? 'primary' : 'neutral'}
            numberOfLines={1}
            ellipsizeMode='tail'
            style={[styles.artistText, stats ? { fontSize: 14 } : null]}
          >
            {artistNames}
          </Text>
          <View style={styles.artistBadges}>
            <UserBadges userId={userId} />
            {collaborators?.map((collaborator) => (
              <UserBadges
                key={collaborator.user_id}
                userId={collaborator.user_id}
              />
            ))}
          </View>
        </TouchableOpacity>
        {stats ? details : null}
      </FadeInView>
      {stats ? null : details}
    </View>
  )
}
