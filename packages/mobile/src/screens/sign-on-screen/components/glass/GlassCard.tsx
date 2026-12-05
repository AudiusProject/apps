import type { ReactNode } from 'react'

import { BlurView } from '@react-native-community/blur'
import type { StyleProp, ViewStyle } from 'react-native'
import { Platform, StyleSheet, View } from 'react-native'

import {
  isLiquidGlassAvailable,
  LiquidGlassView
} from 'app/components/core/Screen/LiquidGlass'

import { useIsDarkSignOn } from './useIsDarkSignOn'

export const GLASS_RADIUS = 28

type GlassCardProps = {
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  contentStyle?: StyleProp<ViewStyle>
  radius?: number
  strong?: boolean
  interactive?: boolean
}

export const GlassCard = (props: GlassCardProps) => {
  const {
    children,
    style,
    contentStyle,
    radius = GLASS_RADIUS,
    strong = false,
    interactive = false
  } = props
  const isDark = useIsDarkSignOn()
  const shape = { borderRadius: radius }

  if (isLiquidGlassAvailable) {
    return (
      <View style={[shape, style]}>
        <LiquidGlassView
          effect={strong ? 'regular' : 'clear'}
          interactive={interactive}
          colorScheme={isDark ? 'dark' : 'light'}
          tintColor={
            strong
              ? isDark
                ? 'rgba(20,16,36,0.25)'
                : 'rgba(255,255,255,0.22)'
              : undefined
          }
          style={[shape, styles.clip]}
        >
          <View style={contentStyle}>{children}</View>
        </LiquidGlassView>
      </View>
    )
  }

  const tint = isDark
    ? `rgba(22,18,40,${strong ? 0.62 : 0.42})`
    : `rgba(255,255,255,${strong ? 0.7 : 0.48})`
  const edge = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.85)'
  const androidTint = isDark
    ? `rgba(28,22,48,${strong ? 0.92 : 0.82})`
    : `rgba(255,255,255,${strong ? 0.94 : 0.86})`

  return (
    <View style={[styles.shadow, shape, style]}>
      <View style={[shape, styles.clip]}>
        <View pointerEvents='none' style={StyleSheet.absoluteFill}>
          {Platform.OS === 'ios' ? (
            <BlurView
              blurType={isDark ? 'dark' : 'light'}
              blurAmount={24}
              reducedTransparencyFallbackColor={isDark ? '#1A1530' : '#FFFFFF'}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: Platform.OS === 'ios' ? tint : androidTint
              }
            ]}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              shape,
              styles.edge,
              { borderColor: edge }
            ]}
          />
        </View>
        <View style={contentStyle}>{children}</View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden'
  },
  shadow: {
    shadowColor: '#2A1760',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6
  },
  edge: {
    borderWidth: 1
  }
})
