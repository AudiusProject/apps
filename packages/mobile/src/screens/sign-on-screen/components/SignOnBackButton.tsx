import { useNavigation } from '@react-navigation/native'
import { Pressable } from 'react-native'

import { IconArrowLeft, spacing } from '@audius/harmony-native'

const messages = {
  back: 'Back'
}

/** Plain arrow back button (no pill or glass behind it). */
export const SignOnBackButton = () => {
  const navigation = useNavigation()
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={messages.back}
      hitSlop={spacing.m}
      onPress={navigation.goBack}
      style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
    >
      <IconArrowLeft size='l' color='default' />
    </Pressable>
  )
}
