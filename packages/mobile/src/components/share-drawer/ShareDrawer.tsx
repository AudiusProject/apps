import React, { useCallback, useEffect, useRef, useState } from 'react'

import { useCurrentUserId, useResetTrackShareKey } from '@audius/common/api'
import {
  useIsManagedAccount,
  useShareAction,
  useShareContent
} from '@audius/common/hooks'
import { exploreMessages } from '@audius/common/messages'
import { Name, ShareSource } from '@audius/common/models'
import { registerNiceModalId } from '@audius/common/services'
import {
  collectionsSocialActions,
  tracksSocialActions,
  usersSocialActions,
  shareModalUISelectors
} from '@audius/common/store'
import { withTrackShareKey } from '@audius/common/utils'
import NiceModal, { useModal } from '@ebay/nice-modal-react'
import Clipboard from '@react-native-clipboard/clipboard'
import { Linking } from 'react-native'
import ViewShot from 'react-native-view-shot'
import { useDispatch, useSelector } from 'react-redux'

import {
  IconInstagram,
  IconLink,
  IconMessage,
  IconRefresh,
  IconShare,
  IconSnapChat,
  IconX,
  IconTikTok
} from '@audius/harmony-native'
import { useDrawer } from 'app/hooks/useDrawer'
import { useNavigation } from 'app/hooks/useNavigation'
import { useToast } from 'app/hooks/useToast'
import type { AppTabScreenParamList } from 'app/screens/app-screen'
import { make, track } from 'app/services/analytics'
import { makeStyles } from 'app/styles'
import { getTrackRoute, getWeeklyRotationRoute } from 'app/utils/routes'
import share from 'app/utils/share'
import { useThemeColors } from 'app/utils/theme'

import { ActionDrawerWithoutRedux } from '../action-drawer/ActionDrawerWithoutRedux'
import { Text } from '../core'

import { ShareToStorySticker } from './ShareToStorySticker'
import { messages } from './messages'
import { useShareToStory } from './useShareToStory'
import { getContentUrl, getStatHeadline, getXShareUrl } from './utils'

const { getShareRequest, getShareSource } = shareModalUISelectors
const { shareUser } = usersSocialActions
const { shareTrack } = tracksSocialActions
const { shareCollection } = collectionsSocialActions

export const shareToastTimeout = 1500

const useStyles = makeStyles(({ spacing }) => ({
  titleHelperText: {
    paddingHorizontal: spacing(4),
    marginBottom: spacing(4),
    textAlign: 'center'
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingVertical: spacing(3),
    paddingHorizontal: spacing(6)
  },
  viewShot: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: -1,
    pointerEvents: 'none'
    // No opacity: 0 — native capture can produce a blank image for transparent views.
    // Kept in viewport so iOS loads images; hidden behind the drawer via zIndex.
  }
}))

