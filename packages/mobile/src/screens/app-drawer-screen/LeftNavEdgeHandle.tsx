import { Pressable, StyleSheet } from 'react-native'

import { IconCaretRight, useTheme } from '@audius/harmony-native'

const HANDLE_WIDTH = 22
const HANDLE_HEIGHT = 64

const messages = {
  showLeftNav: 'Show menu'
}

type LeftNavEdgeHandleProps = {
  onPress: () => void
}

export const LeftNavEdgeHandle = ({ onPress }: LeftNavEdgeHandleProps) => {
  const { color } = useTheme()

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={messages.showLeftNav}
      hitSlop={{ top: 12, bottom: 12, right: 16 }}
      style={({ pressed }) => [
        styles.handle,
        {
          backgroundColor: color.background.surface1,
          borderColor: color.border.default,
          opacity: pressed ? 0.6 : 1
        }
      ]}
    >
      <IconCaretRight size='xs' color='subdued' />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  handle: {
    position: 'absolute',
    left: 0,
    top: '50%',
    marginTop: -HANDLE_HEIGHT / 2,
    width: HANDLE_WIDTH,
    height: HANDLE_HEIGHT,
    borderTopRightRadius: HANDLE_WIDTH / 2,
    borderBottomRightRadius: HANDLE_WIDTH / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 0,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
