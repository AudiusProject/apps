import type { ChangeEvent } from 'react'
import { useCallback, useContext } from 'react'

import { Name, type UserMetadata } from '@audius/common/models'
import { formatCount } from '@audius/common/utils'
import {
  addFollowArtists,
  removeFollowArtists
} from '@audius/web/src/common/store/pages/signon/actions'
import { getFollowIds } from '@audius/web/src/common/store/pages/signon/selectors'
import type { AppState } from '@audius/web/src/store/types'
import { css } from '@emotion/native'
import Color from 'color'
import LottieView from 'lottie-react-native'
import { Pressable } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'

import type { IconComponent } from '@audius/harmony-native'
import {
  Box,
  Flex,
  FollowButton,
  IconNote,
  IconPause,
  IconPlay,
  IconUser,
  LinearGradient,
  Paper,
  RadialGradient,
  SoundwaveCircle,
  Text,
  useTheme
} from '@audius/harmony-native'
import {
  ProfilePicture,
  UserCoverPhoto,
  UserDisplayName
} from 'app/components/core'
import { StaticSkeleton } from 'app/components/skeleton'
import { make, track } from 'app/services/analytics'
import { EventNames } from 'app/types/analytics'

import { SelectArtistsPreviewContext } from './selectArtistPreviewContext'

type FollowArtistCardProps = {
  artist: UserMetadata
  showPreviewHint?: boolean
}

export const FollowArtistCard = (props: FollowArtistCardProps) => {
  const { artist, showPreviewHint } = props
  const { user_id, track_count, follower_count } = artist
  const { spacing, color } = useTheme()
  const dispatch = useDispatch()

  const isFollowing = useSelector((state: AppState) =>
    getFollowIds(state).includes(artist.user_id)
  )

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const { value, checked } = e.target
      const artistId = parseInt(value)
      if (checked) {
        track(
          make({
            eventName: Name.CREATE_ACCOUNT_FOLLOW_ARTIST,
            artistName: artist.name,
            artistID: artistId
          })
        )
        dispatch(addFollowArtists([artistId]))
      } else {
        dispatch(removeFollowArtists([artistId]))
      }
    },
    [artist.name, dispatch]
  )

  const {
    hasPlayed,
    isPlaying,
    nowPlayingArtistId,
    togglePreview,
    playPreview
  } = useContext(SelectArtistsPreviewContext)

  const isPreviewing = nowPlayingArtistId === user_id

  const handlePress = useCallback(() => {
    if (isPreviewing) {
      togglePreview()
    } else {
      track(
        make({
          eventName: EventNames.CREATE_ACCOUNT_ARTIST_PREVIEWED,
          artistID: user_id,
          artistName: artist.name
        })
      )
      playPreview(user_id)
    }
  }, [artist.name, isPreviewing, playPreview, togglePreview, user_id])

  const renderPreviewElement = () => {
    let PreviewIcon: IconComponent | null = null

    if (showPreviewHint && !hasPlayed) {
      PreviewIcon = IconPlay
    } else if (isPreviewing && isPlaying) {
      PreviewIcon = IconPause
    } else if (isPreviewing && !isPlaying) {
      PreviewIcon = IconPlay
    }

    if (!PreviewIcon) return null

    return (
      <RadialGradient
        style={css({
          alignItems: 'center',
          justifyContent: 'center'
        })}
        colors={['rgba(0, 0, 0, 0.50)', 'rgba(0, 0, 0, 0.10)']}
        stops={[0, 1]}
        center={[50, 50]}
        radius={50}
      >
        <PreviewIcon size='l' color='staticWhite' shadow='drop' />
      </RadialGradient>
    )
  }

  // Card surface colour, used to fade the cover photo into the card body.
  const cardColor = color.background.white

  return (
    // Rounder, flatter tile with a hairline edge; the edge turns brand purple
    // once the artist is followed so selection reads at a glance.
    <Paper
      borderRadius='xl'
      shadow='near'
      style={{
        borderWidth: isFollowing ? 2 : 1,
        borderColor: isFollowing ? color.primary.primary : color.border.default,
        overflow: 'hidden'
      }}
    >
      <Pressable onPress={handlePress}>
        <UserCoverPhoto
          userId={user_id}
          style={css({ height: 76 })}
          topCornerRadius='xl'
        >
          <LinearGradient
            pointerEvents='none'
            colors={[new Color(cardColor).alpha(0).rgb().string(), cardColor]}
            style={css({
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 40
            })}
          />
          {isPreviewing && isPlaying ? (
            <Box
              h='xl'
              w='xl'
              style={css({
                opacity: 0.6,
                position: 'absolute',
                right: spacing.s,
                top: spacing.s
              })}
            >
              <LottieView
                style={css({ height: '100%', width: '100%' })}
                source={SoundwaveCircle}
                autoPlay
              />
            </Box>
          ) : null}
        </UserCoverPhoto>
      </Pressable>
      <Flex
        alignItems='center'
        pointerEvents='box-none'
        style={css({
          position: 'absolute',
          top: spacing['2xl'],
          left: 0,
          right: 0,
          zIndex: 1
        })}
      >
        <Pressable onPress={handlePress}>
          <ProfilePicture userId={user_id} variant='strong' size='large'>
            {renderPreviewElement()}
          </ProfilePicture>
        </Pressable>
      </Flex>
      <Flex pt='unit12' ph='s' pb='l' alignItems='center' gap='l'>
        <Flex gap='s' alignItems='center'>
          <UserDisplayName userId={user_id} />
          {/* Compact stat chips instead of a divided row. */}
          <Flex direction='row' gap='xs' alignItems='center'>
            <StatChip icon={IconNote} value={formatCount(track_count)} />
            <StatChip icon={IconUser} value={formatCount(follower_count)} />
          </Flex>
        </Flex>
        <Box w='100%'>
          <FollowButton
            variant='pill'
            size='small'
            value={user_id.toString()}
            onChange={handleChange}
            isFollowing={isFollowing}
          />
        </Box>
      </Flex>
    </Paper>
  )
}

type StatChipProps = {
  icon: IconComponent
  value: string
}

const StatChip = ({ icon: Icon, value }: StatChipProps) => {
  const { color } = useTheme()
  return (
    <Flex
      direction='row'
      gap='xs'
      alignItems='center'
      ph='s'
      pv='xs'
      borderRadius='circle'
      style={{
        backgroundColor: new Color(color.primary.primary)
          .alpha(0.08)
          .rgb()
          .string()
      }}
    >
      <Icon size='xs' color='subdued' />
      <Text variant='body' size='xs' strength='strong'>
        {value}
      </Text>
    </Flex>
  )
}

export const FollowArtistTileSkeleton = () => {
  return (
    <Paper
      h={220}
      direction='column'
      ph='m'
      pb='l'
      borderRadius='xl'
      shadow='near'
    >
      <Flex
        direction='column'
        gap='s'
        style={{ marginTop: 34 }}
        alignItems='center'
        flex={1}
      >
        <StaticSkeleton
          height={72}
          width={72}
          style={css({ borderRadius: 36 })}
        />
        <StaticSkeleton height={16} width={150} />
        <StaticSkeleton height={20} width={100} />
      </Flex>
      <StaticSkeleton
        height={32}
        width='100%'
        style={css({ borderRadius: 16 })}
      />
    </Paper>
  )
}
