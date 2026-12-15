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
  layoutKey: string
}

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
    isMounted: isOpen || isMounted,
    isSettled: isOpen && isSettled,
    translateX
  }
}
