import { useCallback } from 'react'

import type { GenreLabel } from '@audius/common/utils'
import { convertGenreLabelToValue } from '@audius/common/utils'
import { ScrollView, StyleSheet, View } from 'react-native'
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle
} from 'react-native-reanimated'

import { Flex, LinearGradient, SelectablePill } from '@audius/harmony-native'
import { useHeaderMeasurements } from 'app/components/collapsible-tabs'
import type { CollapsibleTopTabBarProps } from 'app/components/top-tab-bar/CollapsibleTopTabBar'

import { useIsDarkSignOn } from '../../components/glass/useIsDarkSignOn'

const SCRIM_LIGHT = [
  'rgba(247,244,255,0.94)',
  'rgba(247,244,255,0.86)',
  'rgba(247,244,255,0)'
]
const SCRIM_DARK = [
  'rgba(11,8,22,0.94)',
  'rgba(11,8,22,0.82)',
  'rgba(11,8,22,0)'
]

type SelectedGenresTabBarProps = CollapsibleTopTabBarProps

export const SelectedGenresTabBar = (props: SelectedGenresTabBarProps) => {
  const { state, navigation, onTabPress } = props

  const { routes } = state
  const isDark = useIsDarkSignOn()
  const { top, height } = useHeaderMeasurements()

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      -top.value,
      [height * 0.25, height * 0.7],
      [0, 1],
      Extrapolation.CLAMP
    )
  }))

  const onPress = useCallback(
    (route: any, tabIndex: number) => {
      onTabPress(route.name)
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true
      })

      if (state.index !== tabIndex && !event.defaultPrevented) {
        navigation.navigate({
          name: route.name,
          merge: true,
          params: { tabIndex }
        })
      }
    },
    [navigation, onTabPress, state.index]
  )

  return (
    <View>
      {/* Transparent while the heading is visible so the backdrop reads as
          one surface; fades in a tinted scrim only once the heading has
          scrolled away and artist cards pass underneath. */}
      <Animated.View pointerEvents='none' style={[styles.scrim, scrimStyle]}>
        <LinearGradient
          colors={isDark ? SCRIM_DARK : SCRIM_LIGHT}
          locations={[0, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <ScrollView
        horizontal
        accessibilityRole='tablist'
        showsHorizontalScrollIndicator={false}
      >
        <Flex direction='row' gap='s' p='l'>
          {routes.map((route, index) => {
            const { name, key } = route
            const isFocused = state.index === index
            return (
              <SelectablePill
                key={key}
                type='radio'
                label={convertGenreLabelToValue(name as GenreLabel)}
                isSelected={isFocused}
                accessibilityRole='tablist'
                accessibilityState={{ selected: isFocused }}
                onPress={() => onPress(route, index)}
              />
            )
          })}
        </Flex>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  // Extends past the bar so cards fade out rather than meeting a hard edge.
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: -24
  }
})
