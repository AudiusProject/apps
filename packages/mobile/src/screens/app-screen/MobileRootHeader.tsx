import type { ReactNode } from 'react'
import { useCallback, useContext } from 'react'

import type { LayoutChangeEvent } from 'react-native'
import { View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle
} from 'react-native-reanimated'

import { IconIndent } from '@audius/harmony-native'
import {
  GradientText,
  usePageHeaderColors,
  usePageTitleFont
} from 'app/components/core'
import { useDrawer } from 'app/hooks/useDrawer'
import { makeStyles } from 'app/styles'

import { AppDrawerContext, useLeftNavPin } from '../app-drawer-screen'

import { AccountPictureHeader } from './AccountPictureHeader'
import { CompactTitlePill } from './CompactHeader'
import {
  useCompactTitleProgress,
  useGlassScrollY,
  useHeaderScrollOffset,
  useHeaderTopInset,
  useSetRootHeaderHeight
} from './GlassChromeContext'
import {
  EDGE_FADE_FROM_OPACITY,
  EDGE_FADE_TAIL,
  GlassEdgeFade
} from './GlassEdgeFade'
import { TopBarIconButton } from './TopBarIconButton'

const EDGE_FADE_DISTANCE = 24

const messages = {
  showLeftNav: 'Show menu'
}

type MobileRootHeaderProps = {
  title: string
  children?: ReactNode
  showDivider?: boolean
  hasSubHeader?: boolean
  pinnedControls?: { width: number; stacked: boolean; content: ReactNode }
}

const useStyles = makeStyles(({ palette, spacing, typography }) => ({
  block: {
    backgroundColor: palette.white
  },
  overscrollFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    height: 1000,
    backgroundColor: palette.white
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(4),
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(3)
  },
  tightRow: { gap: spacing(2) },
  tightTitle: { fontSize: 20 },
  title: {
    fontSize: 24,
    lineHeight: 32,
    fontFamily: typography.fontByWeight.bold
  },
  titleContainer: {
    flex: 1,
    minWidth: 0
  },
  divider: {
    height: 1,
    backgroundColor: palette.neutralLight8
  }
}))

export const MobileRootHeader = (props: MobileRootHeaderProps) => {
  const { title, children, showDivider = true, hasSubHeader = false } = props
  const { pinnedControls } = props
  const topInset = useHeaderTopInset()
  const styles = useStyles()
  const headerColors = usePageHeaderColors()
  const tight = pinnedControls && !pinnedControls.stacked
  const titleStyle = tight
    ? { ...styles.title, ...styles.tightTitle }
    : styles.title
  const titleFont = usePageTitleFont(titleStyle)
  const { drawerHelpers } = useContext(AppDrawerContext)
  const { canPin, isPinned, togglePinned } = useLeftNavPin()
  const { isOpen: isNowPlayingDrawerOpen } = useDrawer('NowPlaying')
  const setRootHeaderHeight = useSetRootHeaderHeight()
  const scrollY = useGlassScrollY()
  const scrollOffset = useHeaderScrollOffset()
  const compactProgress = useCompactTitleProgress()

  const scrollStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -scrollOffset.value }]
  }))
  const fadeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [0, EDGE_FADE_DISTANCE],
      [0, 1],
      'clamp'
    )
  }))

  const handleOpenLeftNavDrawer = useCallback(() => {
    if (isNowPlayingDrawerOpen) return
    drawerHelpers?.openDrawer()
  }, [drawerHelpers, isNowPlayingDrawerOpen])

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setRootHeaderHeight(event.nativeEvent.layout.height)
    },
    [setRootHeaderHeight]
  )

  return (
    <View pointerEvents='box-none' onLayout={handleLayout}>
      <Animated.View
        style={[styles.block, { paddingTop: topInset }, scrollStyle]}
      >
        <View style={styles.overscrollFill} />
        <View style={[styles.row, tight && styles.tightRow]}>
          {canPin && !isPinned ? (
            <TopBarIconButton
              icon={IconIndent}
              onPress={togglePinned}
              accessibilityLabel={messages.showLeftNav}
            />
          ) : null}
          {isPinned ? null : (
            <AccountPictureHeader onPress={handleOpenLeftNavDrawer} />
          )}
          <View style={styles.titleContainer}>
            <GradientText
              accessibilityRole='header'
              colors={headerColors}
              numberOfLines={1}
              style={[titleStyle, titleFont]}
            >
              {title}
            </GradientText>
          </View>
          {tight ? <View style={{ width: pinnedControls.width }} /> : null}
          {children}
        </View>
        {pinnedControls?.stacked ? <View style={{ height: 48 }} /> : null}
        {showDivider ? <View style={styles.divider} /> : null}
      </Animated.View>
      <GlassEdgeFade
        height={topInset + EDGE_FADE_TAIL}
        fromOpacity={EDGE_FADE_FROM_OPACITY}
        toOpacity={0}
        style={fadeStyle}
      />
      {pinnedControls?.content}
      {!hasSubHeader && !pinnedControls ? (
        <CompactTitlePill title={title} progress={compactProgress} />
      ) : null}
    </View>
  )
}
