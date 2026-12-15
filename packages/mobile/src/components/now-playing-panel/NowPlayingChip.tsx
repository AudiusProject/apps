import { useUser } from '@audius/common/api'
import { useCurrentTrack } from '@audius/common/hooks'
import { SquareSizes } from '@audius/common/models'
import { Pressable, StyleSheet } from 'react-native'
import Animated, { FadeInRight, FadeOutRight } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Flex, IconCaretLeft, Text, useTheme } from '@audius/harmony-native'
import { BOTTOM_BAR_HEIGHT } from 'app/components/bottom-tab-bar'
import { TrackImage } from 'app/components/image/TrackImage'
import { PlayButton } from 'app/components/now-playing-drawer/PlayButton'

export const NOW_PLAYING_CHIP_HEIGHT = 52
const CHIP_WIDTH = 300
const ARTWORK_SIZE = 40
const PLAY_BUTTON_SIZE = 36

// Wait for the Now Playing panel to slide away before the chip comes in
const entering = FadeInRight.duration(200).delay(200)
const exiting = FadeOutRight.duration(150)

const messages = {
  showNowPlaying: 'Show Now Playing'
}

type NowPlayingChipProps = {
  onPress: () => void
}

export const NowPlayingChip = ({ onPress }: NowPlayingChipProps) => {
  const { color, spacing, cornerRadius } = useTheme()
  const insets = useSafeAreaInsets()
  const track = useCurrentTrack()
  const { data: user } = useUser(track?.owner_id)

  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      pointerEvents='box-none'
      style={[
        styles.anchor,
        {
          right: insets.right + spacing.l,
          bottom: insets.bottom + BOTTOM_BAR_HEIGHT + spacing.m
        }
      ]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole='button'
        accessibilityLabel={messages.showNowPlaying}
        style={({ pressed }) => [
          styles.chip,
          {
            backgroundColor: color.background.surface1,
            borderColor: color.border.default,
            opacity: pressed ? 0.85 : 1
          }
        ]}
      >
        <IconCaretLeft size='xs' color='subdued' />
        {track ? (
          <TrackImage
            trackId={track.track_id}
            size={SquareSizes.SIZE_150_BY_150}
            style={styles.artwork}
            borderRadius='s'
          />
        ) : null}
        <Flex flex={1} style={{ minWidth: 0 }}>
          <Text variant='body' size='s' strength='strong' numberOfLines={1}>
            {track?.title ?? ''}
          </Text>
          <Text variant='body' size='xs' color='subdued' numberOfLines={1}>
            {user?.name ?? ''}
          </Text>
        </Flex>
        <PlayButton
          wrapperStyle={{
            width: PLAY_BUTTON_SIZE,
            height: PLAY_BUTTON_SIZE,
            marginRight: spacing.xs,
            borderRadius: cornerRadius.circle
          }}
        />
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute'
  },
  chip: {
    width: CHIP_WIDTH,
    height: NOW_PLAYING_CHIP_HEIGHT,
    borderRadius: NOW_PLAYING_CHIP_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 12,
    paddingRight: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6
  },
  artwork: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE
  }
})
