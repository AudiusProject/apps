import type { RefObject } from 'react'
import React, { useCallback } from 'react'

import {
  useToggleFavoriteTrack,
  useTrackRank,
  useStems,
  useCurrentUserId,
  useFanClub,
  useTrackDownloadCount,
  useTrackPageLineup,
  getTrackPageLineupQueryKey
} from '@audius/common/api'
import {
  useCurrentTrack,
  useFeatureFlag,
  useGatedContentAccess,
  useStartTrackStation
} from '@audius/common/hooks'
import {
  Name,
  ShareSource,
  RepostSource,
  FavoriteSource,
  PlaybackSource,
  FavoriteType,
  SquareSizes,
  isContentUSDCPurchaseGated,
  isContentTokenGated
} from '@audius/common/models'
import type {
  UID,
  SearchUser,
  SearchTrack,
  Track,
  User,
  TokenGatedConditions
} from '@audius/common/models'
import { FeatureFlags } from '@audius/common/services'
import type { CommonState, PlaybackTrack } from '@audius/common/store'
import {
  canStartStation,
  getAiLabelOverflowActions,
  playbackSelectors,
  reachabilitySelectors,
  tracksSocialActions,
  mobileOverflowMenuUIActions,
  shareModalUIActions,
  OverflowAction,
  OverflowSource,
  repostsUserListActions,
  favoritesUserListActions,
  trackPageActions,
  RepostType,
  playbackActions,
  playbackPositionSelectors,
  PurchaseableContentType,
  usePublishConfirmationModal,
  useEarlyReleaseConfirmationModal
} from '@audius/common/store'
import {
  formatReleaseDate,
  Genre,
  removeNullable,
  dayjs
} from '@audius/common/utils'
import { encodeHashId } from '@audius/sdk'
import type { FlatList } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'

import {
  Button,
  Divider,
  Flex,
  IconCalendarMonth,
  IconMessage,
  IconSparkles,
  IconPause,
  IconPlay,
  IconRepeatOff,
  IconTowerBroadcast,
  IconVisibilityHidden,
  IconTrending,
  MusicBadge,
  Paper,
  Text,
  IconFanClub
} from '@audius/harmony-native'
import { useCommentDrawer } from 'app/components/comments/CommentDrawerContext'
import { Tag } from 'app/components/core'
import { DeletedTile } from 'app/components/details-tile/DeletedTile'
import { DetailsProgressInfo } from 'app/components/details-tile/DetailsProgressInfo'
import { DetailsTileActionButtons } from 'app/components/details-tile/DetailsTileActionButtons'
import { DetailsTileHasAccess } from 'app/components/details-tile/DetailsTileHasAccess'
import { DetailsTileNoAccess } from 'app/components/details-tile/DetailsTileNoAccess'
import { DetailsTileStats } from 'app/components/details-tile/DetailsTileStats'
import { TrackMetadataList } from 'app/components/details-tile/TrackMetadataList'
import { TrackImage } from 'app/components/image/TrackImage'
import { OfflineStatusRow } from 'app/components/offline-downloads'
import { TrackDogEar } from 'app/components/track/TrackDogEar'
import { TrackFlair, Size } from 'app/components/track-flair'
import { TrackArtists } from 'app/components/user-link'
import { useNavigation } from 'app/hooks/useNavigation'
import { useRequiresAccountHandler } from 'app/hooks/useRequiresAccount'
import { make, track as trackEvent } from 'app/services/analytics'
import { makeStyles } from 'app/styles'

import { DownloadSection } from './DownloadSection'
import { TrackDescription } from './TrackDescription'

const { getPlaying, getTrackId, getPreviewing } = playbackSelectors
const { setFavorite } = favoritesUserListActions
const { setRepost } = repostsUserListActions
const { requestOpen: requestOpenShareModal } = shareModalUIActions
const { open: openOverflowMenu } = mobileOverflowMenuUIActions
const { repostTrack, undoRepostTrack } = tracksSocialActions
const { getIsReachable } = reachabilitySelectors
const { getTrackPosition } = playbackPositionSelectors
const { makeGetCurrent } = playbackSelectors
const getCurrentQueueItem = makeGetCurrent()

