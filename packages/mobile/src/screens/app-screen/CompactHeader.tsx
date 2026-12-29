import type { ReactNode } from 'react'

import { ScrollView, StyleSheet, Text } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion
} from 'react-native-reanimated'

import { FloatingGlassContext } from 'app/components/core/Screen/FloatingGlass'
import { GlassCapsule } from 'app/components/core/Screen/GlassCapsule'
import { useContentWidth } from 'app/hooks/useContentWidth'
import { makeStyles } from 'app/styles'
import { useThemeColors } from 'app/utils/theme'
import { zIndex } from 'app/utils/zIndex'

import { useHeaderTopInset } from './GlassChromeContext'

const COMPACT_TITLE_HEIGHT = 36
const COMPACT_CONTROLS_HEIGHT = 44
const COMPACT_TOP_GAP = 4
const COMPACT_SIDE_GAP = 8

const useCompactTint = () => `${useThemeColors().background.slice(0, 7)}66`

const FADE_DRIFT = 6

const useCompactFade = (progress: SharedValue<number>) => {
  const reduceMotion = useReducedMotion()
  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: reduceMotion ? 0 : -FADE_DRIFT * (1 - progress.value) },
      { scale: reduceMotion ? 1 : 0.96 + 0.04 * progress.value }
    ]
  }))
}

const useStyles = makeStyles(({ palette, spacing, typography }) => ({
  titleContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(2),
    paddingHorizontal: spacing(4)
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: typography.fontByWeight.bold,
    color: palette.neutral
  },
  controlsScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing(1.5)
  }
}))

type CompactTitlePillProps = {
  title: string
  progress: SharedValue<number>
}

export const CompactTitlePill = (props: CompactTitlePillProps) => {
  const { title, progress } = props
  const styles = useStyles()
  const topInset = useHeaderTopInset()
  const floating = useSharedValue(1)
  const tint = useCompactTint()
  const top = topInset + COMPACT_TOP_GAP
  const frameStyle = useCompactFade(progress)

  return (
    <Animated.View
      pointerEvents='none'
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      style={[layout.root, { top }, frameStyle]}
    >
      <GlassCapsule
        height={COMPACT_TITLE_HEIGHT}
        floatProgress={floating}
        tintColor={tint}
        style={layout.capsule}
      >
        <Animated.View style={styles.titleContent}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </Animated.View>
      </GlassCapsule>
    </Animated.View>
  )
}

type CompactControlsProps = {
  isShown: boolean
  children: ReactNode
  progress: SharedValue<number>
}

export const CompactControls = (props: CompactControlsProps) => {
  const { children, progress, isShown } = props
  const styles = useStyles()
  const topInset = useHeaderTopInset()
  const top = topInset + COMPACT_TOP_GAP
  const width = useContentWidth()
  const frameStyle = useCompactFade(progress)

  return (
    <Animated.View
      pointerEvents={isShown ? 'box-none' : 'none'}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'auto' : 'no-hide-descendants'}
      style={[layout.root, { top }, frameStyle]}
    >
      <FloatingGlassContext.Provider value='regular'>
        <Animated.View
          style={[layout.controls, { maxWidth: width - COMPACT_SIDE_GAP * 2 }]}
        >
          <ScrollView
            horizontal
            bounces={false}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.controlsScroll}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </FloatingGlassContext.Provider>
    </Animated.View>
  )
}

const layout = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: zIndex.HEADER_SHADOW
  },
  capsule: {
    alignSelf: 'center',
    marginHorizontal: 0
  },
  controls: {
    flexDirection: 'row',
    alignSelf: 'center',
    height: COMPACT_CONTROLS_HEIGHT
  }
})
