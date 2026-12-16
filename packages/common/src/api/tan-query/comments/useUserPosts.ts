import { useEffect } from 'react'

import { Id, OptionalHashId, OptionalId } from '@audius/sdk'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useDispatch } from 'react-redux'

import { commentFromSDK } from '~/adapters'
import { useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models'
import { toast } from '~/store/ui/toast/slice'

import { QUERY_KEYS } from '../queryKeys'
import { QueryKey } from '../types'
import { useCurrentUserId } from '../users/account/useCurrentUserId'
import { primeCommentData } from '../utils/primeCommentData'
import { primeRelatedData } from '../utils/primeRelatedData'

import { FanClubFeedItem } from './useFanClubFeed'

const USER_POSTS_PAGE_SIZE = 20

export const getUserPostsQueryKey = ({
  userId,
  sortMethod = 'newest'
}: {
  userId: ID | null | undefined
  sortMethod?: string
}) => {
  return [QUERY_KEYS.userPosts, userId, { sortMethod }] as unknown as QueryKey<
    FanClubFeedItem[]
  >
}

type UseUserPostsArgs = {
  userId: ID | null | undefined
  sortMethod?: 'top' | 'newest' | 'timestamp'
  pageSize?: number
  enabled?: boolean
}

export const useUserPosts = ({
  userId,
  sortMethod = 'newest',
  pageSize = USER_POSTS_PAGE_SIZE,
  enabled = true
}: UseUserPostsArgs) => {
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()
  const dispatch = useDispatch()
  const { data: currentUserId } = useCurrentUserId()

  const queryRes = useInfiniteQuery({
    initialPageParam: 0,
    getNextPageParam: (lastPage: FanClubFeedItem[], pages) => {
      if (lastPage?.length < pageSize) return undefined
      return (pages.length ?? 0) * pageSize
    },
    queryKey: getUserPostsQueryKey({ userId, sortMethod }),
    queryFn: async ({ pageParam }): Promise<FanClubFeedItem[]> => {
      const sdk = await audiusSdk()
      const response = await sdk.comments.getUserPosts({
        id: Id.parse(userId),
        userId: OptionalId.parse(currentUserId),
        offset: pageParam,
        limit: pageSize,
        sortMethod
      })

      primeRelatedData({ related: response.related, queryClient })

      const items: FanClubFeedItem[] = []
      for (const item of response.data) {
        if (item.item_type === 'text_post') {
          const comment = commentFromSDK(item.comment)
          if (comment) {
            primeCommentData({ comments: [comment], queryClient })
            items.push({ itemType: 'text_post', commentId: comment.id })
          }
        } else if (item.item_type === 'track') {
          const trackId = OptionalHashId.parse(item.track?.id)
          if (trackId) {
            items.push({ itemType: 'track', trackId })
          }
        }
      }
      return items
    },
    select: (data) => data.pages.flat(),
    enabled: enabled && !!userId
  })

  const { error } = queryRes

  useEffect(() => {
    if (error) {
      console.error(error)
      dispatch(
        toast({
          content: 'There was an error loading posts. Please try again.'
        })
      )
    }
  }, [error, dispatch])

  return queryRes
}
