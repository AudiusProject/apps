import {
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react'

import {
  useCurrentAccount,
  useCurrentUserId,
  usePostComment
} from '@audius/common/api'
import { ID } from '@audius/common/models'
import { formatCommentTrackTimestamp, formatCount } from '@audius/common/utils'
import { Box, Flex, IconMessage } from '@audius/harmony'
import { CommentMention, EntityType } from '@audius/sdk'

import { Avatar } from 'components/avatar'
import { ComposerInput } from 'components/composer-input/ComposerInput'
import { VanityMetric } from 'components/entity/VanityMetrics'
import { useRequiresAccountFn } from 'hooks/useRequiresAccount'
import { audioPlayer } from 'services/audio-player'

const messages = {
  comments: 'Comments',
  commentAt: (time: string) => `Comment at ${time}`
}

const SORT_BY_TIMESTAMP = 'timestamp'
const POLL_MS = 500

const usePlaybackSecond = (isPlaying: boolean) => {
  const [second, setSecond] = useState(() =>
    Math.floor(audioPlayer?.getPosition() ?? 0)
  )

  useEffect(() => {
    const tick = () => setSecond(Math.floor(audioPlayer?.getPosition() ?? 0))
    tick()
    if (!isPlaying) return
    const interval = window.setInterval(tick, POLL_MS)
    return () => window.clearInterval(interval)
  }, [isPlaying])

  return second
}

type TrackTileCommentPromptProps = {
  commentCount: number
  isPlaying: boolean
  onOpen: () => void
}

export const TrackTileCommentPrompt = ({
  commentCount,
  isPlaying,
  onOpen
}: TrackTileCommentPromptProps) => {
  const { data: currentUserId } = useCurrentUserId()
  const { data: guestEmail } = useCurrentAccount({
    select: (account) => account?.guestEmail
  })
  const { requiresAccount } = useRequiresAccountFn()
  const second = usePlaybackSecond(isPlaying)

  const handleClick = useCallback(() => {
    if (!currentUserId || guestEmail) {
      requiresAccount()
      return
    }
    onOpen()
  }, [currentUserId, guestEmail, requiresAccount, onOpen])

  return (
    <VanityMetric
      variant='visible'
      onClick={handleClick}
      css={{ fontVariantNumeric: 'tabular-nums' }}
    >
      <IconMessage size='s' color='accent' title={messages.comments} />
      {commentCount > 0 ? `${formatCount(commentCount)} · ` : null}
      {messages.commentAt(formatCommentTrackTimestamp(second))}
    </VanityMetric>
  )
}

type TrackTileCommentComposerProps = {
  trackId: ID
  isPlaying: boolean
  onClose: () => void
}

export const TrackTileCommentComposer = ({
  trackId,
  isPlaying,
  onClose
}: TrackTileCommentComposerProps) => {
  const { data: currentUserId } = useCurrentUserId()
  const { mutate: postComment } = usePostComment()
  const [messageId, setMessageId] = useState(0)
  const second = usePlaybackSecond(isPlaying)
  const valueRef = useRef('')

  const handleChange = useCallback((value: string) => {
    valueRef.current = value
  }, [])

  const handleBlur = useCallback(
    (e: FocusEvent<HTMLDivElement>) => {
      if (e.currentTarget.contains(e.relatedTarget)) return
      if (!valueRef.current) onClose()
    },
    [onClose]
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    },
    [onClose]
  )

  const handleSubmit = useCallback(
    (message: string, _: unknown, mentions: CommentMention[]) => {
      if (!message || !currentUserId) return
      postComment({
        userId: currentUserId,
        trackId,
        body: message,
        trackTimestampS: Math.floor(audioPlayer?.getPosition() ?? 0),
        mentions,
        currentSort: SORT_BY_TIMESTAMP
      })
      setMessageId((id) => id + 1)
      onClose()
    },
    [currentUserId, postComment, trackId, onClose]
  )

  const stopPropagation = useCallback(
    (e: MouseEvent) => e.stopPropagation(),
    []
  )

  return (
    <Flex
      gap='s'
      alignItems='center'
      w='100%'
      pt='s'
      pb='xs'
      onClick={stopPropagation}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      css={{ cursor: 'auto' }}
    >
      {currentUserId ? (
        <Box css={{ flexShrink: 0 }}>
          <Avatar userId={currentUserId} size='small' aria-hidden />
        </Box>
      ) : null}
      <Box flex={1}>
        <ComposerInput
          placeholder={messages.commentAt(formatCommentTrackTimestamp(second))}
          entityId={trackId}
          entityType={EntityType.TRACK}
          messageId={messageId}
          maxLength={400}
          maxMentions={10}
          autoFocus
          onChange={handleChange}
          onSubmit={handleSubmit}
        />
      </Box>
    </Flex>
  )
}
