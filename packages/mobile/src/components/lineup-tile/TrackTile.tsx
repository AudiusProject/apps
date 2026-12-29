import { memo, useCallback, useContext } from 'react'

import {
  useCurrentUserId,
  useToggleFavoriteTrack,
  useTrack,
  useUser
} from '@audius/common/api'
import { useGatedTrackAccess } from '@audius/common/hooks'
import {
  ShareSource,
  RepostSource,
  FavoriteSource,
  PlaybackSource,
  SquareSizes,
  isContentUSDCPurchaseGated,
  ModalSource
} from '@audius/common/models'
import {
  tracksSocialActions,
  shareModalUIActions,
  playbackSelectors,
  trackPageActions,
  PurchaseableContentType,
  gatedContentActions,
  usePremiumContentPurchaseModal,
  usePublishConfirmationModal
} from '@audius/common/store'
import type { CommonState } from '@audius/common/store'
import { Genre } from '@audius/common/utils'
import { Pressable } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'

import { Paper, type ImageProps } from '@audius/harmony-native'
import { LineupContext } from 'app/components/lineup/LineupContext'
import type { TrackTileProps } from 'app/components/lineup-tile/types'
import { useIsUSDCEnabled } from 'app/hooks/useIsUSDCEnabled'
import { useNavigation } from 'app/hooks/useNavigation'
import { useRequiresAccountHandler } from 'app/hooks/useRequiresAccount'
import { setVisibility } from 'app/store/drawers/slice'

import { TrackImage } from '../image/TrackImage'
import { TrackDogEar } from '../track/TrackDogEar'

import { LineupTileActionButtons } from './LineupTileActionButtons'
import { LineupTileMetadata } from './LineupTileMetadata'
import { TrackTileStats } from './TrackTileStats'
import { useOpenTrackOverflow } from './useOpenTrackOverflow'

const { getTrackId } = playbackSelectors
const { requestOpen: requestOpenShareModal } = shareModalUIActions
const { repostTrack, undoRepostTrack } = tracksSocialActions
const { setLockedContentId } = gatedContentActions

