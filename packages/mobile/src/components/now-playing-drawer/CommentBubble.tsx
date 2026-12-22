import { useCallback, useEffect, useMemo, useState } from 'react'

import { useUser } from '@audius/common/api'
import type { TimestampedComment } from '@audius/common/api'
import type { ID } from '@audius/common/models'
import { playbackSelectors } from '@audius/common/store'
import {
  getCurrentFavoriteMoment,
  getFavoriteMomentDuringComment,
  type FavoriteMoment
} from '@audius/common/utils'
import { useAppState } from '@react-native-community/hooks'
import { Pressable, View } from 'react-native'
import Animated, {
  FadeInDown,
  FadeOutDown,
  ZoomIn
} from 'react-native-reanimated'
import TrackPlayer from 'react-native-track-player'
import { useSelector } from 'react-redux'

import { Flex, IconHeart, Text, useTheme } from '@audius/harmony-native'
import { useCommentDrawer } from 'app/components/comments/CommentDrawerContext'
import { ProfilePicture } from 'app/components/core'
import { useContentWidth } from 'app/hooks/useContentWidth'
import { useNavigation } from 'app/hooks/useNavigation'

import { FavoriteBubble } from './FavoriteBubble'

const { getSeek, getSeekCounter } = playbackSelectors

const messages = {
  openComment: (name: string) => `Open comment by ${name}`
}

const BUBBLE_WINDOW_S = 6
const POLL_MS = 500

export const usePlaybackPosition = (isActive: boolean, mediaKey: string) => {
  const [position, setPosition] = useState(0)
  const seek = useSelector(getSeek)
  const seekCounter = useSelector(getSeekCounter)
  const isForeground = useAppState() === 'active'

  useEffect(() => {
    setPosition(0)
  }, [mediaKey])

  useEffect(() => {
    if (seek !== null) setPosition(Math.floor(seek))
  }, [seek, seekCounter])

  useEffect(() => {
    if (!isActive || !isForeground) return
    let cancelled = false
    const tick = async () => {
      const { position } = await TrackPlayer.getProgress()
      if (cancelled) return
      const whole = Math.floor(position)
      setPosition((current) => (current === whole ? current : whole))
    }
    tick()
    const interval = setInterval(tick, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [isActive, isForeground])

  return position
}

type CommentBubbleProps = {
  trackId: ID
  comments: TimestampedComment[]
  favoriteMoments: FavoriteMoment[]
  isActive: boolean
  mediaKey: string
}

export const CommentBubble = (props: CommentBubbleProps) => {
  const { trackId, comments, favoriteMoments, isActive, mediaKey } = props
  const { spacing } = useTheme()
  const position = usePlaybackPosition(isActive, mediaKey)

  const comment = useMemo(() => {
    let best: TimestampedComment | null = null
    for (const candidate of comments) {
      const t = candidate.trackTimestampS
      if (t > position) break
      if (position - t >= BUBBLE_WINDOW_S) continue
      if (
        !best ||
        t > best.trackTimestampS ||
        (t === best.trackTimestampS && candidate.reactCount > best.reactCount)
      ) {
        best = candidate
      }
    }
    return best
  }, [comments, position])

  const favoriteMoment = comment
    ? getFavoriteMomentDuringComment(
        favoriteMoments,
        position,
        comment.trackTimestampS
      )
    : getCurrentFavoriteMoment(favoriteMoments, position)

  return (
    <View style={{ height: 0, zIndex: 1 }}>
      <View
        pointerEvents='box-none'
        style={{
          position: 'absolute',
          top: spacing.xs,
          left: 0,
          right: 0,
          alignItems: 'center'
        }}
      >
        {comment ? (
          <Animated.View
            key={comment.id}
            entering={FadeInDown.duration(180)}
            exiting={FadeOutDown.duration(180)}
          >
            <Bubble
              trackId={trackId}
              comment={comment}
              favoriteCount={favoriteMoment?.count}
            />
          </Animated.View>
        ) : favoriteMoment ? (
          <Animated.View
            key={`favorite-${favoriteMoment.trackTimestampS}`}
            entering={FadeInDown.duration(180)}
            exiting={FadeOutDown.duration(180)}
          >
            <FavoriteBubble moment={favoriteMoment} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  )
}

const Bubble = ({
  trackId,
  comment,
  favoriteCount
}: {
  trackId: ID
  comment: TimestampedComment
  favoriteCount?: number
}) => {
  const { color } = useTheme()
  const navigation = useNavigation()
  const { open } = useCommentDrawer()
  const contentWidth = useContentWidth()
  const { data: name } = useUser(comment.userId, {
    select: (user) => user.name
  })

  const handlePress = useCallback(() => {
    open({
      entityId: trackId,
      navigation,
      playbackSource: 'comments',
      highlightedComment: comment
    })
  }, [open, trackId, navigation, comment])

  if (!name) return null

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole='button'
      accessibilityLabel={messages.openComment(name)}
    >
      <Flex
        row
        alignItems='center'
        gap='s'
        pl='xs'
        pr='m'
        backgroundColor='surface2'
        style={{
          paddingVertical: 2,
          borderRadius: 999,
          maxWidth: contentWidth * 0.85
        }}
      >
        <ProfilePicture userId={comment.userId} size='small' />
        <Text
          variant='body'
          size='s'
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          <Text variant='body' size='s' strength='strong'>
            {name}
          </Text>{' '}
          {comment.message}
        </Text>
        {favoriteCount ? (
          <Animated.View entering={ZoomIn.duration(180)}>
            <Flex row alignItems='center' gap='xs'>
              <IconHeart width={14} height={14} fill={color.primary.p300} />
              <Text variant='body' size='s' strength='strong'>
                {favoriteCount}
              </Text>
            </Flex>
          </Animated.View>
        ) : null}
      </Flex>
    </Pressable>
  )
}
