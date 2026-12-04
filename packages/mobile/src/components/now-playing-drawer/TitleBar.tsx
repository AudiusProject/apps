import {
  Text,
  IconCaretRight,
  IconButton,
  Flex,
  Box
} from '@audius/harmony-native'

const messages = {
  nowPlaying: 'Now playing'
}

type TitleBarProps = {
  onClose: () => void
}

export const TitleBar = ({ onClose }: TitleBarProps) => {
  return (
    <Flex row alignItems='center' justifyContent='space-between' ph='l' pt='l'>
      <IconButton
        icon={IconCaretRight}
        color='subdued'
        onPress={onClose}
        iconStyle={{ transform: [{ rotate: '90deg' }] }}
      />
      <Text variant='title' size='m' color='subdued'>
        {messages.nowPlaying}
      </Text>
      <Box w={24} />
    </Flex>
  )
}
