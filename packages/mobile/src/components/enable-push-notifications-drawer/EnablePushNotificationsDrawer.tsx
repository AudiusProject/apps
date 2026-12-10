import { useCallback } from 'react'

import {
  settingsPageActions,
  PushNotificationSetting
} from '@audius/common/store'
import { useDispatch } from 'react-redux'

import {
  Flex,
  Text,
  IconCosign,
  IconUserFollow,
  IconNotificationOn,
  IconHeart,
  IconMessage,
  IconStars,
  IconRemix,
  IconRepost,
  Button,
  useTheme
} from '@audius/harmony-native'
import { NativeDrawer } from 'app/components/drawer'
import { getOnFillColor } from 'app/harmony-native/foundations/color/onFill'
import { useDrawer } from 'app/hooks/useDrawer'
const { togglePushNotificationSetting } = settingsPageActions

const messages = {
  dontMiss: "Don't Miss a Beat!",
  turnOn: 'Turn on Notifications',
  favorites: 'Favorites',
  reposts: 'Reposts',
  followers: 'Followers',
  coSigns: 'Co-Signs',
  remixes: 'Remixes',
  newReleases: 'New Releases',
  messages: 'Messages',
  enable: 'Enable Notifications'
}

const actions = [
  {
    label: messages.favorites,
    icon: IconHeart
  },
  {
    label: messages.reposts,
    icon: IconRepost
  },
  {
    label: messages.followers,
    icon: IconUserFollow
  },
  {
    label: messages.coSigns,
    icon: IconCosign
  },
  {
    label: messages.remixes,
    icon: IconRemix
  },
  {
    label: messages.newReleases,
    icon: IconStars
  },
  {
    label: messages.messages,
    icon: IconMessage
  }
]

export const EnablePushNotificationsDrawer = () => {
  const dispatch = useDispatch()
  const { onClose } = useDrawer('EnablePushNotifications')
  const { color } = useTheme()

  const enablePushNotifications = useCallback(() => {
    dispatch(
      togglePushNotificationSetting(PushNotificationSetting.MobilePush, true)
    )
    onClose()
  }, [dispatch, onClose])

  return (
    <NativeDrawer drawerName='EnablePushNotifications'>
      <Flex
        column
        justifyContent='space-evenly'
        pt='3xl'
        pb='2xl'
        ph='l'
        alignItems='center'
        gap='2xl'
      >
        <Flex column alignItems='center' gap='l'>
          <Flex
            alignItems='center'
            justifyContent='center'
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: `${color.primary.primary}1F`
            }}
          >
            <IconNotificationOn size='2xl' color='accent' />
          </Flex>
          <Flex column gap='xs' alignItems='center'>
            <Text variant='heading' size='m' color='heading'>
              {messages.dontMiss}
            </Text>
            <Text variant='body' size='l' color='subdued'>
              {messages.turnOn}
            </Text>
          </Flex>
        </Flex>
        <Flex
          column
          w='100%'
          ph='l'
          pv='s'
          style={{
            borderRadius: 20,
            borderWidth: 1,
            borderColor: color.border.default,
            backgroundColor: color.background.surface1
          }}
        >
          {actions.map(({ label, icon: Icon }) => (
            <Flex row alignItems='center' pv='s' gap='l' key={label}>
              <Icon
                size='l'
                color='accent'
                fillSecondary={getOnFillColor(
                  color.icon.accent,
                  color.icon.staticWhite
                )}
              />
              <Text variant='body' size='l' color='default'>
                {label}
              </Text>
            </Flex>
          ))}
        </Flex>
        <Button onPress={enablePushNotifications} fullWidth>
          {messages.enable}
        </Button>
      </Flex>
    </NativeDrawer>
  )
}
