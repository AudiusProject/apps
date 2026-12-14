import { memo, useEffect } from 'react'

import { Image, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'
import Svg, {
  Defs,
  LinearGradient,
  Polygon,
  Rect,
  Stop
} from 'react-native-svg'

import imageSignOnBackdropBooth from 'app/assets/images/imageSignOnBackdropBooth.webp'
import imageSignOnBackdropCrowd from 'app/assets/images/imageSignOnBackdropCrowd.webp'
import { getBrandPalette } from 'app/components/brand'

import { useIsDarkSignOn } from './useIsDarkSignOn'

/**
 * Black and white photos from Audius events, shown behind the sign-on entry
 * screen. Both are grayscale portrait crops so they hold the mono look in
 * either theme.
 */
export type SignOnBackdropPhoto = 'crowd' | 'booth'

const photoSources = {
  crowd: imageSignOnBackdropCrowd,
  booth: imageSignOnBackdropBooth
} as const

const CROSSFADE_DURATION_MS = 300
const crossfadeEasing = Easing.inOut(Easing.quad)

type SignOnBackdropProps = {
  /**
   * When set, renders a darkened event photo instead of the flat mono
   * backdrop. Content above it should use static white text and icons.
   */
  photo?: SignOnBackdropPhoto
}

export const SignOnBackdrop = memo(function SignOnBackdrop(
  props: SignOnBackdropProps
) {
  const { photo } = props
  return photo ? <PhotoBackdrop photo={photo} /> : <MonoBackdrop />
})

const MonoBackdrop = () => {
  const isDark = useIsDarkSignOn()
  const { width, height } = useWindowDimensions()
  const palette = getBrandPalette(isDark)

  const points = [
    `0,${height * 0.46}`,
    `${width},${height * 0.34}`,
    `${width},${height}`,
    `0,${height}`
  ].join(' ')

  return (
    <View
      pointerEvents='none'
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.ground }]}
    >
      <Svg width={width} height={height}>
        <Polygon points={points} fill={palette.panel} />
      </Svg>
    </View>
  )
}

const PhotoLayer = ({
  photo,
  isActive
}: {
  photo: SignOnBackdropPhoto
  isActive: boolean
}) => {
  const opacity = useSharedValue(isActive ? 1 : 0)

  useEffect(() => {
    opacity.value = withTiming(isActive ? 1 : 0, {
      duration: CROSSFADE_DURATION_MS,
      easing: crossfadeEasing
    })
  }, [isActive, opacity])

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }))

  return (
    <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
      <Image
        source={photoSources[photo]}
        style={styles.photo}
        resizeMode='cover'
        fadeDuration={0}
        accessibilityIgnoresInvertColors
      />
    </Animated.View>
  )
}

const PhotoBackdrop = ({ photo }: { photo: SignOnBackdropPhoto }) => {
  const { width, height } = useWindowDimensions()

  return (
    <View
      pointerEvents='none'
      style={[StyleSheet.absoluteFill, styles.ground]}
    >
      <PhotoLayer photo='crowd' isActive={photo === 'crowd'} />
      <PhotoLayer photo='booth' isActive={photo === 'booth'} />
      {/* Scrim: darker at the top (status bar, logo) and bottom (links),
          lighter through the middle so the photo reads behind the card. */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id='signOnScrim' x1='0' y1='0' x2='0' y2='1'>
            <Stop offset='0' stopColor='#000' stopOpacity={0.7} />
            <Stop offset='0.35' stopColor='#000' stopOpacity={0.5} />
            <Stop offset='0.7' stopColor='#000' stopOpacity={0.55} />
            <Stop offset='1' stopColor='#000' stopOpacity={0.85} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill='url(#signOnScrim)' />
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  ground: {
    backgroundColor: '#000'
  },
  photo: {
    width: '100%',
    height: '100%'
  }
})
