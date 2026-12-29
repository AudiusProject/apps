import type { ReactElement } from 'react'

import type { ID, AccessConditions } from '@audius/common/models'
import { isContentUSDCPurchaseGated } from '@audius/common/models'
import type { PurchaseableContentType } from '@audius/common/store'
import { formatCount } from '@audius/common/utils'
import type { Nullable } from '@audius/common/utils'
import { TouchableOpacity, View } from 'react-native'

import {
  Flex,
  Text,
  IconButton,
  IconKebabHorizontal,
  IconPencil,
  IconRocket,
  IconShare
} from '@audius/harmony-native'
import { FavoriteButton } from 'app/components/favorite-button'
import { RepostButton } from 'app/components/repost-button'
import { useIsUSDCEnabled } from 'app/hooks/useIsUSDCEnabled'
import { flexRowCentered, makeStyles } from 'app/styles'
import type { GestureResponderHandler } from 'app/types/gesture'

import { LineupTileAccessStatus } from './LineupTileAccessStatus'
import { useTilePressBlock } from './TilePressBlockContext'
import { CommentMetric } from './TrackTileMetrics'
import type { LineupTileSource } from './types'

const messages = {
  shareButtonLabel: 'Share Content',
  overflowButtonLabel: 'More Options',
  editButtonLabel: 'Edit Content',
  publishButtonLabel: 'Publish Content'
}

type Props = {
  trackCounts?: { repostCount: number; saveCount: number }
  disabled?: boolean
  readonly?: boolean
  hasReposted?: boolean
  hasSaved?: boolean
  isOwner?: boolean
  isShareHidden?: boolean
  isUnlisted?: boolean
  contentId?: ID
  contentType?: PurchaseableContentType
  streamConditions?: Nullable<AccessConditions>
  hasStreamAccess?: boolean
  source?: LineupTileSource
  onPressOverflow?: GestureResponderHandler
  onPressRepost?: GestureResponderHandler
  onPressSave?: GestureResponderHandler
  onPressShare?: GestureResponderHandler
  onPressPublish?: GestureResponderHandler
  onPressEdit?: GestureResponderHandler
}

const useStyles = makeStyles(({ spacing, palette }) => ({
  trackStrip: {
    ...flexRowCentered(),
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: spacing(2),
    borderTopWidth: 1,
    borderTopColor: palette.neutralLight8
  },
  action: {
    ...flexRowCentered(),
    gap: 4,
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center'
  },
  bottomButtons: {
    ...flexRowCentered(),
    justifyContent: 'space-between',
    marginHorizontal: spacing(2),
    paddingVertical: spacing(2),
    borderTopWidth: 1,
    borderTopColor: palette.neutralLight8
  },
  button: {
    height: spacing(6),
    width: spacing(6)
  }
}))

