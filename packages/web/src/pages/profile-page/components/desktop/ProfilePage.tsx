import {
  memo,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  RefObject
} from 'react'

import {
  useMutedUsers,
  useProfileTracks,
  useProfileReposts,
  useUserHasRemixContest,
  useUserPosts,
  getProfileTracksQueryKey,
  getProfileRepostsQueryKey
} from '@audius/common/api'
import { useMuteUser } from '@audius/common/context'
import { useFeatureFlag } from '@audius/common/hooks'
import { commentsMessages } from '@audius/common/messages'
import { Status } from '@audius/common/models'
import { FeatureFlags } from '@audius/common/services'
import { ProfilePageTabs } from '@audius/common/store'
import { route } from '@audius/common/utils'
import {
  Box,
  Flex,
  IconAlbum,
  IconArtistBadge as BadgeArtist,
  IconLabelBadge as BadgeLabel,
  IconNote,
  IconPlaylists,
  IconRepost as IconReposts,
  IconMessage,
  IconTrophy,
  Text,
  Hint,
  IconQuestionCircle
} from '@audius/harmony'
import { Id } from '@audius/sdk'
import cn from 'classnames'

import { ConfirmationModal } from 'components/confirmation-modal'
import CoverPhoto from 'components/cover-photo/CoverPhoto'
import { TrackLineup } from 'components/lineup/TrackLineup'
import { LineupVariant } from 'components/lineup/types'
import Mask from 'components/mask/Mask'
import NavBanner, { EmptyNavBanner } from 'components/nav-banner/NavBanner'
import { FlushPageContainer } from 'components/page/FlushPageContainer'
import Page from 'components/page/Page'
import ProfilePicture from 'components/profile-picture/ProfilePicture'
import { EmptyStatBanner, StatBanner } from 'components/stat-banner/StatBanner'
import { Tab, TabList } from 'components/tabs'
import UploadChip from 'components/upload/UploadChip'
import FollowsYouBadge from 'components/user-badges/FollowsYouBadge'
import { BlockUserConfirmationModal } from 'pages/chat-page/components/BlockUserConfirmationModal'
import { UnblockUserConfirmationModal } from 'pages/chat-page/components/UnblockUserConfirmationModal'
import { usePreventOffscreenFocus } from 'pages/profile-page/usePreventOffscreenFocus'
import { useProfilePage } from 'pages/profile-page/useProfilePage'
import { getUserPageContext } from 'ssr/metaTags'
import { zIndex } from 'utils/zIndex'

import { DeactivatedProfileTombstone } from '../DeactivatedProfileTombstone'
import { EditableName } from '../EditableName'
import { LatestPostCard } from '../LatestPostCard'
import { PostsTab } from '../PostsTab'
import { ProfilePlayButton } from '../ProfilePlayButton'
import { ProfileStationButton } from '../ProfileStationButton'

import { AlbumsTab } from './AlbumsTab'
import { ContestsTab } from './ContestsTab'
import { EmptyTab } from './EmptyTab'
import { PlaylistsTab } from './PlaylistsTab'
import { ProfileLeftNav } from './ProfileLeftNav'
import styles from './ProfilePage.module.css'
import {
  COVER_PHOTO_HEIGHT_PX,
  PROFILE_LEFT_COLUMN_WIDTH_PX,
  PROFILE_LOCKUP_HEIGHT_PX,
  PROFILE_COLUMN_GAP,
  STATION_TEXT_COLLAPSE_WIDTH
} from './constants'

const { profilePage } = route

const messages = {
  station: 'Station'
}

type ProfilePageProps = {
  containerRef: RefObject<HTMLDivElement>
}

const LeftColumnSpacer = () => (
  <Box
    w={PROFILE_LEFT_COLUMN_WIDTH_PX}
    flex={`0 0 ${PROFILE_LEFT_COLUMN_WIDTH_PX}px`}
  />
)

