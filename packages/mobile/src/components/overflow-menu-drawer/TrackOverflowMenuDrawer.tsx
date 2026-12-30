import { useCallback, useContext } from 'react'
import type React from 'react'

import {
  useCollection,
  useCurrentUserId,
  useAppealAiLabel,
  useRejectTrackCollaboration,
  useToggleAiFlag,
  useToggleFavoriteTrack,
  useTrack,
  useUser
} from '@audius/common/api'
import { useStartTrackStation } from '@audius/common/hooks'
import {
  FavoriteType,
  ShareSource,
  RepostSource,
  FavoriteSource,
  FollowSource,
  ModalSource,
  Name
} from '@audius/common/models'
import type { ID } from '@audius/common/models'
import {
  favoritesUserListActions,
  repostsUserListActions,
  RepostType,
  cacheCollectionsActions,
  tracksSocialActions,
  usersSocialActions,
  addToCollectionUIActions,
  mobileOverflowMenuUISelectors,
  shareModalUIActions,
  OverflowAction,
  playbackActions,
  playbackPositionActions,
  PurchaseableContentType,
  QueueSource,
  usePremiumContentPurchaseModal,
  usePublishConfirmationModal,
  trackPageActions,
  artistPickModalActions,
  useHostRemixContestModal
} from '@audius/common/store'
import type { OverflowActionCallbacks } from '@audius/common/store'
import { make, useRecord } from 'common/store/analytics/actions'
import { useDispatch, useSelector } from 'react-redux'

import { useDrawer } from 'app/hooks/useDrawer'
import { useNavigation } from 'app/hooks/useNavigation'
import { useRequiresAccountHandler } from 'app/hooks/useRequiresAccount'
import { useToast } from 'app/hooks/useToast'
import { AppTabNavigationContext } from 'app/screens/app-screen'
import { setVisibility } from 'app/store/drawers/slice'

import { useCommentDrawer } from '../comments/CommentDrawerContext'

const { requestOpen: requestOpenShareModal } = shareModalUIActions
const { getMobileOverflowModal } = mobileOverflowMenuUISelectors
const { requestOpen: openAddToCollectionModal } = addToCollectionUIActions
const { followUser, unfollowUser } = usersSocialActions
const { setTrackPosition, clearTrackPosition } = playbackPositionActions
const { repostTrack, undoRepostTrack } = tracksSocialActions
const { removeTrackFromPlaylist } = cacheCollectionsActions

type Props = {
  render: (callbacks: OverflowActionCallbacks) => React.ReactElement
}

const messages = {
  markedAsPlayed: 'Marked as Played',
  markedAsUnplayed: 'Marked as Unplayed',
  willPlayNext: 'Will play next',
  addedToQueue: 'Added to queue',
  removedCollaboration: 'Removed as collaborator',
  flaggedAsAi: 'Thanks. We review tracks once enough listeners flag them.',
  unflaggedAsAi: 'AI flag removed',
  appealedAiLabel: "Thanks. We'll take another look at this track.",
  aiActionError: 'Something went wrong. Please try again.'
}

