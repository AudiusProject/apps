import { useCallback, useContext, useState } from 'react'

import { playbackActions, playbackSelectors } from '@audius/common/store'
import type { LayoutChangeEvent } from 'react-native'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch, useSelector } from 'react-redux'

import {
  Flex,
  IconButton,
  IconCaretRight,
  Text,
  useTheme
} from '@audius/harmony-native'
import { ActiveStation } from 'app/components/Stations'
import { ActionsBar } from 'app/components/now-playing-drawer/ActionsBar'
import { Artwork } from 'app/components/now-playing-drawer/Artwork'
import { AudioControls } from 'app/components/now-playing-drawer/AudioControls'
import { CommentBubble } from 'app/components/now-playing-drawer/CommentBubble'
import { TrackInfo } from 'app/components/now-playing-drawer/TrackInfo'
import { WaveformScrubber } from 'app/components/now-playing-drawer/WaveformScrubber'
import { useNowPlayingControls } from 'app/components/now-playing-drawer/useNowPlayingControls'
import { MiniTrackRow } from 'app/components/queue-drawer/QueueDrawer'
import { Scrubber } from 'app/components/scrubber'
import { ContentWidthContext } from 'app/hooks/useContentWidth'
import { useNavigation } from 'app/hooks/useNavigation'
import { AppTabNavigationContext } from 'app/screens/app-screen/AppTabNavigationProvider'

const { getPlaybackQueue, getPlaybackIndex } = playbackSelectors
const { playTrackAt } = playbackActions

const UP_NEXT_LIMIT = 8
const ARTWORK_GUTTER = 48

const messages = {
  nowPlaying: 'Now Playing',
  hideNowPlaying: 'Hide Now Playing',
  upNext: 'Up Next'
}

type NowPlayingPanelProps = {
  width: number
  onCollapse?: () => void
}

export const NowPlayingPanel = ({
  width,
  onCollapse
}: NowPlayingPanelProps) => {
  const { color, spacing } = useTheme()
  const insets = useSafeAreaInsets()
  const [panelHeight, setPanelHeight] = useState(0)
  const [artworkBox, setArtworkBox] = useState({ width: 0, height: 0 })
  const artworkSize = Math.max(
    0,
    Math.min(artworkBox.width - ARTWORK_GUTTER, artworkBox.height)
  )
  const controls = useNowPlayingControls(true)
  const {
    track,
    trackId,
    user,
    trackDuration,
    mediaKey,
    isPlaying,
    isBuffering,
    isLongFormContent,
    isNowPlayingCommentsEnabled,
    isWaveformEnabled,
    timestampedComments,
    favoriteMoments,
    onNext,
    onPrevious
  } = controls
  const { navigation: tabNavigation } = useContext(AppTabNavigationContext)
  const navigation = useNavigation({ customNavigation: tabNavigation })

  const handlePressTitle = useCallback(() => {
    if (trackId) navigation?.push('Track', { trackId })
  }, [navigation, trackId])

  const handlePanelLayout = useCallback((e: LayoutChangeEvent) => {
    setPanelHeight(e.nativeEvent.layout.height)
  }, [])

  const handleArtworkLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    setArtworkBox({ width, height })
  }, [])

  return (
    <ContentWidthContext.Provider value={width}>
      <View
        onLayout={handlePanelLayout}
        style={{
          width,
          borderLeftWidth: 1,
          borderColor: color.border.default,
          backgroundColor: color.background.surface1
        }}
      >
        <ScrollView
          contentContainerStyle={{
            paddingBottom: insets.bottom + spacing.xl,
            paddingRight: insets.right
          }}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={{
              minHeight: panelHeight,
              paddingTop: insets.top + spacing.l,
              paddingBottom: insets.bottom + spacing.xl
            }}
          >
            <Flex
              row
              ph='xl'
              pb='l'
              alignItems='center'
              justifyContent='space-between'
            >
              <Text variant='label' size='s' color='subdued'>
                {messages.nowPlaying}
              </Text>
              {onCollapse ? (
                <IconButton
                  icon={IconCaretRight}
                  size='m'
                  color='subdued'
                  onPress={onCollapse}
                  aria-label={messages.hideNowPlaying}
                  hitSlop={12}
                />
              ) : null}
            </Flex>
            <View
              onLayout={handleArtworkLayout}
              style={{ flex: 1, minHeight: 0, justifyContent: 'center' }}
            >
              {artworkSize > 0 ? (
                <Pressable onPress={handlePressTitle}>
                  <Artwork track={track} isOpen maxSize={artworkSize} />
                </Pressable>
              ) : null}
            </View>
            <Flex ph='xl' pv='xl'>
              <ActiveStation />
              <TrackInfo
                onPressTitle={handlePressTitle}
                track={track}
                user={user}
              />
            </Flex>
            <View style={{ marginHorizontal: spacing.xl }}>
              {isWaveformEnabled && trackId ? (
                <WaveformScrubber
                  trackId={trackId}
                  duration={trackDuration}
                  mediaKey={mediaKey}
                  isOpen
                  isPlaying={isPlaying && !isBuffering}
                  comments={timestampedComments}
                  favoriteMoments={favoriteMoments}
                  onPressIn={noop}
                  onPressOut={noop}
                />
              ) : (
                <Scrubber
                  mediaKey={mediaKey}
                  isPlaying={isPlaying && !isBuffering}
                  onPressIn={noop}
                  onPressOut={noop}
                  duration={trackDuration}
                />
              )}
            </View>
            {isNowPlayingCommentsEnabled && trackId ? (
              <CommentBubble
                trackId={trackId}
                comments={timestampedComments}
                favoriteMoments={favoriteMoments}
                isActive={isPlaying && !isBuffering}
                mediaKey={mediaKey}
              />
            ) : null}
            <View style={{ height: spacing.xl }} />
            <View style={{ marginHorizontal: spacing.xl }}>
              <AudioControls
                onNext={onNext}
                onPrevious={onPrevious}
                isLongFormContent={isLongFormContent}
              />
              <ActionsBar track={track} />
            </View>
          </View>
          <UpNext />
        </ScrollView>
      </View>
    </ContentWidthContext.Provider>
  )
}

const noop = () => {}

export const UpNext = ({ limit = UP_NEXT_LIMIT }: { limit?: number }) => {
  const dispatch = useDispatch()
  const queue = useSelector(getPlaybackQueue)
  const index = useSelector(getPlaybackIndex)
  const upcoming = queue
    .map((item, queueIndex) => ({ trackId: item.trackId, queueIndex }))
    .slice(index + 1, index + 1 + limit)

  if (upcoming.length === 0) return null

  return (
    <Flex pt='2xl' ph='s' gap='xs'>
      <Flex ph='l' pb='s'>
        <Text variant='title' size='m'>
          {messages.upNext}
        </Text>
      </Flex>
      {upcoming.map(({ trackId, queueIndex }) => (
        <MiniTrackRow
          key={`${queueIndex}-${trackId}`}
          trackId={trackId}
          variant='upcoming'
          onPlay={() => dispatch(playTrackAt({ index: queueIndex }))}
        />
      ))}
    </Flex>
  )
}
