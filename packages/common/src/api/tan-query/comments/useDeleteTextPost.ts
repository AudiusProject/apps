import { Id } from '@audius/sdk'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cloneDeep } from 'lodash'
import { useDispatch } from 'react-redux'

import { useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models'
import { toast } from '~/store/ui/toast/slice'

import { FanClubFeedItem, getFanClubFeedQueryKey } from './useFanClubFeed'
import { getUserPostsQueryKey } from './useUserPosts'
import { getCommentQueryKey } from './utils'

export type DeleteTextPostArgs = {
  commentId: ID
  userId: ID
  mint?: string
  artistId?: ID
  sortMethod?: string
}

export const useDeleteTextPost = () => {
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()
  const dispatch = useDispatch()

  const invalidateFeeds = (args: DeleteTextPostArgs) => {
    const sortMethod = args.sortMethod ?? 'newest'
    if (args.mint) {
      queryClient.invalidateQueries({
        queryKey: getFanClubFeedQueryKey({ mint: args.mint, sortMethod })
      })
    }
    queryClient.invalidateQueries({
      queryKey: getUserPostsQueryKey({
        userId: args.artistId ?? args.userId,
        sortMethod
      })
    })
  }

  return useMutation({
    mutationFn: async ({ commentId, userId }: DeleteTextPostArgs) => {
      const sdk = await audiusSdk()
      return await sdk.comments.deleteComment({
        userId: Id.parse(userId),
        commentId: Id.parse(commentId)
      })
    },
    onMutate: ({
      commentId,
      mint,
      artistId,
      userId,
      sortMethod = 'newest'
    }) => {
      const removePost = (prevData: any) => {
        if (!prevData) return prevData
        const newState = cloneDeep(prevData)
        if (newState.pages) {
          newState.pages = newState.pages.map((page: FanClubFeedItem[]) =>
            page.filter(
              (item) =>
                !(item.itemType === 'text_post' && item.commentId === commentId)
            )
          )
        }
        return newState
      }
      if (mint) {
        queryClient.setQueryData(
          getFanClubFeedQueryKey({ mint, sortMethod }),
          removePost
        )
      }
      queryClient.setQueryData(
        getUserPostsQueryKey({ userId: artistId ?? userId, sortMethod }),
        removePost
      )
      queryClient.removeQueries({
        queryKey: getCommentQueryKey(commentId),
        exact: true
      })
    },
    onSuccess: (_data, args) => {
      invalidateFeeds(args)
    },
    onError: (error: Error, args) => {
      console.error(error)
      dispatch(toast({ content: 'There was an error deleting the post.' }))
      invalidateFeeds(args)
    }
  })
}
