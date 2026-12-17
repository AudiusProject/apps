import { ID } from '~/models'

import { useComment } from './useComment'
import { useUserPosts } from './useUserPosts'

const RECENT_POST_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

type UseLatestUserPostArgs = {
  userId: ID | null | undefined
  enabled?: boolean
}

export const useLatestUserPost = ({
  userId,
  enabled = true
}: UseLatestUserPostArgs) => {
  const { data: posts } = useUserPosts({ userId, enabled })
  const newest = posts?.find((item) => item.itemType === 'text_post')
  const newestId = newest?.itemType === 'text_post' ? newest.commentId : null
  const { data: comment } = useComment(newestId)

  const createdAt = comment?.createdAt ? new Date(comment.createdAt) : null
  const isRecent =
    createdAt != null &&
    Date.now() - createdAt.getTime() < RECENT_POST_WINDOW_MS
  const isPublic = comment?.isMembersOnly === false

  return {
    commentId: newestId != null && isRecent && isPublic ? newestId : null
  }
}
