import { useCallback, useContext, useEffect, useState } from 'react'

import { useCurrentUserId, useResetTrackShareKey } from '@audius/common/api'
import {
  useIsManagedAccount,
  useShareAction,
  useShareContent
} from '@audius/common/hooks'
import { Name, PlayableType } from '@audius/common/models'
import {
  collectionsSocialActions,
  tracksSocialActions,
  usersSocialActions,
  shareModalUISelectors,
  modalsActions,
  useCreateChatModal
} from '@audius/common/store'
import NiceModal, { useModal } from '@ebay/nice-modal-react'
import { useDispatch } from 'react-redux'

import { make, useRecord } from 'common/store/analytics/actions'
import * as embedModalActions from 'components/embed-modal/store/actions'
import { ToastContext } from 'components/toast/ToastContext'
import { useIsMobile } from 'hooks/useIsMobile'
import { copyLinkToClipboard } from 'utils/clipboardUtil'
import { SHARE_TOAST_TIMEOUT_MILLIS } from 'utils/constants'
import { useSelector } from 'utils/reducer'
import { weeklyRotationPage } from 'utils/route'
import { openXLink } from 'utils/xShare'

import { ShareDialog } from './components/ShareDialog'
import { ShareDrawer } from './components/ShareDrawer'
import { messages } from './messages'
import { getXShareText } from './utils'

const { getShareRequest, getShareSource } = shareModalUISelectors
const { shareUser } = usersSocialActions
const { shareTrack, shareContest } = tracksSocialActions
const { shareCollection } = collectionsSocialActions
const { setVisibility } = modalsActions

export const ShareModal = NiceModal.create(() => {
  const modal = useModal()
  const isOpen = modal.visible
  const onClose = useCallback(() => {
    modal.hide()
  }, [modal])
  const onClosed = onClose
  const sendShareAction = useShareAction()

  const { toast } = useContext(ToastContext)
  const dispatch = useDispatch()
  const isMobile = useIsMobile()
  const record = useRecord()
  const request = useSelector(getShareRequest)
  const source = useSelector(getShareSource)
  const content = useShareContent(request)
  const { data: accountUserId } = useCurrentUserId()
  const { onOpen: openCreateChatModal } = useCreateChatModal()
  const isManagerMode = useIsManagedAccount()

  const isOwner =
    (content?.type === 'track' || content?.type === 'contest') &&
    accountUserId === content.artist.user_id

  const hiddenOwnTrackId =
    isOwner && content?.type === 'track' && content.track.is_unlisted
      ? content.track.track_id
      : null
  const { mutateAsync: resetTrackShareKey } = useResetTrackShareKey()
  const [isConfirmingResetLink, setIsConfirmingResetLink] = useState(false)

  useEffect(() => {
    if (!isOpen) setIsConfirmingResetLink(false)
  }, [isOpen])

  const handleResetLink = useCallback(async () => {
    if (!hiddenOwnTrackId || !source) return
    if (!isConfirmingResetLink) {
      setIsConfirmingResetLink(true)
      return
    }
    setIsConfirmingResetLink(false)
    try {
      await resetTrackShareKey({ trackId: hiddenOwnTrackId })
      dispatch(shareTrack(hiddenOwnTrackId, source))
      toast(messages.resetLinkToast, SHARE_TOAST_TIMEOUT_MILLIS)
      onClose()
    } catch (e) {
      console.error(e)
      toast(messages.resetLinkError, SHARE_TOAST_TIMEOUT_MILLIS)
    }
  }, [
    hiddenOwnTrackId,
    source,
    isConfirmingResetLink,
    resetTrackShareKey,
    dispatch,
    toast,
    onClose
  ])

  const handleShareToDirectMessage = useCallback(async () => {
    if (!content) return
    onClose()
    openCreateChatModal({
      presetMessage: (await getXShareText(content, false)).link,
      onCancelAction: setVisibility({ modal: 'Share', visible: true }),
      defaultUserList: 'chats'
    })
    dispatch(
      make(Name.CHAT_ENTRY_POINT, {
        source: 'share',
        kind: content.type === 'milestone' ? 'track' : content.type
      })
    )
  }, [openCreateChatModal, dispatch, onClose, content])

  const handleShareToX = useCallback(async () => {
    if (!source || !content) return
    const { xText, link, analyticsEvent } = await getXShareText(content)
    openXLink(link, xText)
    record(make(Name.SHARE_TO_TWITTER, { source, ...analyticsEvent }))
    onClose()
  }, [source, content, record, onClose])

  const handleCopyLink = useCallback(() => {
    if (!source || !content) return
    switch (content.type) {
      case 'track':
      case 'milestone':
        dispatch(shareTrack(content.track.track_id, source))
        break
      case 'contest':
        dispatch(shareContest(content.track.track_id, source))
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
        const link = weeklyRotationPage(content.user.handle)
        copyLinkToClipboard(link)
        record(
          make(Name.SHARE, {
            kind: 'weeklyRotation',
            id: `${content.user.user_id}`,
            url: link,
            source,
            channel: 'copyLink'
          })
        )
        break
      }
    }
    toast(messages.toast(content.type), SHARE_TOAST_TIMEOUT_MILLIS)
    onClose()
  }, [dispatch, toast, content, source, onClose, record])

  const handleEmbed = useCallback(() => {
    if (content?.type === 'track') {
      dispatch(
        embedModalActions.open(content.track.track_id, PlayableType.TRACK)
      )
      onClose()
    } else if (content?.type === 'playlist') {
      dispatch(
        embedModalActions.open(
          content.playlist.playlist_id,
          PlayableType.PLAYLIST
        )
      )
      onClose()
    } else if (content?.type === 'album') {
      dispatch(
        embedModalActions.open(content.album.playlist_id, PlayableType.ALBUM)
      )
      onClose()
    }
  }, [content, dispatch, onClose])

  useEffect(() => {
    if (!content) return
    switch (content.type) {
      case 'track':
        sendShareAction(content.track.track_id, 'track')
        break
      case 'album':
        sendShareAction(content.album.playlist_id, 'playlist')
        break
      case 'playlist':
        sendShareAction(content.playlist.playlist_id, 'playlist')
    }
  }, [content, sendShareAction])

  const shareProps = {
    isOpen,
    isOwner,
    onShareToDirectMessage: isManagerMode
      ? undefined
      : handleShareToDirectMessage,
    onShareToX: handleShareToX,
    onCopyLink: handleCopyLink,
    onEmbed:
      ['playlist', 'album', 'track'].includes(content?.type ?? '') &&
      !(content?.type === 'track' && content.track.is_unlisted)
        ? handleEmbed
        : undefined,
    onResetLink: hiddenOwnTrackId ? handleResetLink : undefined,
    isConfirmingResetLink,
    isHiddenTrack: !!hiddenOwnTrackId,
    onClose,
    onClosed,
    shareType: content?.type ?? 'track',
    isPrivate:
      content?.type === 'playlist' ? content.playlist.is_private : false
  }

  if (isMobile) return <ShareDrawer {...shareProps} />
  return <ShareDialog {...shareProps} />
})