const TrackOverflowMenuDrawer = ({ render }: Props) => {
  const { onClose: closeNowPlayingDrawer } = useDrawer('NowPlaying')
  const { navigation: contextNavigation } = useContext(AppTabNavigationContext)
  const { data: currentUserId } = useCurrentUserId()
  const navigation = useNavigation({ customNavigation: contextNavigation })
  const dispatch = useDispatch()
  const { toast } = useToast()
  const record = useRecord()
  const { id: modalId, contextPlaylistId } = useSelector(getMobileOverflowModal)
  const id = modalId as ID
  const { onOpen: openPremiumContentPurchaseModal } =
    usePremiumContentPurchaseModal()

  const { open } = useCommentDrawer()

  const { data: track } = useTrack(id)
  const { data: track_ids } = useCollection(contextPlaylistId, {
    select: (collection) => collection.playlist_contents.track_ids
  })
  const playlistTrackInfo = track_ids?.find((t) => t.track === track?.track_id)

  const albumInfo = track?.album_backlink

  const { data: user } = useUser(track?.owner_id)

  const toggleFavorite = useToggleFavoriteTrack({
    trackId: id,
    source: FavoriteSource.OVERFLOW
  })
  const toggleSaveTrack = useRequiresAccountHandler(toggleFavorite)
  const requireAccount = useRequiresAccountHandler((action: () => void) =>
    action()
  )

  const { mutate: rejectTrackCollaboration } = useRejectTrackCollaboration()
  const { mutate: toggleAiFlag } = useToggleAiFlag()
  const { mutate: appealAiLabel } = useAppealAiLabel()
  const startTrackStation = useStartTrackStation()

  const handlePurchasePress = useCallback(() => {
    if (track?.track_id) {
      openPremiumContentPurchaseModal(
        {
          contentId: track?.track_id,
          contentType: PurchaseableContentType.TRACK
        },
        { source: ModalSource.TrackListItem }
      )
    }
  }, [track, openPremiumContentPurchaseModal])

  const { onOpen: openPublishConfirmation } = usePublishConfirmationModal()
  const { onOpen: openHostRemixContest } = useHostRemixContestModal()

  const handleSetAsArtistPick = useCallback(() => {
    if (track) {
      dispatch(artistPickModalActions.open({ trackId: track.track_id }))
    }
  }, [dispatch, track])

  const handleUnsetAsArtistPick = useCallback(() => {
    dispatch(artistPickModalActions.open({ trackId: null }))
  }, [dispatch])

  const handleOpenCommentsDrawer = useCallback(() => {
    if (track?.track_id) {
      open({
        entityId: track.track_id,
        navigation,
        playbackSource: 'comments'
      })
    }
  }, [navigation, open, track?.track_id])

  const handleOpenRemixContestDrawer = useCallback(() => {
    if (track?.track_id) {
      openHostRemixContest({ trackId: track.track_id })
    }
  }, [track?.track_id, openHostRemixContest])

  if (!track || !user) {
    return null
  }
  const { owner_id, title, is_unlisted } = track
  const { handle } = user

  if (!id || !owner_id || !handle || !title) {
    return null
  }

  const callbacks = {
    [OverflowAction.REPOST]: () =>
      dispatch(repostTrack(id, RepostSource.OVERFLOW)),
    [OverflowAction.UNREPOST]: () =>
      dispatch(undoRepostTrack(id, RepostSource.OVERFLOW)),
    [OverflowAction.FAVORITE]: () => toggleSaveTrack(),
    [OverflowAction.UNFAVORITE]: () => toggleSaveTrack(),
    [OverflowAction.SHARE]: () =>
      dispatch(
        requestOpenShareModal({
          type: 'track',
          trackId: id,
          source: ShareSource.OVERFLOW
        })
      ),
    [OverflowAction.ADD_TO_ALBUM]: () =>
      requireAccount(() =>
        dispatch(openAddToCollectionModal('album', id, title, is_unlisted))
      ),
    [OverflowAction.ADD_TO_PLAYLIST]: () =>
      requireAccount(() =>
        dispatch(openAddToCollectionModal('playlist', id, title, is_unlisted))
      ),
    [OverflowAction.REMOVE_FROM_PLAYLIST]: () => {
      if (contextPlaylistId && playlistTrackInfo) {
        const { metadata_time, time } = playlistTrackInfo
        dispatch(
          removeTrackFromPlaylist(
            track.track_id,
            contextPlaylistId,
            metadata_time ?? time
          )
        )
      }
    },
    [OverflowAction.VIEW_FAVORITES]: () => {
      closeNowPlayingDrawer()
      dispatch(favoritesUserListActions.setFavorite(id, FavoriteType.TRACK))
      navigation.push('Favorited', { id, favoriteType: FavoriteType.TRACK })
    },
    [OverflowAction.VIEW_REPOSTS]: () => {
      closeNowPlayingDrawer()
      dispatch(repostsUserListActions.setRepost(id, RepostType.TRACK))
      navigation.push('Reposts', { id, repostType: RepostType.TRACK })
    },
    [OverflowAction.VIEW_TRACK_PAGE]: () => {
      closeNowPlayingDrawer()
      navigation?.push('Track', { trackId: id })
    },
    [OverflowAction.VIEW_EPISODE_PAGE]: () => {
      closeNowPlayingDrawer()
      navigation?.push('Track', { trackId: id })
    },
    [OverflowAction.VIEW_ALBUM_PAGE]: () => {
      albumInfo && navigation?.push('Collection', { id: albumInfo.playlist_id })
    },
    [OverflowAction.VIEW_ARTIST_PAGE]: () => {
      closeNowPlayingDrawer()
      navigation?.push('Profile', { handle })
    },
    [OverflowAction.FOLLOW_ARTIST]: () =>
      dispatch(followUser(owner_id, FollowSource.OVERFLOW)),
    [OverflowAction.UNFOLLOW_ARTIST]: () =>
      dispatch(unfollowUser(owner_id, FollowSource.OVERFLOW)),
    [OverflowAction.EDIT_TRACK]: () => {
      navigation?.push('EditTrack', { id })
    },
    [OverflowAction.RELEASE_NOW]: () => {
      openPublishConfirmation({
        contentType: 'playlist',
        confirmCallback: () => dispatch(trackPageActions.makeTrackPublic(id))
      })
    },
    [OverflowAction.DELETE_TRACK]: () => {
      dispatch(
        setVisibility({
          drawer: 'DeleteTrackConfirmation',
          visible: true,
          data: { trackId: id }
        })
      )
    },
    [OverflowAction.FLAG_AS_AI]: () =>
      requireAccount(() =>
        toggleAiFlag(
          { trackId: id },
          {
            onSuccess: () => toast({ content: messages.flaggedAsAi }),
            onError: () => toast({ content: messages.aiActionError })
          }
        )
      ),
    [OverflowAction.UNFLAG_AS_AI]: () =>
      toggleAiFlag(
        { trackId: id },
        {
          onSuccess: () => toast({ content: messages.unflaggedAsAi }),
          onError: () => toast({ content: messages.aiActionError })
        }
      ),
    [OverflowAction.APPEAL_AI_LABEL]: () =>
      appealAiLabel(
        { trackId: id },
        {
          onSuccess: () => toast({ content: messages.appealedAiLabel }),
          onError: () => toast({ content: messages.aiActionError })
        }
      ),
    [OverflowAction.LEAVE_TRACK_COLLABORATION]: () => {
      rejectTrackCollaboration({ trackId: id })
      toast({ content: messages.removedCollaboration })
    },
    [OverflowAction.MARK_AS_PLAYED]: () => {
      dispatch(
        setTrackPosition({
          userId: currentUserId,
          trackId: id,
          positionInfo: { status: 'COMPLETED', playbackPosition: 0 }
        })
      )
      toast({ content: messages.markedAsPlayed })
    },
    [OverflowAction.MARK_AS_UNPLAYED]: () => {
      dispatch(clearTrackPosition({ trackId: id, userId: currentUserId }))
      toast({ content: messages.markedAsUnplayed })
    },
    [OverflowAction.PURCHASE_TRACK]: handlePurchasePress,
    [OverflowAction.SET_ARTIST_PICK]: handleSetAsArtistPick,
    [OverflowAction.UNSET_ARTIST_PICK]: handleUnsetAsArtistPick,
    [OverflowAction.VIEW_COMMENTS]: handleOpenCommentsDrawer,
    [OverflowAction.HOST_REMIX_CONTEST]: handleOpenRemixContestDrawer,
    [OverflowAction.PLAY_NEXT]: () => {
      dispatch(
        playbackActions.playNext({
          track: { trackId: id, source: QueueSource.RECOMMENDED_TRACKS }
        })
      )
      record(
        make(Name.PLAY_QUEUE_ADD_TRACK, {
          source: 'queue',
          trackId: String(id),
          from: 'overflow menu'
        })
      )
      toast({ content: messages.willPlayNext })
    },
    [OverflowAction.ADD_TO_QUEUE]: () => {
      dispatch(
        playbackActions.addToQueue({
          tracks: [{ trackId: id, source: QueueSource.RECOMMENDED_TRACKS }]
        })
      )
      record(
        make(Name.PLAY_QUEUE_ADD_TRACK, {
          source: 'queue',
          trackId: String(id),
          from: 'overflow menu'
        })
      )
      toast({ content: messages.addedToQueue })
    },
    [OverflowAction.START_STATION]: () => startTrackStation(id)
  }

  return render(callbacks)
}

export default TrackOverflowMenuDrawer
