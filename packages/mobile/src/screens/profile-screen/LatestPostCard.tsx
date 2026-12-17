import { useLatestUserPost } from '@audius/common/api'
import type { ID } from '@audius/common/models'
import { ProfilePageTabs } from '@audius/common/store'

import { Flex, PlainButton, Text } from '@audius/harmony-native'
import { useJumpToTab } from 'app/components/collapsible-tabs'
import { TextPostCard } from 'app/screens/coin-details-screen/components/TextPostCard'

const messages = {
  title: 'Latest Post',
  seeAll: 'See All Posts'
}

type LatestPostCardProps = {
  userId: ID | null | undefined
}

export const LatestPostCard = ({ userId }: LatestPostCardProps) => {
  const jumpToTab = useJumpToTab()
  const { commentId } = useLatestUserPost({ userId })

  if (!commentId) return null

  return (
    <Flex gap='m' pt='l' ph='l'>
      <Flex row justifyContent='space-between' alignItems='center'>
        <Text variant='title' size='m'>
          {messages.title}
        </Text>
        <PlainButton
          variant='subdued'
          onPress={() => jumpToTab(ProfilePageTabs.POSTS)}
        >
          {messages.seeAll}
        </PlainButton>
      </Flex>
      <TextPostCard commentId={commentId} />
    </Flex>
  )
}
