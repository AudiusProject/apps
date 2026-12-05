import type { StyleProp, ViewStyle } from 'react-native'
import { Pressable, StyleSheet } from 'react-native'

import type { IconComponent } from '@audius/harmony-native'
import { DEFAULT_HIT_SLOP } from 'app/harmony-native/constants'
import { isDarkTheme, useThemeVariant } from 'app/utils/theme'

import { GlassSurface } from './GlassSurface'
import { isLiquidGlassAvailable, LiquidGlassView } from './LiquidGlass'

export const GLASS_ICON_BUTTON_SIZE = 40

type GlassIconButtonProps = {
  icon: IconComponent
  onPress: () => void
  accessibilityLabel: string
  style?: StyleProp<ViewStyle>
}

export const GlassIconButton = (props: GlassIconButtonProps) => {
  const { icon: Icon, onPress, accessibilityLabel, style } = props
  const isDarkMode = isDarkTheme(useThemeVariant())

  const button = (
    <Pressable
      onPress={onPress}
      hitSlop={DEFAULT_HIT_SLOP}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      style={styles.pressable}
    >
      <Icon size='m' color='default' />
    </Pressable>
  )

  if (isLiquidGlassAvailable) {
    return (
      <LiquidGlassView
        effect='regular'
        interactive
        colorScheme={isDarkMode ? 'dark' : 'light'}
        style={[styles.circle, style]}
      >
        {button}
      </LiquidGlassView>
    )
  }

  return (
    <GlassSurface showBorder={false} style={[styles.circle, style]}>
      {button}
    </GlassSurface>
  )
}

const styles = StyleSheet.create({
  circle: {
    width: GLASS_ICON_BUTTON_SIZE,
    height: GLASS_ICON_BUTTON_SIZE,
    borderRadius: GLASS_ICON_BUTTON_SIZE / 2,
    overflow: 'hidden'
  },
  pressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
