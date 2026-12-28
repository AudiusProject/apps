import type { ReactNode } from 'react'
import { useCallback, useState } from 'react'

import type { LayoutChangeEvent } from 'react-native'
import { StyleSheet } from 'react-native'
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle
} from 'react-native-reanimated'

import { makeStyles } from 'app/styles'
import { zIndex } from 'app/utils/zIndex'

import { CompactControls } from './CompactHeader'
import {
  useCompactControlsProgress,
  useHeaderScrollOffset,
  useRootHeaderHeight,
  useSetSubHeaderHeight
} from './GlassChromeContext'

type FloatingSubHeaderProps = {
  children: ReactNode
  compact?: ReactNode
  padded?: boolean
}

const useStyles = makeStyles(({ palette, spacing }) => ({
  row: {
    backgroundColor: palette.white
  },
  padded: {
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(2)
  }
}))

export const FloatingSubHeader = (props: FloatingSubHeaderProps) => {
  const { children, compact, padded = true } = props
  const styles = useStyles()
  const headerHeight = useRootHeaderHeight()
  const setSubHeaderHeight = useSetSubHeaderHeight()
  const scrollOffset = useHeaderScrollOffset()
  const compactProgress = useCompactControlsProgress()

  const hasCompact = Boolean(compact)
  const [compactActive, setCompactActive] = useState(false)
  // Hand off taps and accessibility once, independently of the continuous fade.
  useAnimatedReaction(
    () => hasCompact && compactProgress.value > 0.5,
    (active, previous) => {
      if (active !== previous) runOnJS(setCompactActive)(active)
    }
  )
  const positionStyle = useAnimatedStyle(() => ({
    opacity: hasCompact ? 1 - compactProgress.value : 1,
    transform: [{ translateY: -scrollOffset.value }]
  }))

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setSubHeaderHeight(event.nativeEvent.layout.height)
    },
    [setSubHeaderHeight]
  )

  return (
    <>
      <Animated.View
        style={[
          layout.root,
          styles.row,
          padded ? styles.padded : null,
          { top: headerHeight },
          positionStyle
        ]}
        pointerEvents={compactActive ? 'none' : 'auto'}
        accessibilityElementsHidden={compactActive}
        importantForAccessibility={
          compactActive ? 'no-hide-descendants' : 'auto'
        }
        onLayout={handleLayout}
      >
        {children}
      </Animated.View>
      {compact ? (
        <CompactControls isShown={compactActive} progress={compactProgress}>
          {compact}
        </CompactControls>
      ) : null}
    </>
  )
}

const layout = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: zIndex.HEADER_SHADOW
  }
})