const messages = {
  track: 'track',
  feedbackWanted: 'Feedback Wanted',
  aiGenerated: 'AI-Generated',
  podcast: 'podcast',
  remix: 'remix',
  followersOnly: 'followers only',
  premiumTrack: 'premium track',
  coinGated: 'coin gated',
  generatedWithAi: 'generated with ai',
  trackDeleted: 'track [deleted by artist]',
  play: 'Play',
  pause: 'Pause',
  resume: 'Resume',
  replay: 'Replay',
  preview: 'Preview',
  station: 'Station',
  startStation: 'Start Station',
  hidden: 'Hidden',
  releases: (releaseDate: string) =>
    `Releases ${formatReleaseDate({ date: releaseDate, withHour: true })}`
}

const useStyles = makeStyles(({ palette, spacing }) => ({
  coverArt: {
    borderWidth: 1,
    borderColor: palette.neutralLight8,
    borderRadius: spacing(2),
    height: 224,
    width: 224,
    alignSelf: 'center'
  },
  playbackButton: {
    flex: 1,
    paddingHorizontal: spacing(3)
  }
}))

type TrackScreenDetailsTileProps = {
  track: Track | SearchTrack
  user: User | SearchUser
  uid: UID
  isLineupLoading: boolean
  scrollViewRef: RefObject<FlatList | null>
}

const recordPlay = (id, play = true, isPreview = false) => {
  trackEvent(
    make({
      eventName: play ? Name.PLAYBACK_PLAY : Name.PLAYBACK_PAUSE,
      id: String(id),
      source: PlaybackSource.TRACK_PAGE,
      isPreview
    })
  )
}

