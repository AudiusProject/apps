import { useCallback, useContext, useState } from 'react'

import { playbackActions, playbackSelectors } from '@audius/common/store'
import type { LayoutChangeEvent } from 'react-native'
import { Pressable, ScrollView, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch, useSelector } from 'react-redux'

import {
  Flex,
  IconButton,
  IconStars,
  Text,
  useTheme
} from '@audius/harmony-native'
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

import {
  ImmersiveBackdrop,
  ImmersiveTheme,
  UNPLAYED_WAVEFORM_COLOR,
  useArtworkPulse
} from './ImmersiveBackdrop'

const { getPlaybackQueue, getPlaybackIndex } = playbackSelectors
const { playTrackAt } = playbackActions

const UP_NEXT_LIMIT = 8
const ARTWORK_GUTTER = 48
const EXPANDED_COLUMN_WIDTH = 520
const SIDE_COLUMN_WIDTH = 440
const IMMERSIVE_ARTWORK_GUTTER = 24

const messages = {
  nowPlaying: 'Now Playing',
  visualizer: 'Visualizer',
  upNext: 'Up Next'
}

type NowPlayingPanelProps = {
  width: number
  isVisualizerOn?: boolean
  onToggleVisualizer?: () => void
}

export const NowPlayingPanel = (props: NowPlayingPanelProps) => (
  <ImmersiveTheme enabled={!!props.isVisualizerOn}>
    <Panel {...props} />
  </ImmersiveTheme>
)

const Panel = (props: NowPlayingPanelProps) => {
  const { width, isVisualizerOn, onToggleVisualizer } = props
  const immersive = !!isVisualizerOn
  const isExpanded = immersive
  const { color, spacing } = useTheme()
  const insets = useSafeAreaInsets()
  const [panelHeight, setPanelHeight] = useState(0)
  const [artworkBox, setArtworkBox] = useState({ width: 0, height: 0 })
  const usableWidth = width - insets.left - insets.right
  const isSideBySide = !!isExpanded && panelHeight > 0 && width > panelHeight
  const columnWidth = isSideBySide
    ? Math.min(SIDE_COLUMN_WIDTH, Math.floor(usableWidth / 2))
    : isExpanded
      ? Math.min(width, EXPANDED_COLUMN_WIDTH)
      : width
  const artworkGutter = immersive ? IMMERSIVE_ARTWORK_GUTTER : ARTWORK_GUTTER
  const artworkSize = Math.max(
    0,
    Math.min(artworkBox.width - artworkGutter, artworkBox.height)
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

  const { pulseStyle, handlePulse } = useArtworkPulse()

  const handleArtworkLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    setArtworkBox({ width, height })
  }, [])

  const header = (
    <Flex
      row
      alignItems='center'
      justifyContent='space-between'
      ph='xl'
      pb={immersive ? 's' : 'l'}
    >
      <Text variant='label' size='s' color='subdued'>
        {messages.nowPlaying}
      </Text>
      {onToggleVisualizer ? (
        <IconButton
          icon={IconStars}
          color={isVisualizerOn ? 'active' : 'subdued'}
          size='m'
          onPress={onToggleVisualizer}
          accessibilityLabel={messages.visualizer}
          accessibilityState={{ selected: immersive }}
        />
      ) : null}
    </Flex>
  )

  const artwork = (
    <View
      onLayout={handleArtworkLayout}
      style={{ flex: 1, minHeight: 0, justifyContent: 'center' }}
    >
      {artworkSize > 0 ? (
        <Animated.View style={pulseStyle}>
          <Pressable onPress={handlePressTitle}>
            <Artwork track={track} isOpen maxSize={artworkSize} />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  )

  const details = (
    <>
      <Flex ph='xl' pt={immersive ? 'l' : 'xl'} pb='m'>
        <TrackInfo onPressTitle={handlePressTitle} track={track} user={user} />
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
            unplayedColor={immersive ? UNPLAYED_WAVEFORM_COLOR : undefined}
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
    </>
  )

  return (
    <ContentWidthContext.Provider value={columnWidth}>
      <View
        onLayout={handlePanelLayout}
        style={{
          width,
          borderLeftWidth: 1,
          borderColor: color.border.default,
          backgroundColor: color.background.surface1,
          overflow: 'hidden'
        }}
      >
        {immersive && trackId ? (
          <ImmersiveBackdrop
            track={track}
            trackId={trackId}
            duration={trackDuration}
            mediaKey={mediaKey}
            isPlaying={isPlaying && !isBuffering}
            onPulse={handlePulse}
            isWide={isSideBySide}
          />
        ) : null}
        <ScrollView
          contentContainerStyle={{
            paddingBottom: insets.bottom + spacing.xl,
            paddingRight: insets.right,
            paddingLeft: isExpanded ? insets.left : 0,
            alignItems: 'center'
          }}
          showsVerticalScrollIndicator={false}
        >
          {isSideBySide ? (
            <View
              style={{
                width: usableWidth,
                height: panelHeight,
                flexDirection: 'row',
                alignItems: 'center',
                paddingTop: insets.top + spacing.l,
                paddingBottom: insets.bottom + spacing.xl
              }}
            >
              <View style={{ flex: 1, alignSelf: 'stretch' }}>{artwork}</View>
              <View style={{ width: columnWidth }}>
                {header}
                {details}
              </View>
            </View>
          ) : (
            <View
              style={{
                width: columnWidth - (isExpanded ? 0 : insets.right),
                minHeight: panelHeight,
                paddingTop: insets.top + spacing.l,
                paddingBottom: insets.bottom + spacing.xl
              }}
            >
              {header}
              {artwork}
              {details}
            </View>
          )}
          <View style={{ width: isSideBySide ? usableWidth : columnWidth }}>
            <UpNext />
          </View>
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