export const ShareDrawer = NiceModal.create(() => {
  const styles = useStyles()
  const isManagedAccount = useIsManagedAccount()
  const viewShotRef = useRef<ViewShot | null>(null) as React.RefObject<ViewShot>
  const navigation = useNavigation<AppTabScreenParamList>()
  const sendShareAction = useShareAction()

  const modal = useModal()
  const isOpen = modal.visible
  const onClose = useCallback(() => {
    modal.hide()
  }, [modal])
  const { onClose: onCloseNowPlaying } = useDrawer('NowPlaying')

  const { secondary } = useThemeColors()
  const dispatch = useDispatch()
  const request = useSelector(getShareRequest)
  const source = useSelector(getShareSource)
  const content = useShareContent(request)
  const { data: accountUserId } = useCurrentUserId()
  const { toast } = useToast()
  const isOwner =
    content?.type === 'track' && accountUserId === content.artist.user_id
  const shareType = content?.type ?? 'track'

  const storyContent =
    content?.type === 'track' || content?.type === 'milestone' ? content : null
  const isStreamGatedTrack = !!storyContent?.track.is_stream_gated

  const hiddenOwnTrack =
    isOwner && content?.type === 'track' && content.track.is_unlisted
      ? content.track
      : null
  const { mutateAsync: resetTrackShareKey } = useResetTrackShareKey()
  const [isConfirmingResetLink, setIsConfirmingResetLink] = useState(false)

  useEffect(() => {
    if (!isOpen) setIsConfirmingResetLink(false)
  }, [isOpen])

  const handleResetLink = useCallback(async () => {
    if (!hiddenOwnTrack) return
    if (!isConfirmingResetLink) {
      setIsConfirmingResetLink(true)
      return
    }
    setIsConfirmingResetLink(false)
    try {
      const shareKey = await resetTrackShareKey({
        trackId: hiddenOwnTrack.track_id
      })
      Clipboard.setString(
        withTrackShareKey(getTrackRoute(hiddenOwnTrack, true), shareKey)
      )
      toast({
        content: messages.resetLinkToast,
        type: 'info',
        timeout: shareToastTimeout
      })
      onClose()
    } catch (e) {
      console.error(e)
      toast({
        content: messages.resetLinkError,
        type: 'error',
        timeout: shareToastTimeout
      })
    }
  }, [
    hiddenOwnTrack,
    isConfirmingResetLink,
    resetTrackShareKey,
    toast,
    onClose
  ])

  const handleShareToDirectMessage = useCallback(async () => {
    if (!content) return
    navigation.navigate('ChatUserList', {
      presetMessage: getContentUrl(content),
      defaultUserList: 'chats'
    })
    track(
      make({
        eventName: Name.CHAT_ENTRY_POINT,
        source: 'share',
        kind: content.type === 'milestone' ? 'track' : content.type
      })
    )
    if (source === ShareSource.NOW_PLAYING) {
      onCloseNowPlaying()
    }
  }, [content, navigation, source, onCloseNowPlaying])

  const handleShareToX = useCallback(async () => {
    if (!content) return
    const xShareUrl = await getXShareUrl(content)
    const isSupported = await Linking.canOpenURL(xShareUrl)
    if (isSupported) {
      Linking.openURL(xShareUrl)
    } else {
      console.error(`Can't open: ${xShareUrl}`)
    }
    if (content.type === 'weeklyRotation' && source) {
      track(
        make({
          eventName: Name.SHARE_TO_TWITTER,
          kind: 'weeklyRotation',
          id: content.user.user_id,
          url: getContentUrl(content),
          source
        })
      )
    }
  }, [content, source])

  const {
    handleShareToStoryStickerLoad,
    handleShareToInstagramStory,
    handleShareToSnapchat,
    handleShareToTikTok: handleShareVideoToTiktok,
    selectedPlatform,
    stickerArtworkSource
  } = useShareToStory({ content, viewShotRef })

  const handleCopyLink = useCallback(() => {
    if (!content) return
    const link = getContentUrl(content)
    Clipboard.setString(link)
    toast({
      content: messages.toast(shareType === 'milestone' ? 'track' : shareType),
      type: 'info',
      timeout: shareToastTimeout
    })
    if (content.type === 'weeklyRotation' && source) {
      track(
        make({
          eventName: Name.SHARE,
          kind: 'weeklyRotation',
          id: `${content.user.user_id}`,
          url: link,
          source,
          channel: 'copyLink'
        })
      )
    }
  }, [toast, content, shareType, source])

  const handleOpenShareSheet = useCallback(() => {
    if (!source || !content) return
    switch (content.type) {
      case 'track':
      case 'milestone':
        dispatch(shareTrack(content.track.track_id, source))
        break
      case 'profile':
        dispatch(shareUser(content.profile.user_id, source))
        break
      case 'album':
        dispatch(shareCollection(content.album.playlist_id, source))
        break
      case 'playlist':
        dispatch(shareCollection(content.playlist.playlist_id, source))
        break
      case 'weeklyRotation': {
        const url = getWeeklyRotationRoute(content.user)
        share({
          url,
          message: exploreMessages.weeklyRotationFor(content.user.name)
        })
        track(
          make({
            eventName: Name.SHARE,
            kind: 'weeklyRotation',
            id: `${content.user.user_id}`,
            url,
            source,
            channel: 'shareSheet'
          })
        )
        break
      }
    }
  }, [dispatch, content, source])

  const isShareableTrack =
    !!storyContent &&
    !storyContent.track.is_unlisted &&
    !storyContent.track.is_invalid &&
    !storyContent.track.is_delete &&
    storyContent.track.is_streamable !== false &&
    !isStreamGatedTrack

  const performActionAndClose = useCallback(
    (action: () => void) => {
      return () => {
        action()
        onClose()
      }
    },
    [onClose]
  )

  const getRows = useCallback(() => {
    const shareToChatAction = {
      icon: <IconMessage fill={secondary} height={26} width={26} />,
      text: messages.directMessage,
      callback: performActionAndClose(handleShareToDirectMessage)
    }

    const shareToXAction = {
      icon: <IconX fill={secondary} height={20} width={26} />,
      text: messages.x,
      callback: performActionAndClose(handleShareToX)
    }

    const shareVideoToTiktokAction = {
      text: messages.tikTokVideo,
      icon: <IconTikTok fill={secondary} height={26} width={26} />,
      callback: handleShareVideoToTiktok
    }

    const copyLinkAction = {
      text: messages.copyLink,
      icon: <IconLink height={26} width={26} fill={secondary} />,
      callback: performActionAndClose(handleCopyLink)
    }

    const shareSheetAction = {
      text: messages.shareSheet,
      icon: <IconShare height={26} width={26} fill={secondary} />,
      callback: performActionAndClose(handleOpenShareSheet)
    }

    const shareToSnapchatAction = {
      text: messages.snapchat,
      icon: <IconSnapChat fill={secondary} height={26} width={26} />,
      callback: handleShareToSnapchat
    }

    const shareToInstagramStoriesAction = {
      text: messages.instagramStory,
      icon: <IconInstagram fill={secondary} height={26} width={26} />,
      callback: handleShareToInstagramStory
    }

    const resetLinkAction = {
      text: isConfirmingResetLink
        ? messages.confirmResetLink
        : messages.resetLink,
      icon: <IconRefresh height={26} width={26} fill={secondary} />,
      isDestructive: isConfirmingResetLink,
      callback: handleResetLink
    }

    const result: {
      text: string
      icon: React.ReactElement
      style?: Record<string, string>
      isDestructive?: boolean
      callback: (() => void) | (() => Promise<void>)
      // DMs aren't available while managing another account
    }[] = isManagedAccount ? [] : [shareToChatAction]

    if (isShareableTrack) {
      result.push(shareToXAction)
      result.push(shareToInstagramStoriesAction)
      result.push(shareVideoToTiktokAction)
      result.push(shareToSnapchatAction)
    } else if (
      content?.type === 'weeklyRotation' ||
      content?.type === 'milestone'
    ) {
      result.push(shareToXAction)
    }

    result.push(copyLinkAction, shareSheetAction)

    if (hiddenOwnTrack) {
      result.push(resetLinkAction)
    }

    return result
  }, [
    secondary,
    performActionAndClose,
    handleShareToDirectMessage,
    handleShareToX,
    handleShareVideoToTiktok,
    handleCopyLink,
    handleOpenShareSheet,
    handleShareToSnapchat,
    handleShareToInstagramStory,
    isShareableTrack,
    content?.type,
    isManagedAccount,
    isConfirmingResetLink,
    handleResetLink,
    hiddenOwnTrack
  ])

  useEffect(() => {
    if (!content) return
    switch (content.type) {
      case 'track':
      case 'milestone':
        sendShareAction(content.track.track_id, 'track')
        break
      case 'album':
        sendShareAction(content.album.playlist_id, 'playlist')
        break
      case 'playlist':
        sendShareAction(content.playlist.playlist_id, 'playlist')
    }
  }, [content, sendShareAction])

  return (
    <>
      {storyContent ? (
        <ViewShot
          style={styles.viewShot}
          ref={viewShotRef}
          options={{ format: 'png', useRenderInContext: true }}
        >
          <ShareToStorySticker
            onLoad={handleShareToStoryStickerLoad}
            track={storyContent.track}
            artist={storyContent.artist}
            omitLogo={selectedPlatform === 'tiktok'}
            artworkSource={stickerArtworkSource}
            headline={
              storyContent.type === 'milestone'
                ? getStatHeadline(storyContent.stat)
                : undefined
            }
          />
        </ViewShot>
      ) : null}
      <ActionDrawerWithoutRedux
        isOpen={isOpen}
        onClose={onClose}
        disableAutoClose={true}
        rows={getRows()}
        title={messages.modalTitle(shareType)}
        titleIcon={IconShare}
        styles={{ row: styles.row }}
      >
        {content?.type === 'playlist' &&
        content.playlist.is_private &&
        isOwner ? (
          <Text style={styles.titleHelperText} fontSize='large'>
            {messages.hiddenPlaylistShareHelperText}
          </Text>
        ) : null}
        {hiddenOwnTrack ? (
          <Text style={styles.titleHelperText} fontSize='large'>
            {messages.hiddenTrackShareHelperText}
          </Text>
        ) : null}
      </ActionDrawerWithoutRedux>
    </>
  )
})

NiceModal.register('Share', ShareDrawer)
registerNiceModalId('Share')
