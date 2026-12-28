import { useState } from 'react'

import { usePlaybackDevices } from '@audius/common/hooks'
import {
  Modal,
  Pressable,
  ScrollView,
  Platform,
  useWindowDimensions
} from 'react-native'

import {
  Text,
  IconCaretRight,
  IconButton,
  Flex,
  Box
} from '@audius/harmony-native'

type TitleBarProps = { onClose: () => void }

export const TitleBar = ({ onClose }: TitleBarProps) => {
  const devices = usePlaybackDevices()
  const { width, height } = useWindowDimensions()
  // A spanned Surface Duo has a hinge through the center of the window.
  // Keep the list in the pane nearest the Devices button.
  const spanned =
    Platform.OS === 'android' &&
    /Surface Duo/i.test(Platform.constants.Model) &&
    Math.min(width, height) >= 600
  const pane = spanned
    ? width > height
      ? { paddingLeft: width / 2 + 12 }
      : { paddingBottom: height / 2 + 12 }
    : {}
  const [open, setOpen] = useState(false)
  return (
    <Flex row alignItems='center' justifyContent='space-between' ph='l' pt='l'>
      <IconButton
        icon={IconCaretRight}
        color='subdued'
        onPress={onClose}
        iconStyle={{ transform: [{ rotate: '90deg' }] }}
      />
      <Text variant='title' size='m' color='subdued'>
        Now playing
      </Text>
      <Box>
        {devices ? (
          <Pressable
            accessibilityRole='button'
            accessibilityLabel={'Playback devices, current ' + devices.current}
            hitSlop={10}
            onPress={() => setOpen(true)}
          >
            <Text variant='body' size='s'>
              Devices
            </Text>
          </Pressable>
        ) : null}
      </Box>
      {devices ? (
        <Modal
          transparent
          visible={open}
          animationType='fade'
          onRequestClose={() => setOpen(false)}
        >
          <Flex
            flex={1}
            justifyContent='center'
            alignItems='center'
            style={{ ...pane, backgroundColor: 'rgba(0,0,0,0.55)' }}
          >
            <Flex
              p='l'
              backgroundColor='white'
              borderRadius='l'
              gap='m'
              style={{ width: '88%', maxWidth: 400, maxHeight: '80%' }}
            >
              <Text variant='title' size='m'>
                Playback devices
              </Text>
              <Text variant='body' size='s'>
                {devices.message}
              </Text>
              <ScrollView>
                {devices.options.map((o) => (
                  <Pressable
                    key={o.id}
                    accessibilityRole='button'
                    accessibilityState={{ disabled: o.current }}
                    disabled={o.current}
                    style={{ paddingVertical: 14 }}
                    onPress={() => devices.transfer(o.id)}
                  >
                    <Text variant='body' size='m'>
                      {o.current ? 'Current · ' : 'Move to '}
                      {o.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable
                accessibilityRole='button'
                hitSlop={10}
                onPress={() => setOpen(false)}
              >
                <Text variant='title' size='s'>
                  Close
                </Text>
              </Pressable>
            </Flex>
          </Flex>
        </Modal>
      ) : null}
    </Flex>
  )
}
