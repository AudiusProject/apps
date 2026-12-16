import { useArtistCreatedFanClub, useUserPosts } from '@audius/common/api'
import { User } from '@audius/common/models'
import { Button, Flex, LoadingSpinner, Text } from '@audius/harmony'

import { PostUpdateCard } from 'pages/fan-club-detail-page/components/PostUpdateCard'
import { TextPostCard } from 'pages/fan-club-detail-page/components/TextPostCard'

const messages = {
  loadMore: 'Load More',
  emptyOwner: 'Share an update with everyone who follows you.',
  emptyOther: (name: string) => `${name} hasn't posted anything yet.`
}

type PostsTabProps = {
  profile: User
  isOwner: boolean
}

export const PostsTab = ({ profile, isOwner }: PostsTabProps) => {
  const { user_id: artistId, name } = profile
  const { data: coin } = useArtistCreatedFanClub(artistId)
  const {
    data: posts,
    isPending,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage
  } = useUserPosts({ userId: artistId })

  const textPosts = (posts ?? []).filter(
    (item) => item.itemType === 'text_post'
  )

  return (
    <Flex column gap='l' w='100%' pv='l'>
      {isOwner ? (
        <PostUpdateCard
          artistId={artistId}
          mint={coin?.mint}
          defaultMembersOnly={false}
        />
      ) : null}

      {isPending ? (
        <Flex justifyContent='center' pv='l'>
          <LoadingSpinner css={{ width: 24, height: 24 }} />
        </Flex>
      ) : textPosts.length === 0 ? (
        <Flex justifyContent='center' p='l'>
          <Text variant='body' size='m' color='subdued'>
            {isOwner ? messages.emptyOwner : messages.emptyOther(name)}
          </Text>
        </Flex>
      ) : (
        <Flex column gap='m'>
          {textPosts.map((item) =>
            item.itemType === 'text_post' ? (
              <TextPostCard
                key={`post-${item.commentId}`}
                commentId={item.commentId}
                mint={coin?.mint}
              />
            ) : null
          )}
          {hasNextPage ? (
            <Flex justifyContent='center'>
              <Button
                variant='secondary'
                size='small'
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? <LoadingSpinner /> : messages.loadMore}
              </Button>
            </Flex>
          ) : null}
        </Flex>
      )}
    </Flex>
  )
}
