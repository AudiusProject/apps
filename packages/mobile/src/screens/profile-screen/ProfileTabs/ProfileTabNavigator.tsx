import type { ReactElement } from 'react'

import {
  useCurrentUserId,
  useProfileUser,
  useUserHasRemixContest,
  useUserPosts
} from '@audius/common/api'
import { useIsArtist } from '@audius/common/hooks'
import { ProfilePageTabs } from '@audius/common/store'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  IconAlbum,
  IconMessage,
  IconNote,
  IconPlaylists,
  IconRepost,
  IconTrophy
} from '@audius/harmony-native'
import {
  collapsibleTabScreen,
  CollapsibleTabNavigator
} from 'app/components/top-tab-bar'
import { useRoute } from 'app/hooks/useRoute'

import { PROFILE_NAV_CONTROLS_HEIGHT } from '../ProfileNavOverlay'

import { AlbumsTab } from './AlbumsTab'
import { ContestsTab } from './ContestsTab'
import { PlaylistsTab } from './PlaylistsTab'
import { PostsTab } from './PostsTab'
import { RepostsTab } from './RepostsTab'
import { TracksTab } from './TracksTab'

const INITIAL_PROFILE_HEADER_HEIGHT = 1081

type ProfileTabNavigatorProps = {
  renderHeader: () => ReactElement
  refreshing?: boolean
  onRefresh?: () => void
}

export const ProfileTabNavigator = ({
  renderHeader,
  refreshing,
  onRefresh
}: ProfileTabNavigatorProps) => {
  const insets = useSafeAreaInsets()
  const { user_id } =
    useProfileUser({
      select: (user) => ({ user_id: user.user_id })
    }).user ?? {}
  const { params } = useRoute<'Profile'>()

  const initialParams = {
    id: user_id,
    handle: params.handle
  }
  const isArtist = useIsArtist(params)
  const { hasContest: profileHasContest } = useUserHasRemixContest(
    isArtist ? user_id : null
  )
  const showContestsTab = profileHasContest
  const { data: currentUserId } = useCurrentUserId()
  const { data: userPosts } = useUserPosts({
    userId: isArtist ? user_id : null
  })
  const showPostsTab =
    isArtist &&
    ((user_id != null && user_id === currentUserId) ||
      (userPosts?.length ?? 0) > 0)

  const trackScreen = collapsibleTabScreen({
    name: ProfilePageTabs.TRACKS,
    Icon: IconNote,
    component: TracksTab,
    initialParams,
    refreshing,
    onRefresh
  })

  const postsScreen = collapsibleTabScreen({
    name: ProfilePageTabs.POSTS,
    Icon: IconMessage,
    component: PostsTab,
    initialParams: { ...initialParams, lazy: true },
    refreshing,
    onRefresh
  })

  const albumsScreen = collapsibleTabScreen({
    name: ProfilePageTabs.ALBUMS,
    Icon: IconAlbum,
    component: AlbumsTab,
    initialParams,
    refreshing,
    onRefresh
  })

  const playlistsScreen = collapsibleTabScreen({
    name: ProfilePageTabs.PLAYLISTS,
    Icon: IconPlaylists,
    component: PlaylistsTab,
    initialParams,
    refreshing,
    onRefresh
  })

  const repostsScreen = collapsibleTabScreen({
    name: ProfilePageTabs.REPOSTS,
    Icon: IconRepost,
    component: RepostsTab,
    initialParams: isArtist ? { ...initialParams, lazy: true } : initialParams,
    refreshing,
    onRefresh
  })

  const contestsScreen = collapsibleTabScreen({
    name: ProfilePageTabs.CONTESTS,
    Icon: IconTrophy,
    component: ContestsTab,
    initialParams: { ...initialParams, lazy: true },
    refreshing,
    onRefresh
  })

  if (isArtist) {
    return (
      <CollapsibleTabNavigator
        renderHeader={renderHeader}
        headerHeight={INITIAL_PROFILE_HEADER_HEIGHT}
        minHeaderHeight={insets.top + PROFILE_NAV_CONTROLS_HEIGHT}
      >
        {trackScreen}
        {showPostsTab ? postsScreen : null}
        {albumsScreen}
        {playlistsScreen}
        {repostsScreen}
        {/* Contests tab — gated on whether this host actually runs any
            remix contest. Hidden otherwise so the tab doesn't lead to an
            empty/unreachable destination. */}
        {showContestsTab ? contestsScreen : null}
      </CollapsibleTabNavigator>
    )
  }

  return (
    <CollapsibleTabNavigator
      renderHeader={renderHeader}
      headerHeight={INITIAL_PROFILE_HEADER_HEIGHT}
      minHeaderHeight={insets.top + PROFILE_NAV_CONTROLS_HEIGHT}
    >
      {repostsScreen}
      {playlistsScreen}
    </CollapsibleTabNavigator>
  )
}
