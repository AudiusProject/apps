import { memo, useEffect } from 'react'

import { StyleSheet, View, useWindowDimensions } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming
} from 'react-native-reanimated'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'

import { useIsDarkSignOn } from './useIsDarkSignOn'

/** One full drift cycle of the aurora blobs. */
const CYCLE_MS = 24000

type Blob = {
  id: string
  color: string
  /** Center as a fraction of the screen. */
  x: number
  y: number
  /** Radius as a fraction of the screen width. */
  r: number
  /** Drift amplitude in points. */
  dx: number
  dy: number
  /** Phase offset so blobs don't move in lockstep. */
  phase: number
}

const lightPalette = {
  base: '#F7F4FF',
  blobs: ['#A68FFF', '#F59BDD', '#86B8FF', '#C9A2FF'],
  peak: 0.95,
  veil: 'rgba(255,255,255,0.18)'
}

const darkPalette = {
  base: '#0B0816',
  blobs: ['#5B3FD1', '#A3279A', '#1F4FBF', '#7F3CFF'],
  peak: 0.7,
  veil: 'rgba(0,0,0,0.12)'
}

const getBlobs = (blobColors: string[]): Blob[] => [
  {
    id: 'a',
    color: blobColors[0],
    x: 0.1,
    y: 0.08,
    r: 0.95,
    dx: 26,
    dy: 18,
    phase: 0
  },
  {
    id: 'b',
    color: blobColors[1],
    x: 0.95,
    y: 0.32,
    r: 0.85,
    dx: -22,
    dy: 26,
    phase: 0.33
  },
  {
    id: 'c',
    color: blobColors[2],
    x: 0.15,
    y: 0.78,
    r: 0.9,
    dx: 20,
    dy: -24,
    phase: 0.66
  },
  {
    id: 'd',
    color: blobColors[3],
    x: 0.9,
    y: 1.0,
    r: 0.8,
    dx: -18,
    dy: -16,
    phase: 0.5
  }
]

/**
 * Seeds every backdrop instance from the wall clock so that consecutive screens
 * in the sign-up stack show the aurora in the same position, which keeps push
 * transitions from visibly "jumping".
 */
const getClockPhase = () => (Date.now() % CYCLE_MS) / CYCLE_MS

type AuroraBlobProps = {
  blob: Blob
  size: number
  width: number
  height: number
  peak: number
  progress: SharedValue<number>
}

const AuroraBlob = memo(function AuroraBlob(props: AuroraBlobProps) {
  const { blob, size, width, height, peak, progress } = props

  const animatedStyle = useAnimatedStyle(() => {
    const t = (progress.value + blob.phase) * Math.PI * 2
    return {
      transform: [
        { translateX: Math.sin(t) * blob.dx },
        { translateY: Math.cos(t) * blob.dy },
        { scale: 1 + Math.sin(t * 0.5) * 0.06 }
      ]
    }
  })

  return (
    <Animated.View
      pointerEvents='none'
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          left: blob.x * width - size / 2,
          top: blob.y * height - size / 2
        },
        animatedStyle
      ]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient
            id={`signon-blob-${blob.id}`}
            cx='50%'
            cy='50%'
            r='50%'
          >
            <Stop offset='0' stopColor={blob.color} stopOpacity={peak} />
            <Stop
              offset='0.45'
              stopColor={blob.color}
              stopOpacity={peak * 0.45}
            />
            <Stop offset='1' stopColor={blob.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect
          width={size}
          height={size}
          fill={`url(#signon-blob-${blob.id})`}
        />
      </Svg>
    </Animated.View>
  )
})

/**
 * Soft, slowly drifting aurora gradient that sits behind every sign-up screen.
 * Glass surfaces placed above it pick up its color, which is what gives the
 * flow its frosted look.
 */
export const SignOnBackdrop = memo(function SignOnBackdrop() {
  const isDark = useIsDarkSignOn()
  const { width, height } = useWindowDimensions()
  const palette = isDark ? darkPalette : lightPalette
  const blobs = getBlobs(palette.blobs)

  const progress = useSharedValue(getClockPhase())

  useEffect(() => {
    const start = progress.value
    progress.value = withSequence(
      withTiming(1, {
        duration: (1 - start) * CYCLE_MS,
        easing: Easing.linear
      }),
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: CYCLE_MS, easing: Easing.linear })
        ),
        -1
      )
    )
    return () => cancelAnimation(progress)
  }, [progress])

  return (
    <View
      pointerEvents='none'
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.base }]}
    >
      {blobs.map((blob) => (
        <AuroraBlob
          key={blob.id}
          blob={blob}
          size={blob.r * width * 1.6}
          width={width}
          height={height}
          peak={palette.peak}
          progress={progress}
        />
      ))}
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.veil }]}
      />
    </View>
  )
})
