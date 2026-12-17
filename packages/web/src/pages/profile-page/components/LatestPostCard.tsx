import { useLatestUserPost } from '@audius/common/api'
import { ID } from '@audius/common/models'
import { route } from '@audius/common/utils'
import { Flex, FlexProps, PlainButton, Text } from '@audius/harmony'

import { useNavigateToPage } from 'hooks/useNavigateToPage'
import { TextPostCard } from 'pages/fan-club-detail-page/components/TextPostCard'

const messages = {
  title: 'Latest Post',
  seeAll: 'See All Posts'
}

const { profilePage } = route

type LatestPostCardProps = {
  userId: ID
  handle: string
  pt?: FlexProps['pt']
}

export const LatestPostCard = ({ userId, handle, pt }: LatestPostCardProps) => {
  const { commentId } = useLatestUserPost({ userId })
  const navigate = useNavigateToPage()

  if (!commentId) return null

  return (
    <Flex column gap='m' w='100%' pt={pt} pb='xl'>
      <Flex justifyContent='space-between' alignItems='center'>
        <Text variant='title' size='m'>
          {messages.title}
        </Text>
        <PlainButton
          variant='subdued'
          onClick={() => navigate(`${profilePage(handle)}/posts`)}
        >
          {messages.seeAll}
        </PlainButton>
      </Flex>
      <TextPostCard commentId={commentId} />
    </Flex>
  )
}
