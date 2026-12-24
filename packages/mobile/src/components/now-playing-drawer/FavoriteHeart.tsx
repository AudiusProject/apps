import { useEffect } from 'react'

import { StyleSheet } from 'react-native'
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import { IconHeart, useTheme } from '@audius/harmony-native'

const DURATION_S = 1.55
const HOLD_S = 1.15
const RISE = 14
const OUTLINE = 5
const SMALL = { size: 27, gap: 12, minY: -11 }
const BIG = { size: 34, gap: 15, minY: -9 }

const popScale = (seconds: number, isBig: boolean) => {
  'worklet'
  if (seconds < 0.16) {
    const t = seconds / 0.16
    return 1.2 * (1 - (1 - t) * (1 - t) * (1 - t))
  }
  if (seconds < 0.3) return 1.2 - (0.2 * (seconds - 0.16)) / 0.14
  if (isBig && seconds > 0.42 && seconds < 0.72) {
    return 1 + 0.16 * Math.sin((Math.PI * (seconds - 0.42)) / 0.3)
  }
  return 1
}

type FavoriteHeartProps = {
  x: number
  barTop: number
  isBig: boolean
}

export const FavoriteHeart = (props: FavoriteHeartProps) => {
  const { x, barTop, isBig } = props
  const { color } = useTheme()
  const reduceMotion = useReducedMotion()
  const seconds = useSharedValue(0)
  const { size, gap, minY } = isBig ? BIG : SMALL
  const box = size + OUTLINE

  useEffect(() => {
    seconds.value = withTiming(DURATION_S, {
      duration: DURATION_S * 1000,
      easing: Easing.linear,
      reduceMotion: ReduceMotion.Never
    })
  }, [seconds])

  const style = useAnimatedStyle(() => {
    const t = Math.min(1, seconds.value / 1.5)
    const rise = reduceMotion ? RISE : RISE * (1 - (1 - t) * (1 - t) * (1 - t))
    const y = Math.max(minY, barTop - gap - rise)
    return {
      opacity:
        seconds.value < HOLD_S
          ? 1
          : Math.max(0, (DURATION_S - seconds.value) / (DURATION_S - HOLD_S)),
      transform: [
        { translateY: y - box / 2 },
        { scale: reduceMotion ? 1 : popScale(seconds.value, isBig) }
      ]
    }
  })

  return (
    <Animated.View
      pointerEvents='none'
      style={[
        styles.heart,
        { left: x - box / 2, width: box, height: box },
        style
      ]}
    >
      <IconHeart
        width={box}
        height={box}
        fill={color.background.white}
        style={StyleSheet.absoluteFill}
      />
      <IconHeart width={size} height={size} fill={color.primary.p300} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  heart: {
    position: 'absolute',
    top: 0,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
