import type { ReactNode } from 'react'

import type { StyleProp, ViewStyle } from 'react-native'
import { StyleSheet, View } from 'react-native'

import { TextInputGlassContext } from '@audius/harmony-native'
import { brandColors, getBrandPalette } from 'app/components/brand'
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
                ? brandColors.dark.glassTint
                : brandColors.light.glassTint
              : undefined
          }
          style={[shape, styles.clip]}
        >
          <View style={contentStyle}>
            <TextInputGlassContext.Provider value>
              {children}
            </TextInputGlassContext.Provider>
          </View>
        </LiquidGlassView>
      </View>
    )
  }

  const palette = getBrandPalette(isDark)

  return (
    <View style={[styles.shadow, shape, style]}>
      <View
        style={[
          shape,
          styles.clip,
          styles.edge,
          {
            backgroundColor: strong ? palette.raised : palette.panel,
            borderColor: palette.glassEdge
          }
        ]}
      >
        <View style={contentStyle}>
          <TextInputGlassContext.Provider value>
            {children}
          </TextInputGlassContext.Provider>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden'
  },
  shadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2
  },
  edge: {
    borderWidth: 1
  }
})
