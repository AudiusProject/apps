import {
  Text,
  IconCaretRight,
  IconStars,
  IconButton,
  Flex,
  Box
} from '@audius/harmony-native'

const messages = {
  nowPlaying: 'Now playing',
  visualizer: 'Visualizer'
}

type TitleBarProps = {
  onClose: () => void
  isVisualizerOn?: boolean
  onToggleVisualizer?: () => void
}

export const TitleBar = (props: TitleBarProps) => {
  const { onClose, isVisualizerOn, onToggleVisualizer } = props
  return (
    <Flex row alignItems='center' justifyContent='space-between' ph='l' pt='l'>
      <IconButton
        icon={IconCaretRight}
        onPress={onClose}
        iconStyle={{ transform: [{ rotate: '90deg' }] }}
      />
      <Text variant='title' size='m' color='subdued'>
        {messages.nowPlaying}
      </Text>
      {onToggleVisualizer ? (
        <IconButton
          icon={IconStars}
          color={isVisualizerOn ? 'active' : 'subdued'}
          onPress={onToggleVisualizer}
          accessibilityLabel={messages.visualizer}
          accessibilityState={{ selected: !!isVisualizerOn }}
        />
      ) : (
        <Box w={24} />
      )}
    </Flex>
  )
}
