import { useEffect } from 'react'

import { StyleSheet, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from 'react-native-reanimated'

import { Flex, LinearGradient, Text, useTheme } from '@audius/harmony-native'

import { useIsDarkSignOn } from './useIsDarkSignOn'

const messages = {
  step: (step: number, total: number) => `Step ${step} of ${total}`,
  stepLabel: (step: number) => `Step ${step}`,
  ofTotal: (total: number) => ` of ${total}`
}

type StepProgressProps = {
  step: number
  total: number
}

const Segment = ({ filled }: { filled: boolean }) => {
  const { color } = useTheme()
  const isDark = useIsDarkSignOn()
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
          backgroundColor: isDark
            ? 'rgba(255,255,255,0.14)'
            : 'rgba(64,40,140,0.12)'
        }
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.fill, fillStyle]}>
        <LinearGradient
          colors={[color.primary.primary, color.secondary.secondary]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  )
}

export const StepProgress = (props: StepProgressProps) => {
  const { step, total } = props
  const { color } = useTheme()

  return (
    <Flex
      gap='m'
      accessible
      accessibilityRole='progressbar'
      accessibilityLabel={messages.step(step, total)}
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <Text variant='title' size='m' strength='strong'>
        <Text
          variant='title'
          size='m'
          strength='strong'
          style={{ color: color.primary.primary }}
        >
          {messages.stepLabel(step)}
        </Text>
        <Text variant='title' size='m' color='subdued'>
          {messages.ofTotal(total)}
        </Text>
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
    height: 8,
    borderRadius: 4,
    overflow: 'hidden'
  },
  fill: {
    borderRadius: 4,
    overflow: 'hidden',
    transformOrigin: 'left'
  }
})