export const LineupTileActionButtons = ({
  trackCounts,
  disabled,
  hasReposted,
  hasSaved,
  isOwner,
  isShareHidden,
  isUnlisted,
  contentId,
  contentType,
  hasStreamAccess = false,
  readonly = false,
  streamConditions,
  source,
  onPressOverflow,
  onPressRepost,
  onPressSave,
  onPressShare,
  onPressPublish,
  onPressEdit
}: Props) => {
  const styles = useStyles()
  const blockTilePress = useTilePressBlock()
  const isUSDCEnabled = useIsUSDCEnabled()

  const wrapWithBlock = (handler?: GestureResponderHandler) =>
    handler
      ? () => {
          blockTilePress?.()
          handler()
        }
      : undefined
  const isUSDCPurchase =
    isUSDCEnabled && isContentUSDCPurchaseGated(streamConditions)
  const showPublishButton = isOwner && isUnlisted

  const repostButton = (
    <RepostButton
      wrapperStyle={styles.button}
      onPressIn={blockTilePress}
      onPress={onPressRepost}
      isActive={hasReposted}
      isDisabled={disabled}
      {...(trackCounts
        ? {
            style: styles.action,
            hitSlop: 0,
            accessibilityRole: 'button' as const,
            accessibilityState: { selected: !!hasReposted },
            accessibilityLabel: isUnlisted
              ? 'Repost'
              : `Repost, ${trackCounts.repostCount}`
          }
        : {})}
    >
      {trackCounts && !isUnlisted ? (
        <Text size='xs' color={hasReposted ? 'accent' : 'subdued'}>
          {formatCount(trackCounts.repostCount)}
        </Text>
      ) : null}
    </RepostButton>
  )

  const favoriteButton = (
    <FavoriteButton
      wrapperStyle={styles.button}
      onPressIn={blockTilePress}
      onPress={onPressSave}
      isActive={hasSaved}
      isDisabled={disabled}
      {...(trackCounts
        ? {
            style: styles.action,
            hitSlop: 0,
            accessibilityRole: 'button' as const,
            accessibilityState: { selected: !!hasSaved },
            accessibilityLabel: isUnlisted
              ? 'Favorite'
              : `Favorite, ${trackCounts.saveCount}`
          }
        : {})}
    >
      {trackCounts && !isUnlisted ? (
        <Text size='xs' color={hasSaved ? 'accent' : 'subdued'}>
          {formatCount(trackCounts.saveCount)}
        </Text>
      ) : null}
    </FavoriteButton>
  )

  const shareButton = (
    <TouchableOpacity
      onPressIn={blockTilePress}
      onPress={wrapWithBlock(onPressShare)}
      disabled={disabled}
      activeOpacity={0.7}
      style={trackCounts ? styles.action : styles.button}
      accessibilityLabel={messages.shareButtonLabel}
      accessibilityRole='button'
    >
      {trackCounts ? (
        <IconShare color='subdued' size='l' />
      ) : (
        <IconButton
          color='subdued'
          icon={IconShare}
          disabled={disabled}
          aria-label={messages.shareButtonLabel}
          size='l'
          style={{ padding: 0 }}
          pointerEvents='none'
        />
      )}
    </TouchableOpacity>
  )

  const moreButton = (
    <TouchableOpacity
      onPressIn={blockTilePress}
      onPress={wrapWithBlock(onPressOverflow)}
      disabled={disabled}
      activeOpacity={0.7}
      style={trackCounts ? styles.action : styles.button}
      accessibilityLabel={messages.overflowButtonLabel}
      accessibilityRole='button'
    >
      {trackCounts ? (
        <IconKebabHorizontal color='subdued' size='l' />
      ) : (
        <IconButton
          color='subdued'
          icon={IconKebabHorizontal}
          disabled={disabled}
          aria-label={messages.overflowButtonLabel}
          size='l'
          style={{ padding: 0 }}
          pointerEvents='none'
        />
      )}
    </TouchableOpacity>
  )

  const editButton = (
    <IconButton
      color='subdued'
      icon={IconPencil}
      disabled={disabled}
      onPress={wrapWithBlock(onPressEdit)}
      aria-label={messages.editButtonLabel}
      size='l'
      style={{
        padding: 0
      }}
    />
  )

  const publishButton = (
    <IconButton
      color='subdued'
      icon={IconRocket}
      disabled={disabled}
      onPress={wrapWithBlock(onPressPublish)}
      aria-label={messages.publishButtonLabel}
      size='l'
      style={{
        padding: 0
      }}
    />
  )

  const showGatedAccessStatus = contentId && !hasStreamAccess
  const showLeftButtons = !showGatedAccessStatus

  if (trackCounts && contentId && !readonly && showLeftButtons) {
    return (
      <View style={styles.trackStrip}>
        {isOwner ? editButton : repostButton}
        {isOwner ? (showPublishButton ? publishButton : null) : favoriteButton}
        {!isUnlisted ? <CommentMetric trackId={contentId} action /> : null}
        {!isShareHidden ? shareButton : null}
        {moreButton}
      </View>
    )
  }
  let content: ReactElement | null = null
  if (readonly) {
    if (isUSDCPurchase && showGatedAccessStatus && contentType) {
      content = (
        <View>
          <LineupTileAccessStatus
            contentId={contentId}
            contentType={contentType}
            streamConditions={streamConditions}
            hasStreamAccess={hasStreamAccess}
            source={source}
          />
        </View>
      )
    }
  } else {
    content = (
      <Flex direction='row' justifyContent='space-between' w='100%'>
        <Flex gap='2xl' direction='row' alignItems='center'>
          {showGatedAccessStatus && contentType && streamConditions != null ? (
            <LineupTileAccessStatus
              contentId={contentId}
              contentType={contentType}
              streamConditions={streamConditions}
              hasStreamAccess={hasStreamAccess}
              source={source}
            />
          ) : null}
          {showLeftButtons && (
            <>
              {!isOwner ? repostButton : null}
              {!isOwner ? favoriteButton : null}
              {!isShareHidden ? shareButton : null}
              {isOwner ? editButton : null}
              {showPublishButton ? publishButton : null}
            </>
          )}
        </Flex>
        {moreButton}
      </Flex>
    )
  }

  return content ? <View style={styles.bottomButtons}>{content}</View> : null
}
