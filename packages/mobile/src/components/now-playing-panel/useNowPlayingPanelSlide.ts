import { useLayoutEffect, useRef, useState } from 'react'

import { Animated } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { usePrevious } from 'react-use'

import {
  DrawerAnimationStyle,
  springToValue
} from 'app/components/drawer/Drawer'
import { getFullDrawerHeight } from 'app/components/drawer/constants'

type UseNowPlayingPanelSlideArgs = {
  isOpen: boolean
  width: number
  /**
   * Identifies the window layout (e.g. wide + posture). When it changes the
   * panel snaps to its new state instead of animating, so rotating or folding
   * the device doesn't play a slide.
   */
  layoutKey: string
}

/**
 * Slides the wide-layout Now Playing panel in from the right edge and back
 * out, using the same spring as the full-height phone Now Playing drawer.
 *
 * The panel slides over the content. The content only gives up the panel's
 * width once the panel has settled, and takes it back as soon as the panel
 * starts to close, so the content reflows underneath the panel instead of
 * leaving an empty gap beside it.
 */
export const useNowPlayingPanelSlide = ({
  isOpen,
  width,
  layoutKey
}: UseNowPlayingPanelSlideArgs) => {
  const isReducedMotion = useReducedMotion()
  const previousLayoutKey = usePrevious(layoutKey)
  const shouldAnimate = previousLayoutKey === layoutKey && !isReducedMotion

  const progress = useRef(new Animated.Value(isOpen ? 1 : 0)).current
  const [isMounted, setIsMounted] = useState(isOpen)
  const [isSettled, setIsSettled] = useState(isOpen)

  useLayoutEffect(() => {
    if (!shouldAnimate) {
      progress.stopAnimation()
      progress.setValue(isOpen ? 1 : 0)
      setIsMounted(isOpen)
      setIsSettled(isOpen)
      return
    }
    if (isOpen) {
      setIsMounted(true)
    } else {
      setIsSettled(false)
    }
    springToValue({
      animation: progress,
      value: isOpen ? 1 : 0,
      animationStyle: DrawerAnimationStyle.SPRINGY,
      drawerHeight: getFullDrawerHeight(),
      // An overshoot would pull the panel off the screen edge
      overshootClamping: true,
      finished: ({ finished }) => {
        if (!finished) return
        if (isOpen) {
          setIsSettled(true)
        } else {
          setIsMounted(false)
        }
      }
    })
  }, [isOpen, shouldAnimate, progress])

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [width, 0]
  })

  return {
    /** Whether the panel should be rendered (including while sliding out) */
    isMounted: isOpen || isMounted,
    /** Whether the content should reserve the panel's width */
    isSettled: isOpen && isSettled,
    translateX
  }
}