const ProfilePage = ({ containerRef }: ProfilePageProps) => {
  const { isEnabled: isTrackRowsEnabled } = useFeatureFlag(
    FeatureFlags.TRACK_ROWS
  )
  const tileVariant = isTrackRowsEnabled ? 'row' : 'tile'
  const profileFocusRootRef = useRef<HTMLDivElement>(null)
  usePreventOffscreenFocus(profileFocusRootRef)

  const {
    profile,
    status,
    accountUserId,
    isArtist,
    isOwner,
    userId,
    handle,
    verified,
    created,
    name,
    bio,
    location,
    twitterHandle,
    instagramHandle,
    tikTokHandle,
    website,
    fanClubBadge,
    hasProfilePicture,
    mode,
    stats,
    activeTab,
    dropdownDisabled,
    profilePictureSizes,
    updatedCoverPhoto,
    updatedProfilePicture,

    tracksLineupOrder,
    handleLower,

    editMode,
    areArtistRecommendationsVisible,
    showBlockUserConfirmationModal,
    showUnblockUserConfirmationModal,
    showMuteUserConfirmationModal,
    isBlocked,
    canCreateChat,

    changeTab,
    onSortByRecent,
    onSortByPopular,
    onFollow,
    onUnfollow,
    onShare,
    onEdit,
    onSave,
    onCancel,
    updateProfilePicture,
    updateName,
    updateBio,
    updateLocation,
    updateTwitterHandle,
    updateInstagramHandle,
    updateTikTokHandle,
    updateWebsite,
    updateFanClubBadge,
    updateCoverPhoto,
    didChangeTabsFrom,
    onCloseArtistRecommendations,
    onMessage,
    onBlock,
    onUnblock,
    onMute,
    onCloseBlockUserConfirmationModal,
    onCloseUnblockUserConfirmationModal,
    onCloseMuteUserConfirmationModal
  } = useProfilePage()

  const isDeactivated = !!profile?.is_deactivated

  const tracksArgs = useMemo(
    () => ({ handle: handleLower ?? '', sort: tracksLineupOrder }),
    [handleLower, tracksLineupOrder]
  )
  const artistTracksQuery = useProfileTracks(tracksArgs, {
    enabled: !!handleLower
  })
  const tracksQuerySource = useMemo(
    () => ({
      queryKey: [...getProfileTracksQueryKey(tracksArgs)] as unknown[]
    }),
    [tracksArgs]
  )

  const repostsArgs = useMemo(
    () => ({ handle: handleLower ?? '' }),
    [handleLower]
  )
  const userRepostsQuery = useProfileReposts(repostsArgs, {
    enabled:
      !!handleLower &&
      (activeTab === ProfilePageTabs.REPOSTS || !profile || !isArtist)
  })
  const repostsQuerySource = useMemo(
    () => ({
      queryKey: [...getProfileRepostsQueryKey(repostsArgs)] as unknown[]
    }),
    [repostsArgs]
  )

  const profileBasePath = profilePage(handle)

  const { hasContest: profileHasContest } = useUserHasRemixContest(
    isArtist ? userId : null
  )
  const showContestsTab = profileHasContest
  const { data: userPosts, isPending: isUserPostsPending } = useUserPosts({
    userId: isArtist ? userId : null
  })
  const showPostsTab =
    isArtist &&
    (isOwner ||
      (userPosts?.length ?? 0) > 0 ||
      (isUserPostsPending && activeTab === ProfilePageTabs.POSTS))

  const defaultTab = isArtist ? ProfilePageTabs.TRACKS : ProfilePageTabs.REPOSTS
  const rawTab = activeTab ?? defaultTab
  const currentTab =
    (rawTab === ProfilePageTabs.CONTESTS && !showContestsTab) ||
    (rawTab === ProfilePageTabs.POSTS && !showPostsTab)
      ? defaultTab
      : rawTab

  const tabs = profile ? (
    isArtist ? (
      <TabList onTabClick={(key) => didChangeTabsFrom('', key)}>
        <Tab to={`${profileBasePath}/tracks`} icon={<IconNote />}>
          {ProfilePageTabs.TRACKS}
        </Tab>
        {showPostsTab ? (
          <Tab to={`${profileBasePath}/posts`} icon={<IconMessage />}>
            {ProfilePageTabs.POSTS}
          </Tab>
        ) : null}
        <Tab to={`${profileBasePath}/albums`} icon={<IconAlbum />}>
          {ProfilePageTabs.ALBUMS}
        </Tab>
        <Tab to={`${profileBasePath}/playlists`} icon={<IconPlaylists />}>
          {ProfilePageTabs.PLAYLISTS}
        </Tab>
        <Tab to={`${profileBasePath}/reposts`} icon={<IconReposts />}>
          {ProfilePageTabs.REPOSTS}
        </Tab>
        {showContestsTab ? (
          <Tab to={`${profileBasePath}/contests`} icon={<IconTrophy />}>
            {ProfilePageTabs.CONTESTS}
          </Tab>
        ) : null}
      </TabList>
    ) : (
      <TabList onTabClick={(key) => didChangeTabsFrom('', key)}>
        <Tab to={`${profileBasePath}/reposts`} icon={<IconReposts />}>
          {ProfilePageTabs.REPOSTS}
        </Tab>
        <Tab to={`${profileBasePath}/playlists`} icon={<IconPlaylists />}>
          {ProfilePageTabs.PLAYLISTS}
        </Tab>
      </TabList>
    )
  ) : null

  const renderArtistTab = () => {
    if (!profile) return null
    const tracksEmpty =
      artistTracksQuery.isSuccess && artistTracksQuery.trackIds.length === 0
    const repostsEmpty =
      (userRepostsQuery.isSuccess && userRepostsQuery.trackIds.length === 0) ||
      profile.repost_count === 0
    const trackUploadChip = isOwner ? (
      <UploadChip type='track' variant='tile' source='profile' />
    ) : null

    if (currentTab === ProfilePageTabs.ALBUMS) {
      return (
        <Box w='100%'>
          <AlbumsTab isOwner={isOwner} profile={profile} userId={userId} />
        </Box>
      )
    }
    if (currentTab === ProfilePageTabs.PLAYLISTS) {
      return (
        <Box w='100%'>
          <PlaylistsTab isOwner={isOwner} profile={profile} userId={userId} />
        </Box>
      )
    }
    if (currentTab === ProfilePageTabs.POSTS) {
      return (
        <Box w='100%'>
          <PostsTab isOwner={isOwner} profile={profile} />
        </Box>
      )
    }
    if (currentTab === ProfilePageTabs.CONTESTS) {
      return (
        <Box w='100%'>
          <ContestsTab isOwner={isOwner} profile={profile} />
        </Box>
      )
    }
    if (currentTab === ProfilePageTabs.REPOSTS) {
      return (
        <Box w='100%'>
          {status === Status.SUCCESS ? (
            repostsEmpty ? (
              <EmptyTab
                isOwner={isOwner}
                name={profile.name}
                text={'reposted anything'}
              />
            ) : (
              <TrackLineup
                trackIds={userRepostsQuery.trackIds}
                lineupItems={userRepostsQuery.data}
                source='PROFILE_FEED'
                querySource={repostsQuerySource}
                isPending={userRepostsQuery.isPending}
                isFetching={userRepostsQuery.isFetching}
                isError={userRepostsQuery.isError}
                hasNextPage={userRepostsQuery.hasNextPage}
                loadNextPage={userRepostsQuery.loadNextPage}
                variant={LineupVariant.CONDENSED}
                tileVariant={tileVariant}
                scrollParent={containerRef?.current ?? null}
              />
            )
          ) : null}
        </Box>
      )
    }
    return (
      <Box w='100%'>
        {status === Status.SUCCESS ? (
          <LatestPostCard userId={profile.user_id} handle={handle} />
        ) : null}
        {status === Status.SUCCESS ? (
          tracksEmpty ? (
            <>
              {trackUploadChip}
              <EmptyTab
                isOwner={isOwner}
                name={profile.name}
                text={'uploaded any tracks'}
              />
            </>
          ) : (
            <>
              {trackUploadChip}
              <TrackLineup
                trackIds={artistTracksQuery.trackIds}
                source='PROFILE_TRACKS'
                querySource={tracksQuerySource}
                isPending={artistTracksQuery.isPending}
                isFetching={artistTracksQuery.isFetching}
                isError={artistTracksQuery.isError}
                hasNextPage={artistTracksQuery.hasNextPage}
                loadNextPage={artistTracksQuery.loadNextPage}
                variant={LineupVariant.GRID}
                tileVariant={tileVariant}
                leadingElementId={profile.artist_pick_track_id ?? undefined}
                showArtistPick
                scrollParent={containerRef?.current ?? null}
              />
            </>
          )
        ) : null}
      </Box>
    )
  }

  const renderUserTab = () => {
    if (!profile) return null
    const userRepostsEmpty =
      (userRepostsQuery.isSuccess && userRepostsQuery.trackIds.length === 0) ||
      profile.repost_count === 0

    if (currentTab === ProfilePageTabs.PLAYLISTS) {
      return (
        <Box w='100%'>
          <PlaylistsTab isOwner={isOwner} profile={profile} userId={userId} />
        </Box>
      )
    }
    return (
      <Box w='100%'>
        {userRepostsEmpty ? (
          <EmptyTab
            isOwner={isOwner}
            name={profile.name}
            text={'reposted anything'}
          />
        ) : (
          <TrackLineup
            trackIds={userRepostsQuery.trackIds}
            source='PROFILE_FEED'
            querySource={repostsQuerySource}
            isPending={userRepostsQuery.isPending}
            isFetching={userRepostsQuery.isFetching}
            isError={userRepostsQuery.isError}
            hasNextPage={userRepostsQuery.hasNextPage}
            loadNextPage={userRepostsQuery.loadNextPage}
            variant={LineupVariant.CONDENSED}
            tileVariant={tileVariant}
            maxEntries={profile.repost_count}
            scrollParent={containerRef?.current ?? null}
          />
        )}
      </Box>
    )
  }

  const body = profile ? (isArtist ? renderArtistTab() : renderUserTab()) : null

  const {
    title = '',
    description = '',
    canonicalUrl = '',
    structuredData
  } = getUserPageContext({ handle, userName: name, bio })

  const muteUserConfirmationBody = (
    <Flex gap='l' direction='column'>
      <Text color='default' textAlign='left'>
        {commentsMessages.popups.muteUser.body(name)}
      </Text>
      <Hint icon={IconQuestionCircle} css={{ textAlign: 'left' }}>
        {commentsMessages.popups.muteUser.hint}
      </Hint>
    </Flex>
  ) as ReactNode

  const unMuteUserConfirmationBody = (
    <Flex gap='l' direction='column'>
      <Text color='default' textAlign='left'>
        {commentsMessages.popups.unmuteUser.body(name)}
      </Text>
      <Hint icon={IconQuestionCircle} css={{ textAlign: 'left' }}>
        {commentsMessages.popups.unmuteUser.hint}
      </Hint>
    </Flex>
  ) as ReactNode

  const [muteUser] = useMuteUser()

  const { data: mutedUsers } = useMutedUsers()

  const isMutedFromRequest =
    mutedUsers?.some((user) => user.user_id === userId) ?? false

  const [isMutedState, setIsMuted] = useState(isMutedFromRequest)

  useEffect(() => {
    setIsMuted(isMutedFromRequest)
  }, [isMutedFromRequest])

  return (
    <Page
      title={title}
      description={description}
      canonicalUrl={canonicalUrl}
      structuredData={structuredData}
      entityType='user'
      hashId={profile?.user_id ? Id.parse(profile.user_id) : undefined}
      variant='flush'
      scrollableSearch
      fromOpacity={1}
    >
      <Box ref={profileFocusRootRef} w='100%' pb='2xl'>
        {/* `useCoverPhoto`/`useProfilePicture` already scrub deactivated
            accounts' images and return the default placeholders, so pass the
            real userId — withholding it leaves the hooks unresolved and the
            images stuck on a loading skeleton. */}
        <CoverPhoto
          userId={userId}
          updatedCoverPhoto={updatedCoverPhoto ? updatedCoverPhoto.url : ''}
          error={updatedCoverPhoto ? updatedCoverPhoto.error : false}
          loading={status === Status.LOADING}
          onDrop={updateCoverPhoto}
          edit={editMode}
          darken={editMode}
        />
        {/* Profile Photo and Name */}
        <Flex
          h={COVER_PHOTO_HEIGHT_PX}
          justifyContent='center'
          alignItems='flex-end'
          w='100%'
          css={{ position: 'absolute', top: 0 }}
        >
          <FlushPageContainer>
            <Flex
              alignItems='center'
              columnGap={PROFILE_COLUMN_GAP}
              h={PROFILE_LOCKUP_HEIGHT_PX}
              flex='1 1 100%'
            >
              <Flex
                css={{
                  flexShrink: 0,
                  zIndex: zIndex.PROFILE_EDITABLE_COMPONENTS
                }}
                w={PROFILE_LEFT_COLUMN_WIDTH_PX}
                justifyContent='center'
              >
                {/* @ts-ignore */}
                <ProfilePicture
                  userId={userId}
                  updatedProfilePicture={
                    updatedProfilePicture ? updatedProfilePicture.url : ''
                  }
                  error={
                    updatedProfilePicture ? updatedProfilePicture.error : false
                  }
                  profilePictureSizes={
                    isDeactivated ? null : profilePictureSizes
                  }
                  loading={status === Status.LOADING}
                  editMode={editMode}
                  hasProfilePicture={hasProfilePicture}
                  onDrop={updateProfilePicture}
                />
              </Flex>
              <Flex
                column
                flex='1 1 100%'
                css={{
                  position: 'relative',
                  textAlign: 'left',
                  userSelect: 'none'
                }}
                className={styles.nameWrapper}
              >
                {profile?.profile_type === 'label' ? (
                  <BadgeLabel className={styles.badge} />
                ) : (
                  <BadgeArtist
                    className={cn(styles.badge, {
                      [styles.hide]:
                        !isArtist || status === Status.LOADING || isDeactivated
                    })}
                  />
                )}
                {!isDeactivated && userId && (
                  <>
                    <EditableName
                      className={editMode ? styles.editableName : styles.name}
                      name={name}
                      editable={editMode}
                      verified={verified}
                      onChange={updateName}
                      userId={userId}
                    />
                    <Flex alignItems='center' columnGap='s'>
                      <Text
                        shadow='emphasis'
                        variant='title'
                        color='staticWhite'
                      >
                        {handle}
                      </Text>
                      <FollowsYouBadge userId={userId} />
                    </Flex>
                  </>
                )}
              </Flex>
              {isArtist && !isDeactivated && !editMode ? (
                <Flex
                  css={{ zIndex: zIndex.PROFILE_EDITABLE_COMPONENTS }}
                  pr='l'
                  gap='s'
                >
                  {userId ? (
                    <ProfileStationButton
                      userId={userId}
                      variant='tertiary'
                      size='large'
                      widthToHideText={STATION_TEXT_COLLAPSE_WIDTH}
                    >
                      {messages.station}
                    </ProfileStationButton>
                  ) : null}
                  <ProfilePlayButton
                    handle={handleLower}
                    sort={tracksLineupOrder}
                    size='large'
                  />
                </Flex>
              ) : null}
            </Flex>
          </FlushPageContainer>
        </Flex>

        {!profile || profile.is_deactivated ? (
          <Box>
            <EmptyStatBanner />
            <EmptyNavBanner />
            {status === Status.SUCCESS && <DeactivatedProfileTombstone />}
          </Box>
        ) : (
          <Mask show={editMode} zIndex={zIndex.PROFILE_EDIT_MASK}>
            {/* StatBanner */}
            <FlushPageContainer
              h='unit14'
              backgroundColor='surface1'
              borderBottom='default'
            >
              <Flex flex='1 1 100%' h='100%' columnGap={PROFILE_COLUMN_GAP}>
                <LeftColumnSpacer />
                <StatBanner
                  mode={mode}
                  stats={stats}
                  profileId={profile?.user_id}
                  areArtistRecommendationsVisible={
                    areArtistRecommendationsVisible
                  }
                  onCloseArtistRecommendations={onCloseArtistRecommendations}
                  onEdit={onEdit}
                  onSave={onSave}
                  onShare={onShare}
                  onCancel={onCancel}
                  onFollow={onFollow}
                  onUnfollow={onUnfollow}
                  canCreateChat={canCreateChat}
                  onMessage={onMessage}
                  isBlocked={isBlocked}
                  isMuted={isMutedState}
                  accountUserId={accountUserId}
                  onBlock={onBlock}
                  onUnblock={onUnblock}
                  onMute={onMute}
                />
              </Flex>
            </FlushPageContainer>
            {/* NavBanner */}
            <FlushPageContainer h='unit14' backgroundColor='white'>
              <Flex
                flex='1 1 100%'
                h='unit12'
                alignSelf='flex-end'
                justifyContent='flex-start'
                columnGap={PROFILE_COLUMN_GAP}
              >
                <LeftColumnSpacer />
                <NavBanner
                  tabs={tabs}
                  dropdownDisabled={dropdownDisabled}
                  onChange={changeTab}
                  activeTab={activeTab}
                  isArtist={isArtist}
                  onSortByRecent={onSortByRecent}
                  onSortByPopular={onSortByPopular}
                />
              </Flex>
            </FlushPageContainer>
            {/* Left side and Tab Content */}
            <FlushPageContainer pt='2xl'>
              <Flex flex='1 1 100%' columnGap={PROFILE_COLUMN_GAP}>
                <ProfileLeftNav
                  userId={userId}
                  isDeactivated={isDeactivated}
                  loading={status === Status.LOADING}
                  isOwner={isOwner}
                  isArtist={isArtist}
                  editMode={editMode}
                  handle={handle}
                  bio={bio}
                  location={location}
                  twitterHandle={twitterHandle}
                  instagramHandle={instagramHandle}
                  tikTokHandle={tikTokHandle}
                  website={website}
                  fanClubBadge={fanClubBadge}
                  created={created}
                  onUpdateBio={updateBio}
                  onUpdateLocation={updateLocation}
                  onUpdateTwitterHandle={updateTwitterHandle}
                  onUpdateInstagramHandle={updateInstagramHandle}
                  onUpdateTikTokHandle={updateTikTokHandle}
                  onUpdateWebsite={updateWebsite}
                  onUpdateFanClubBadge={updateFanClubBadge}
                />
                <Box flex='1 1 100%'>{body}</Box>
              </Flex>
            </FlushPageContainer>
          </Mask>
        )}
      </Box>

      {profile ? (
        <>
          <BlockUserConfirmationModal
            user={profile}
            isVisible={showBlockUserConfirmationModal}
            onClose={onCloseBlockUserConfirmationModal}
          />
          <UnblockUserConfirmationModal
            user={profile}
            isVisible={showUnblockUserConfirmationModal}
            onClose={onCloseUnblockUserConfirmationModal}
          />
          <ConfirmationModal
            onClose={onCloseMuteUserConfirmationModal}
            isOpen={showMuteUserConfirmationModal}
            messages={
              isMutedState
                ? {
                    header: commentsMessages.popups.unmuteUser.title,
                    description: unMuteUserConfirmationBody,
                    confirm: commentsMessages.popups.unmuteUser.confirm
                  }
                : {
                    header: commentsMessages.popups.muteUser.title,
                    description: muteUserConfirmationBody,
                    confirm: commentsMessages.popups.muteUser.confirm
                  }
            }
            onConfirm={() => {
              if (userId) {
                muteUser({
                  mutedUserId: userId,
                  isMuted: isMutedState
                })
                setIsMuted(!isMutedState)
              }
            }}
          ></ConfirmationModal>
        </>
      ) : null}
    </Page>
  )
}

export default memo(ProfilePage)
