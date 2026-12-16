import { Id } from '@audius/sdk'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useQueryContext } from '~/api/tan-query/utils'
import { Comment, ID } from '~/models'
import { toast } from '~/store/ui/toast/slice'

import { getFanClubFeedQueryKey } from './useFanClubFeed'
import { getUserPostsQueryKey } from './useUserPosts'
import { getCommentQueryKey } from './utils'

export type PostTextUpdateArgs = {
  userId: ID
  entityId: ID
  body: string
  mint?: string
  isMembersOnly?: boolean
  videoUrl?: string
}

export const usePostTextUpdate = () => {
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()

  const invalidateFeeds = (args: PostTextUpdateArgs) => {
    if (args.mint) {
      queryClient.invalidateQueries({
        queryKey: getFanClubFeedQueryKey({
          mint: args.mint,
          sortMethod: 'newest'
        })
      })
    }
    queryClient.invalidateQueries({
      queryKey: getUserPostsQueryKey({ userId: args.entityId })
    })
  }

  return useMutation({
    mutationFn: async (args: PostTextUpdateArgs & { newId?: ID }) => {
      const sdk = await audiusSdk()
      return await sdk.comments.createComment({
        userId: Id.parse(args.userId)!,
        metadata: {
          commentId: args.newId,
          entityId: args.entityId,
          entityType: 'FanClub',
          body: args.body,
          mentions: [],
          isMembersOnly: args.isMembersOnly ?? true,
          videoUrl: args.videoUrl
        } as any
      })
    },
    onMutate: async (args: PostTextUpdateArgs & { newId?: ID }) => {
      const { userId, body, entityId, mint, isMembersOnly, videoUrl } = args
      const sdk = await audiusSdk()
      const newId = await sdk.comments.generateCommentId()
      args.newId = newId

      const newComment: Comment = {
        id: newId,
        entityId,
        entityType: 'FanClub',
        userId,
        message: body,
        mentions: [],
        isEdited: false,
        trackTimestampS: undefined,
        reactCount: 0,
        replyCount: 0,
        replies: undefined,
        createdAt: new Date().toISOString(),
        updatedAt: undefined,
        isMembersOnly: isMembersOnly ?? true,
        videoUrl
      }

      queryClient.setQueryData(getCommentQueryKey(newId), newComment)

      const prependPost = (prevData: any) => {
        if (!prevData) return prevData
        const newState = structuredClone(prevData)
        if (newState.pages?.[0]) {
          newState.pages[0].unshift({
            itemType: 'text_post' as const,
            commentId: newId
          })
        }
        return newState
      }
      if (mint) {
        queryClient.setQueryData(
          getFanClubFeedQueryKey({ mint, sortMethod: 'newest' }),
          prependPost
        )
      }
      queryClient.setQueryData(
        getUserPostsQueryKey({ userId: entityId }),
        prependPost
      )

      return { newId }
    },
    onSuccess: (_data, args) => {
      invalidateFeeds(args)
    },
    onError: (error: Error, args) => {
      console.error(error)
      toast({
        content: 'There was an error posting your update. Please try again.'
      })
      invalidateFeeds(args)
    }
  })
}