const TrackTileComponent = (props: TrackTileProps) => {
  const {
    id,
    featured,
    onPress,
    togglePlay,
    variant,
    style,
    showArtistPick = false,
    favoriteSource = FavoriteSource.TILE,
    repostSource = RepostSource.TILE,
    ...lineupTileProps
  } = props

  const dispatch = useDispatch()
  const navigation = useNavigation()
  const { isOnArtistsTracksTab } = useContext(LineupContext)
  const { data: currentUserId } = useCurrentUserId()
  const { onOpen: openPublishModal } = usePublishConfirmationModal()
  const { onOpen: openPremiumContentPurchaseModal } =
    usePremiumContentPurchaseModal()
  const isUSDCEnabled = useIsUSDCEnabled()

  const { data: track } = useTrack(id, {
    select: (track) => ({
      duration: track.duration,
      repostCount: track.repost_count,
      saveCount: track.save_count,
      field_visibility: track.field_visibility,
      has_current_user_reposted: track.has_current_user_reposted,
      has_current_user_saved: track.has_current_user_saved,
      title: track.title,
      track_id: track.track_id,
      genre: track.genre,
      collaborators: track.collaborators,
      stream_conditions: track.stream_conditions,

      ddex_app: track.ddex_app,
      is_unlisted: track.is_unlisted,
      album_backlink: track.album_backlink,
      owner_id: track.owner_id,
      is_delete: track.is_delete,
      is_scheduled_release: track.is_scheduled_release,
      preview_cid: track.preview_cid
    })
  })

  const { data: user } = useUser(track?.owner_id, {
    select: (user) => ({
      name: user.name,
      user_id: user.user_id,
      is_deactivated: user.is_deactivated
    })
  })

  const { hasStreamAccess } = useGatedTrackAccess(id)

  const openLockedContentModal = useCallback(() => {
    if (track?.track_id) {
      dispatch(setLockedContentId({ id: track.track_id }))
      dispatch(setVisibility({ drawer: 'LockedContent', visible: true }))
    }
  }, [track?.track_id, dispatch])

  const isPlayingUid = useSelector(
    (state: CommonState) => getTrackId(state) === id
  )

  const isHero =
    !!featured && !!lineupTileProps.isTrending && lineupTileProps.index === 0
  const renderImage = useCallback(
    (props: ImageProps) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { borderRadius, ...restProps } = props
      return (
        <TrackImage
          trackId={track?.track_id ?? 0}
          size={
            isHero ? SquareSizes.SIZE_480_BY_480 : SquareSizes.SIZE_150_BY_150
          }
          {...restProps}
        />
      )
    },
    [track?.track_id, isHero]
  )

  const handlePress = useCallback(() => {
    if (!track) return

    const isUSDCPurchase =
      isUSDCEnabled && isContentUSDCPurchaseGated(track.stream_conditions)
    const isStreamGated = !!track.stream_conditions

    if (isStreamGated && !hasStreamAccess && !track.preview_cid) {
      if (isUSDCPurchase) {
        openPremiumContentPurchaseModal(
          {
            contentId: track.track_id,
            contentType: PurchaseableContentType.TRACK
          },
          { source: ModalSource.LineUpTrackTile }
        )
      } else {
        openLockedContentModal()
      }
      return
    }

    togglePlay({
      uid: lineupTileProps.uid,
      id: track.track_id,
      source: PlaybackSource.TRACK_TILE
    })
    onPress?.(track.track_id)
  }, [
    track,
    hasStreamAccess,
    isUSDCEnabled,
    openPremiumContentPurchaseModal,
    openLockedContentModal,
    togglePlay,
    lineupTileProps.uid,
    onPress
  ])

  const handlePressTitle = useCallback(() => {
    if (!track) return
    navigation.push('Track', { trackId: track.track_id })
    onPress?.(track.track_id)
  }, [navigation, onPress, track])

  const handlePressOverflow = useOpenTrackOverflow(id, {
    includeUserLists: true,
    hideViewArtist: isOnArtistsTracksTab
  })

  const handlePressShare = useCallback(() => {
    if (!track) return
    dispatch(
      requestOpenShareModal({
        type: 'track',
        trackId: track.track_id,
        source: ShareSource.TILE
      })
    )
  }, [dispatch, track])

  const toggleFavorite = useToggleFavoriteTrack({
    trackId: track?.track_id as number,
    source: favoriteSource
  })
  const handlePressSave = useRequiresAccountHandler(toggleFavorite)

  const handlePressRepost = useCallback(() => {
    if (!track) return
    if (track.has_current_user_reposted) {
      dispatch(undoRepostTrack(track.track_id, repostSource))
    } else {
      dispatch(repostTrack(track.track_id, repostSource))
    }
  }, [track, dispatch, repostSource])

  const repostWithAccount = useRequiresAccountHandler(handlePressRepost)
  const publish = useCallback(() => {
    if (!track) return
    dispatch(trackPageActions.makeTrackPublic(track.track_id))
  }, [dispatch, track])

  const handlePressPublish = useCallback(() => {
    openPublishModal({ contentType: 'track', confirmCallback: publish })
  }, [openPublishModal, publish])

  const onPressEdit = useCallback(() => {
    if (!track) return
    navigation?.push('EditTrack', { id: track.track_id })
  }, [navigation, track])

  if (!track || !user) {
    console.warn('Track or user missing for TrackTile, preventing render')
    return null
  }

  if (track.is_delete || user?.is_deactivated) {
    return null
  }

  const isOwner = currentUserId === track.owner_id
  const hideShare = !isOwner && track.field_visibility?.share === false
  const isReadonly = variant === 'readonly'

  return (
    <Paper style={style}>
      <Pressable accessible={false} onPress={handlePress}>
        <TrackDogEar trackId={track.track_id} hideUnlocked />
        <LineupTileMetadata
          renderImage={renderImage}
          onPressTitle={handlePressTitle}
          hero={isHero}
          onPressArtwork={handlePress}
          stats={
            !isReadonly ? (
              <TrackTileStats
                trackId={id}
                compact
                rankIndex={lineupTileProps.index}
                isTrending={lineupTileProps.isTrending && !isHero}
              />
            ) : null
          }
          title={track.title}
          userId={user.user_id}
          userName={user.name}
          collaborators={track.collaborators}
          isPlayingUid={isPlayingUid}
          type='track'
          trackId={track.track_id}
          duration={track.duration}
          isLongFormContent={
            track.genre === Genre.Podcasts || track.genre === Genre.Audiobooks
          }
          isArtistPick={showArtistPick}
        />
        {isReadonly ? (
          <TrackTileStats
            trackId={track.track_id}
            rankIndex={lineupTileProps.index}
            isTrending={lineupTileProps.isTrending}
          />
        ) : null}
      </Pressable>
      {isReadonly ? null : (
        <LineupTileActionButtons
          trackCounts={track}
          hasReposted={track.has_current_user_reposted}
          hasSaved={track.has_current_user_saved}
          isOwner={isOwner}
          isShareHidden={hideShare}
          isUnlisted={track.is_unlisted}
          readonly={isReadonly}
          contentId={track.track_id}
          contentType={PurchaseableContentType.TRACK}
          streamConditions={track.stream_conditions}
          hasStreamAccess={hasStreamAccess}
          source={lineupTileProps.source}
          onPressOverflow={handlePressOverflow}
          onPressRepost={repostWithAccount}
          onPressSave={handlePressSave}
          onPressShare={handlePressShare}
          onPressPublish={handlePressPublish}
          onPressEdit={onPressEdit}
        />
      )}
    </Paper>
  )
}

export const TrackTile = memo(TrackTileComponent)
