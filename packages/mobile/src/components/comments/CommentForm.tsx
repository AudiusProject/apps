import { useCallback, useEffect, useRef, useState } from 'react'

import { useUser } from '@audius/common/api'
import { useCurrentCommentSection } from '@audius/common/context'
import { commentsMessages as messages } from '@audius/common/messages'
import type { UserMetadata } from '@audius/common/models'
import type { CommentMention } from '@audius/sdk'
import type { TextInput as RNTextInput, TextInputProps } from 'react-native'

import {
  Box,
  Flex,
  IconButton,
  IconClose,
  spacing,
  Text,
  useTheme
} from '@audius/harmony-native'
import { useOpenSignOn } from 'app/hooks/useRequiresAccount'

import { ComposerInput } from '../composer-input'
import { ProfilePicture } from '../core'

type CommentFormHelperTextProps = {
  replyingToUserHandle?: string
}

const replyInitialMessage = (handle: string) => `@${handle} `

const CommentFormHelperText = (props: CommentFormHelperTextProps) => {
  const { replyingToUserHandle } = props
  const { replyingAndEditingState, setReplyingAndEditingState } =
    useCurrentCommentSection()
  const { color, spacing } = useTheme()
  const { replyingToComment } = replyingAndEditingState ?? {}

  const text = replyingToComment
    ? messages.replyingTo(replyingToUserHandle ?? '')
    : messages.editing

  const handlePressClear = useCallback(() => {
    setReplyingAndEditingState?.(undefined)
  }, [setReplyingAndEditingState])

  return (
    <Flex
      direction='row'
      alignItems='center'
      justifyContent='space-between'
      style={{
        borderColor: color.neutral.n150,
        backgroundColor: color.background.surface1,
        borderWidth: 1,
        borderBottomWidth: 0,
        borderTopLeftRadius: spacing.unit1,
        borderTopRightRadius: spacing.unit1,
        padding: spacing.xs,
        paddingLeft: spacing.m
      }}
    >
      <Text size='s'>{text}</Text>
      <IconButton
        size='2xs'
        icon={IconClose}
        onPress={handlePressClear}
        color='default'
        hitSlop={10}
      />
    </Flex>
  )
}

type CommentFormProps = {
  onSubmit?: (commentMessage: string, mentions?: CommentMention[]) => void
  initialValue?: string
  isLoading?: boolean
  onAutocompleteChange?: (isActive: boolean, value: string) => void
  setAutocompleteHandler?: (handler: (user: UserMetadata) => void) => void
  TextInputComponent?: typeof RNTextInput
  onPressIn?: TextInputProps['onPressIn']
  readOnly?: boolean
  autoFocus?: boolean
  isPreview?: boolean
}

export const CommentForm = (props: CommentFormProps) => {
  const {
    isLoading,
    setAutocompleteHandler,
    onAutocompleteChange,
    onSubmit = () => {},
    initialValue,
    TextInputComponent,
    onPressIn,
    readOnly,
    autoFocus
  } = props
  const [messageId, setMessageId] = useState(0)
  const [initialMessage, setInitialMessage] = useState(initialValue)
  const [initialMentions, setInitialMentions] = useState<CommentMention[]>([])
  const { currentUserId, entityId, replyingAndEditingState } =
    useCurrentCommentSection()
  const { replyingToComment, editingComment } = replyingAndEditingState ?? {}
  const ref = useRef<RNTextInput>(null)
  const adjustedCursorPosition = useRef(false)
  // Listening without an account: tapping the field opens sign-up instead
  const isSignedOut = !currentUserId
  const openSignOn = useOpenSignOn()
  const handlePressIn: TextInputProps['onPressIn'] = isSignedOut
    ? () => openSignOn()
    : onPressIn

  const replyingToUserId = Number(replyingToComment?.userId)
  const { data: partialReplyingToUser } = useUser(replyingToUserId, {
    select: (user) => ({
      handle: user.handle,
      user_id: user.user_id
    })
  })
  const { handle: replyingToUserHandle } = partialReplyingToUser ?? {}

  const handleSubmit = useCallback(
    (message: string, mentions?: CommentMention[]) => {
      onSubmit(message, mentions)
      setMessageId((id) => ++id)
      setTimeout(() => ref.current?.blur())
    },
    [onSubmit]
  )

  const focusInput = useCallback(() => {
    setTimeout(() => ref.current?.focus())
  }, [ref])

  useEffect(() => {
    if (replyingToComment && replyingToUserHandle && replyingToUserId) {
      setInitialMessage(replyInitialMessage(replyingToUserHandle))
      setInitialMentions([
        {
          handle: replyingToUserHandle,
          userId: replyingToUserId
        }
      ])
      focusInput()
    }
  }, [replyingToComment, replyingToUserHandle, replyingToUserId, focusInput])

  useEffect(() => {
    if (editingComment) {
      setInitialMessage(editingComment.message)
      setInitialMentions(editingComment.mentions ?? [])
      focusInput()
    }
  }, [editingComment, focusInput])

  useEffect(() => {
    if (autoFocus) {
      focusInput()
    }
  }, [autoFocus, focusInput])

  const handleLayout = useCallback(() => {
    if (
      (replyingToComment || editingComment) &&
      ref.current &&
      !adjustedCursorPosition.current
    ) {
      const initialMessageLength = initialMessage?.length ?? 0
      ref.current.setSelection(initialMessageLength, initialMessageLength)
      adjustedCursorPosition.current = true
    }
  }, [editingComment, initialMessage?.length, replyingToComment])

  const showHelperText = editingComment || replyingToComment

  return (
    <Flex direction='row' gap='m' alignItems='center'>
      {currentUserId ? (
        <Flex alignSelf='flex-start' pt='unit1' alignItems='center'>
          <ProfilePicture
            userId={currentUserId}
            style={{ width: 40, height: 40, flexShrink: 0 }}
          />
        </Flex>
      ) : null}
      <Flex flex={1}>
        {showHelperText ? (
          <CommentFormHelperText replyingToUserHandle={replyingToUserHandle} />
        ) : null}
        <Box flex={1}>
          <ComposerInput
            ref={ref}
            onAutocompleteChange={onAutocompleteChange}
            setAutocompleteHandler={setAutocompleteHandler}
            isLoading={isLoading}
            messageId={messageId}
            entityId={entityId}
            presetMessage={initialMessage}
            presetUserMentions={initialMentions}
            placeholder={messages.addComment}
            onSubmit={handleSubmit}
            TextInputComponent={TextInputComponent}
            onPressIn={handlePressIn}
            readOnly={readOnly || isSignedOut}
            onLayout={handleLayout}
            maxLength={400}
            maxMentions={10}
            styles={{
              container: {
                borderTopLeftRadius: showHelperText ? 0 : spacing.unit1,
                borderTopRightRadius: showHelperText ? 0 : spacing.unit1
              }
            }}
          />
        </Box>
      </Flex>
    </Flex>
  )
}
