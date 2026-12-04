import { useEffect } from 'react'

import { StyleSheet, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from 'react-native-reanimated'

import { Flex, Text, useTheme } from '@audius/harmony-native'

import { useIsDarkSignOn } from './useIsDarkSignOn'

const messages = {
  step: (step: number, total: number) => `Step ${step} of ${total}`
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
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.fill,
          { backgroundColor: color.primary.primary },
          fillStyle
        ]}
      />
    </View>
  )
}

/** Segmented capsule progress indicator shown above sign-up headings. */
export const StepProgress = (props: StepProgressProps) => {
  const { step, total } = props

  return (
    <Flex
      gap='s'
      accessible
      accessibilityRole='progressbar'
      accessibilityLabel={messages.step(step, total)}
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <Text variant='label' size='s' color='accent'>
        {messages.step(step, total)}
      </Text>
      <Flex direction='row' gap='xs'>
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
    transformOrigin: 'left'
  }
})
