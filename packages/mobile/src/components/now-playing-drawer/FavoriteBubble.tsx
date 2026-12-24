import { useUser } from '@audius/common/api'
import {
  formatFavoriteMomentOthers,
  formatFavoriteMomentPeople,
  type FavoriteMoment
} from '@audius/common/utils'

import { Flex, IconHeart, Text, useTheme } from '@audius/harmony-native'
import { ProfilePicture } from 'app/components/core'
import { useContentWidth } from 'app/hooks/useContentWidth'

const messages = {
  favoritedBy: (who: string) => `Favorited by ${who}`
}

const HEART_CIRCLE_SIZE = 24

type FavoriteBubbleProps = {
  moment: FavoriteMoment
}

export const FavoriteBubble = ({ moment }: FavoriteBubbleProps) => {
  const { count, followedUserId } = moment
  const contentWidth = useContentWidth()
  const { color } = useTheme()
  const { data: name } = useUser(followedUserId, {
    select: (user) => user.name
  })

  if (followedUserId ? !name : count < 2) return null

  const others = formatFavoriteMomentOthers(count)
  const people = formatFavoriteMomentPeople(count)
  const who = name ? `${name} ${others}`.trim() : people

  return (
    <Flex
      row
      alignItems='center'
      gap='s'
      pl='xs'
      pr='m'
      backgroundColor='surface2'
      accessible
      accessibilityLabel={messages.favoritedBy(who)}
      style={{
        paddingVertical: 2,
        borderRadius: 999,
        maxWidth: contentWidth * 0.85
      }}
    >
      {followedUserId ? (
        <ProfilePicture userId={followedUserId} size='small' />
      ) : (
        <Flex
          alignItems='center'
          justifyContent='center'
          w={HEART_CIRCLE_SIZE}
          h={HEART_CIRCLE_SIZE}
          style={{
            borderRadius: HEART_CIRCLE_SIZE / 2,
            backgroundColor: color.primary.p300
          }}
        >
          <IconHeart width={14} height={14} fill={color.background.white} />
        </Flex>
      )}
      <Text variant='body' size='s' numberOfLines={1} style={{ flexShrink: 1 }}>
        <Text variant='body' size='s' strength='strong'>
          {name ?? people}
        </Text>
        {name && others ? ` ${others}` : null}
      </Text>
      {followedUserId ? (
        <IconHeart width={16} height={16} fill={color.primary.p300} />
      ) : null}
    </Flex>
  )
}