export const TrackScreenDetailsTile = ({
  track,
  user,
  uid,
  isLineupLoading,
  scrollViewRef
}: TrackScreenDetailsTileProps) => {
  const styles = useStyles()
  const { hasStreamAccess } = useGatedContentAccess(track as Track)
  const navigation = useNavigation()

  const isReachable = useSelector(getIsReachable)
  const { data: currentUserId } = useCurrentUserId()
  const dispatch = useDispatch()
  const playingId = useSelector(getTrackId)
  const isPlaybackActive = useSelector(getPlaying)
  const isPreviewing = useSelector(getPreviewing)
  const isPlayingId = playingId === track.track_id
  const isPlaying = isPlaybackActive && isPlayingId
  const playbackPositionInfo = useSelector((state) =>
    getTrackPosition(state, { trackId, userId: currentUserId })
  )
  const isCurrentTrack = useSelector((state: CommonState) => {
    return track && track.track_id === getTrackId(state)
  })
  const { onOpen: openPublishConfirmation } = usePublishConfirmationModal()
  const { onOpen: openEarlyReleaseConfirmation } =
    useEarlyReleaseConfirmationModal()

  const {
    description,
    genre,
    has_current_user_reposted: hasReposted,
    has_current_user_saved: hasSaved,
    is_unlisted: isUnlisted,
    is_stream_gated: isStreamGated,
    owner_id: ownerId,
    play_count: playCount,
    remix_of: remixOf,
    repost_count: repostCount,
    save_count: saveCount,
    comment_count: commentCount,
    comments_disabled: commentsDisabled,
    feedback_requested: feedbackRequested,
    is_ai_labeled: isAiLabeled,
    title,
    track_id: trackId,
    stream_conditions: streamConditions,
    ddex_app: ddexApp,
    is_delete: isDeleted,
    release_date: releaseDate,
    is_scheduled_release: isScheduledRelease,
    _is_publishing,
    preview_cid,
    album_backlink,
    collaborators
  } = track as Track

  const isOwner = ownerId === currentUserId
  const isCollaborator =
    !!currentUserId &&
    (collaborators ?? []).some(
      (collaborator) => collaborator.user_id === currentUserId
    )
  const hideFavorite = isUnlisted || !hasStreamAccess
  const hideRepost = isUnlisted || !isReachable || !hasStreamAccess
  const hideOverflow = !isReachable || (isUnlisted && !isOwner)
  const hideShare = isUnlisted && !isOwner
  const shouldShowStation = isReachable && canStartStation(track as Track)

  const remixParentTrackId = remixOf?.tracks?.[0]?.parent_track_id
  const isRemix = !!remixParentTrackId
  const { data: stems = [] } = useStems(track.track_id)
  const hasDownloadableAssets =
    (track as Track)?.is_downloadable || stems.length > 0

  const { open: openCommentDrawer } = useCommentDrawer()

  const isLongFormContent =
    track?.genre === Genre.Podcasts || track?.genre === Genre.Audiobooks
  const isUSDCPurchaseGated = isContentUSDCPurchaseGated(streamConditions)

  const isPlayingPreview = isPreviewing && isPlaying
  const isPlayingFullAccess = isPlaying && !isPreviewing
  const shouldShowScheduledRelease =
    isScheduledRelease &&
    isUnlisted &&
    releaseDate &&
    dayjs(releaseDate).isAfter(dayjs())
  const shouldShowPreview =
    isUSDCPurchaseGated && (isOwner || !hasStreamAccess) && preview_cid
  const shouldHideFavoriteCount =
    isUnlisted || (!isOwner && (saveCount ?? 0) <= 0)
  const shouldHideRepostCount =
    isUnlisted || (!isOwner && (repostCount ?? 0) <= 0)
  const shouldHideCommentCount =
    isUnlisted || commentsDisabled || (!isOwner && (commentCount ?? 0) <= 0)
  const shouldHidePlayCount =
    (!isOwner && isUnlisted) ||
    isStreamGated ||
    (!isOwner && (playCount ?? 0) <= 0)

  const isDownloadable = (track as Track)?.is_downloadable ?? false
  const trackIdHash = encodeHashId(trackId)
  const { data: downloadCount = 0 } = useTrackDownloadCount(trackIdHash)

  const isTokenGated = isContentTokenGated(streamConditions)
  const { data: token } = useFanClub(
    (streamConditions as TokenGatedConditions)?.token_gate?.token_mint,
    { enabled: isTokenGated }
  )

  let headerText
  if (isRemix) {
    headerText = messages.remix
  } else if (isStreamGated) {
    if (isContentUSDCPurchaseGated(streamConditions)) {
      headerText = messages.premiumTrack
    } else if (isTokenGated) {
      headerText = messages.coinGated
    } else {
      headerText = messages.followersOnly
    }
  } else {
    headerText = messages.track
  }

  const PlayIcon =
    playbackPositionInfo?.status === 'COMPLETED' && !isCurrentTrack
      ? IconRepeatOff
      : IconPlay

  const trendingRank = useTrackRank(trackId)
  const { isEnabled: isFeedbackEnabled } = useFeatureFlag(
    FeatureFlags.TRACK_FEEDBACK_REQUESTS
  )
  const shouldShowFeedbackWanted =
    isFeedbackEnabled && feedbackRequested && !commentsDisabled && !isUnlisted
  const { isEnabled: isAiLabelsEnabled } = useFeatureFlag(
    FeatureFlags.AI_TRACK_LABELS
  )

  const badges = [
    trendingRank ? (
      <MusicBadge color='blue' icon={IconTrending} key='trending-badge'>
        {trendingRank}
      </MusicBadge>
    ) : null,
    shouldShowScheduledRelease ? (
      <MusicBadge
        variant='accent'
        icon={IconCalendarMonth}
        key='scheduled-release-badge'
      >
        {messages.releases(releaseDate)}
      </MusicBadge>
    ) : isUnlisted ? (
      <MusicBadge icon={IconVisibilityHidden} key='hidden-badge'>
        {messages.hidden}
      </MusicBadge>
    ) : null,
    shouldShowFeedbackWanted ? (
      <MusicBadge icon={IconMessage} key='feedback-badge'>
        {messages.feedbackWanted}
      </MusicBadge>
    ) : null,
    isAiLabelsEnabled && isAiLabeled ? (
      <MusicBadge icon={IconSparkles} key='ai-generated-badge'>
        {messages.aiGenerated}
      </MusicBadge>
    ) : null
  ].filter((badge) => badge !== null)

  const playText = playbackPositionInfo?.status
    ? playbackPositionInfo?.status === 'IN_PROGRESS' || isCurrentTrack
      ? messages.resume
      : messages.replay
    : messages.play

  const imageElement = (
    <TrackFlair trackId={track.track_id} size={Size.LARGE}>
      <TrackImage
        trackId={track.track_id}
        size={SquareSizes.SIZE_480_BY_480}
        style={styles.coverArt}
      />
    </TrackFlair>
  )

  const currentQueueItem = useSelector(getCurrentQueueItem)
  const currentTrack = useCurrentTrack()

  const { trackIds: lineupTrackIds } = useTrackPageLineup(
    { trackId },
    { enabled: !!isReachable }
  )

  const play = useCallback(
    ({ isPreview = false } = {}) => {
      if (isLineupLoading) return

      if (isPlaying && isPlayingId && isPreviewing === isPreview) {
        dispatch(playbackActions.togglePlay())
        recordPlay(trackId, false, true)
      } else if (
        currentQueueItem.trackId !== trackId &&
        currentTrack &&
        currentTrack.track_id === trackId
      ) {
        dispatch(playbackActions.play())
        recordPlay(trackId)
      } else {
        const heroSource = 'TRACK_TRACKS'
        const relatedSource = 'TRACK_PAGE_MORE_BY'
        const hasLineup =
          !isPreview &&
          lineupTrackIds.length > 1 &&
          lineupTrackIds[0] === trackId
        const tracks: PlaybackTrack[] = hasLineup
          ? [
              { trackId, source: heroSource },
              ...lineupTrackIds.slice(1).map((id) => ({
                trackId: id,
                source: relatedSource
              }))
            ]
          : [{ trackId, source: heroSource }]
        dispatch(
          playbackActions.playFrom({
            tracks,
            startIndex: 0,
            querySource: hasLineup
              ? {
                  queryKey: [
                    ...getTrackPageLineupQueryKey(trackId)
                  ] as unknown[]
                }
              : null
          })
        )
        recordPlay(trackId, true, true)
      }
    },
    [
      isLineupLoading,
      isPlaying,
      isPlayingId,
      isPreviewing,
      currentQueueItem.trackId,
      currentTrack,
      trackId,
      lineupTrackIds,
      dispatch
    ]
  )

  const handlePressPlay = useCallback(() => play(), [play])
  const handlePressPreview = useCallback(
    () => play({ isPreview: true }),
    [play]
  )

  const startTrackStation = useStartTrackStation()
  const handlePressStation = useCallback(
    () => startTrackStation(trackId),
    [startTrackStation, trackId]
  )

  const handlePressFavorites = useCallback(() => {
    dispatch(setFavorite(trackId, FavoriteType.TRACK))
    navigation.push('Favorited', {
      id: trackId,
      favoriteType: FavoriteType.TRACK
    })
  }, [dispatch, trackId, navigation])

  const handlePressReposts = useCallback(() => {
    dispatch(setRepost(trackId, RepostType.TRACK))
    navigation.push('Reposts', { id: trackId, repostType: RepostType.TRACK })
  }, [dispatch, trackId, navigation])

  const handlePressComments = useCallback(() => {
    openCommentDrawer({
      entityId: trackId,
      navigation,
      playbackSource: 'TRACK_TRACKS'
    })
  }, [openCommentDrawer, trackId, navigation])

  const toggleFavorite = useToggleFavoriteTrack({
    trackId,
    source: FavoriteSource.TRACK_PAGE
  })
  const handlePressSave = useRequiresAccountHandler(toggleFavorite)

  const handlePressRepost = () => {
    if (!isOwner) {
      if (hasReposted) {
        dispatch(undoRepostTrack(trackId, RepostSource.TRACK_PAGE))
      } else {
        dispatch(repostTrack(trackId, RepostSource.TRACK_PAGE))
      }
    }
  }

  const handlePressShare = () => {
    dispatch(
      requestOpenShareModal({
        type: 'track',
        trackId,
        source: ShareSource.PAGE
      })
    )
  }

  const handlePressArtistName = useCallback(() => {
    if (!user) {
      return
    }
    navigation.push('Profile', { handle: user.handle })
  }, [navigation, user])

  const handlePressTag = useCallback(
    (tag: string) => {
      navigation.push('Search', { query: `#${tag}` })
    },
    [navigation]
  )

  const handlePressEdit = useCallback(() => {
    navigation?.push('EditTrack', { id: trackId })
  }, [navigation, trackId])

  const handlePressOverflow = () => {
    const isLongFormContent =
      genre === Genre.Podcasts || genre === Genre.Audiobooks
    const addToAlbumAction =
      isOwner && !ddexApp ? OverflowAction.ADD_TO_ALBUM : null
    const overflowActions = [
      isOwner && !isRemix ? OverflowAction.HOST_REMIX_CONTEST : null,
      canStartStation(track as Track) ? OverflowAction.START_STATION : null,
      addToAlbumAction,
      !isUnlisted || isOwner ? OverflowAction.ADD_TO_PLAYLIST : null,
      isOwner
        ? null
        : user.does_current_user_follow
          ? OverflowAction.UNFOLLOW_ARTIST
          : OverflowAction.FOLLOW_ARTIST,
      isLongFormContent
        ? playbackPositionInfo?.status === 'COMPLETED'
          ? OverflowAction.MARK_AS_UNPLAYED
          : OverflowAction.MARK_AS_PLAYED
        : null,
      album_backlink ? OverflowAction.VIEW_ALBUM_PAGE : null,
      OverflowAction.VIEW_ARTIST_PAGE,
      isOwner && !ddexApp ? OverflowAction.EDIT_TRACK : null,
      isOwner && isScheduledRelease && isUnlisted
        ? OverflowAction.RELEASE_NOW
        : null,
      isOwner && !ddexApp ? OverflowAction.DELETE_TRACK : null,
      isCollaborator ? OverflowAction.LEAVE_TRACK_COLLABORATION : null,
      ...getAiLabelOverflowActions({
        isEnabled: isAiLabelsEnabled,
        isOwner,
        track: track as Track
      })
    ].filter(removeNullable)

    dispatch(
      openOverflowMenu({
        source: OverflowSource.TRACKS,
        id: trackId,
        overflowActions
      })
    )
  }

  const publish = useCallback(() => {
    dispatch(trackPageActions.makeTrackPublic(trackId))
  }, [dispatch, trackId])

  const handlePressPublish = useCallback(() => {
    if (isScheduledRelease) {
      openEarlyReleaseConfirmation({
        confirmCallback: publish,
        contentType: 'track'
      })
    } else {
      openPublishConfirmation({
        confirmCallback: publish,
        contentType: 'track'
      })
    }
  }, [
    openPublishConfirmation,
    openEarlyReleaseConfirmation,
    isScheduledRelease,
    publish
  ])

  const renderBottomContent = () => {
    return hasDownloadableAssets ? (
      <>
        <Divider />
        <DownloadSection trackId={trackId} />
      </>
    ) : null
  }

  const PreviewButton = () => (
    <Button
      variant='tertiary'
      iconLeft={isPlayingPreview ? IconPause : PlayIcon}
      onPress={handlePressPreview}
      fullWidth
    >
      {isPlayingPreview ? messages.pause : messages.preview}
    </Button>
  )

  const renderTags = () => {
    if (!track || (isUnlisted && !track.field_visibility?.tags)) {
      return null
    }

    const filteredTags = (track.tags || '').split(',').filter(Boolean)
    return filteredTags.length > 0 ? (
      <Flex
        direction='row'
        wrap='wrap'
        w='100%'
        justifyContent='flex-start'
        gap='s'
      >
        {filteredTags.map((tag) => (
          <Tag key={tag} onPress={() => handlePressTag(tag)}>
            {tag}
          </Tag>
        ))}
      </Flex>
    ) : null
  }

  if (!trackId) return null

  if (isDeleted) {
    return (
      <DeletedTile
        imageElement={imageElement}
        title={title}
        user={user}
        headerText={headerText}
        handlePressArtistName={handlePressArtistName}
      />
    )
  }

  return (
    <Paper>
      <TrackDogEar trackId={trackId} />
      <Flex p='l' gap='l' alignItems='center' w='100%'>
        <Flex row gap='xs' alignItems='center'>
          {isTokenGated ? <IconFanClub size='s' color='subdued' /> : null}
          <Text
            variant='label'
            size='m'
            strength='default'
            textTransform='uppercase'
            color='subdued'
          >
            {headerText}
          </Text>
        </Flex>

        {badges.length > 0 ? (
          <Flex direction='row' gap='s'>
            {badges.map((badge) => badge)}
          </Flex>
        ) : null}
        {imageElement}
        <Flex gap='xs' alignItems='center' w='100%'>
          <Text variant='heading' size='s' textAlign='center'>
            {title}
          </Text>
          {user ? (
            <TrackArtists
              userId={user.user_id}
              collaborators={collaborators}
              size='l'
              style={{ justifyContent: 'center' }}
            />
          ) : null}
        </Flex>
        {isLongFormContent && track ? (
          <DetailsProgressInfo track={track} />
        ) : null}
        {hasStreamAccess ? (
          <Flex direction='row' gap='s' w='100%'>
            <Button
              iconLeft={isPlayingFullAccess ? IconPause : PlayIcon}
              onPress={handlePressPlay}
              style={styles.playbackButton}
            >
              {isPlayingFullAccess ? messages.pause : playText}
            </Button>
            {shouldShowStation ? (
              <Button
                variant='secondary'
                iconLeft={IconTowerBroadcast}
                accessibilityLabel={messages.startStation}
                onPress={handlePressStation}
                style={styles.playbackButton}
              >
                {messages.station}
              </Button>
            ) : null}
          </Flex>
        ) : null}
        {shouldShowPreview ? <PreviewButton /> : null}
        <DetailsTileActionButtons
          ddexApp={ddexApp}
          hasReposted={!!hasReposted}
          hasSaved={!!hasSaved}
          hideFavorite={hideFavorite}
          hideOverflow={hideOverflow}
          hideRepost={hideRepost}
          hideShare={hideShare}
          isOwner={isOwner}
          isCollection={false}
          isPublished={!isUnlisted || _is_publishing}
          onPressEdit={handlePressEdit}
          onPressOverflow={handlePressOverflow}
          onPressRepost={handlePressRepost}
          onPressSave={handlePressSave}
          onPressShare={handlePressShare}
          onPressPublish={handlePressPublish}
        />
      </Flex>
      <Flex
        p='l'
        gap='l'
        borderTop='default'
        backgroundColor='surface1'
        borderBottomLeftRadius='m'
        borderBottomRightRadius='m'
      >
        {!hasStreamAccess && !isOwner && streamConditions && trackId ? (
          <DetailsTileNoAccess
            trackId={trackId}
            contentType={PurchaseableContentType.TRACK}
            token={token}
            streamConditions={streamConditions}
          />
        ) : null}
        {(hasStreamAccess || isOwner) && streamConditions ? (
          <DetailsTileHasAccess
            streamConditions={streamConditions}
            isOwner={isOwner}
            trackArtist={user}
            token={token}
            contentType={PurchaseableContentType.TRACK}
          />
        ) : null}
        <DetailsTileStats
          playCount={playCount}
          hidePlayCount={shouldHidePlayCount}
          favoriteCount={saveCount}
          hideFavoriteCount={shouldHideFavoriteCount}
          repostCount={repostCount}
          hideRepostCount={shouldHideRepostCount}
          commentCount={commentCount}
          hideCommentCount={shouldHideCommentCount}
          downloadCount={downloadCount}
          hideDownloadCount={!isDownloadable}
          onPressFavorites={handlePressFavorites}
          onPressReposts={handlePressReposts}
          onPressComments={handlePressComments}
        />
        <TrackDescription description={description} scrollRef={scrollViewRef} />
        <TrackMetadataList trackId={trackId} />
        {renderTags()}
        <OfflineStatusRow contentId={trackId} isCollection={false} />
        {renderBottomContent()}
      </Flex>
    </Paper>
  )
}
