import { useEffect } from 'react'

import { StyleSheet, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from 'react-native-reanimated'

import { Flex, Text } from '@audius/harmony-native'

import { getBrandPalette } from 'app/components/brand'

import { useIsDarkSignOn } from './useIsDarkSignOn'

const messages = {
  step: (step: number, total: number) => `Step ${step} of ${total}`
}

type StepProgressProps = {
  step: number
  total: number
}

const Segment = ({ filled }: { filled: boolean }) => {
  const isDark = useIsDarkSignOn()
  const palette = getBrandPalette(isDark)
  const fill = useSharedValue(0)

  useEffect(() => {
    fill.value = withSpring(filled ? 1 : 0, { damping: 18, stiffness: 140 })
  }, [fill, filled])

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: fill.value }]
  }))

  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: palette.line
        }
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.fill, fillStyle]}>
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.ink }]}
        />
      </Animated.View>
    </View>
  )
}

export const StepProgress = (props: StepProgressProps) => {
  const { step, total } = props

  return (
    <Flex
      gap='m'
      accessible
      accessibilityRole='progressbar'
      accessibilityLabel={messages.step(step, total)}
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <Text variant='title' size='m' strength='strong'>
        {messages.step(step, total)}
      </Text>
      <Flex direction='row' gap='s'>
        {Array.from({ length: total }, (_, index) => (
          <Segment key={index} filled={index < step} />
        ))}
      </Flex>
    </Flex>
  )
}

const styles = StyleSheet.create({
  track: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden'
  },
  fill: {
    borderRadius: 2,
    overflow: 'hidden',
    transformOrigin: 'left'
  }
})
