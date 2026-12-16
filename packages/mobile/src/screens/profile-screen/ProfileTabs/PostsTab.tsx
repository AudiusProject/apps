import {
  useArtistCreatedFanClub,
  useCurrentUserId,
  useProfileUser,
  useUserPosts
} from '@audius/common/api'
import { useIsFocused } from '@react-navigation/native'
import { View } from 'react-native'

import { Box, Flex, LoadingSpinner } from '@audius/harmony-native'
import { FlatList } from 'app/components/core'
import { PostUpdateCard } from 'app/screens/coin-details-screen/components/PostUpdateCard'
import { TextPostCard } from 'app/screens/coin-details-screen/components/TextPostCard'
import { spacing } from 'app/styles/spacing'

import { EmptyProfileTile } from '../EmptyProfileTile'

export const PostsTab = () => {
  const { user_id: artistId } =
    useProfileUser({
      select: (user) => ({ user_id: user.user_id })
    }).user ?? {}
  const { data: currentUserId } = useCurrentUserId()
  const isFocused = useIsFocused()
  const isOwner = artistId != null && artistId === currentUserId

  const { data: coin } = useArtistCreatedFanClub(artistId)
  const {
    data: posts,
    isPending,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage
  } = useUserPosts({ userId: artistId, enabled: isFocused })

  const textPosts = (posts ?? []).filter(
    (item) => item.itemType === 'text_post'
  )

  if (!artistId) {
    return null
  }

  return (
    <FlatList
      data={textPosts}
      keyExtractor={(item) =>
        item.itemType === 'text_post' ? `post-${item.commentId}` : ''
      }
      ListHeaderComponent={
        isOwner ? (
          <View style={{ paddingBottom: spacing(4) }}>
            <PostUpdateCard
              artistId={artistId}
              mint={coin?.mint}
              defaultMembersOnly={false}
            />
          </View>
        ) : null
      }
      renderItem={({ item }) =>
        item.itemType === 'text_post' ? (
          <View style={{ paddingBottom: spacing(4) }}>
            <TextPostCard commentId={item.commentId} mint={coin?.mint} />
          </View>
        ) : null
      }
      ListEmptyComponent={
        isPending ? (
          <Flex justifyContent='center' style={{ marginTop: spacing(6) }}>
            <Box style={{ width: 24 }}>
              <LoadingSpinner />
            </Box>
          </Flex>
        ) : (
          <EmptyProfileTile tab='posts' />
        )
      }
      ListFooterComponent={
        isFetchingNextPage ? (
          <Flex justifyContent='center' pv='l'>
            <Box style={{ width: 24 }}>
              <LoadingSpinner />
            </Box>
          </Flex>
        ) : null
      }
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) fetchNextPage()
      }}
      contentContainerStyle={{
        paddingTop: spacing(4),
        paddingHorizontal: spacing(3),
        paddingBottom: spacing(6)
      }}
      keyboardShouldPersistTaps='handled'
      showsVerticalScrollIndicator={false}
    />
  )
}
