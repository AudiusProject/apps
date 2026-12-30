import { TimeRange } from '@audius/common/models'
import { fireEvent, render } from '@testing-library/react-native'

import { TrendingLineup } from '../../screens/trending-screen/TrendingLineup'
import { TrackLineup } from '../lineup/TrackLineup'

import { TrackTile } from './TrackTile'

const mockPush = jest.fn()
const mockDispatch = jest.fn()
const mockFavorite = jest.fn()
const mockComment = jest.fn()
const mockPlay = jest.fn()
const mockLogin = jest.fn()
const track = {
  track_id: 7,
  owner_id: 2,
  title: 'After Hours',
  duration: 224,
  save_count: 28,
  repost_count: 17,
  comment_count: 9,
  play_count: 24000,
  genre: 'Music'
}
let mockTrack: typeof track & Record<string, unknown>
let mockUser: number | undefined

jest.mock('@audius/common/api', () => ({
  useCollections: () => ({ byId: {} }),
  useTrending: () => ({ trackIds: [7, 8] }),
  getTrendingQueryKey: () => [],
  useTrack: (
    _id: number,
    { select }: { select: (value: typeof track) => unknown }
  ) => ({ data: select(mockTrack) }),
  useCurrentUserId: () => ({ data: mockUser }),
  useUser: () => ({ data: { name: 'Mira Vale', user_id: 2 } }),
  useToggleFavoriteTrack: () => mockFavorite
}))
jest.mock('@audius/common/hooks', () => ({
  useGatedTrackAccess: () => ({
    hasStreamAccess: !mockTrack.stream_conditions
  }),
  useIsTrackUnlockable: () => !!mockTrack.stream_conditions,
  useFeatureFlag: () => ({ isEnabled: false })
}))
jest.mock('@audius/common/models', () => ({
  Kind: {},
  TimeRange: { WEEK: 'week' },
  ShareSource: { TILE: 'tile' },
  FavoriteSource: {},
  RepostSource: {},
  PlaybackSource: {},
  SquareSizes: {},
  isContentUSDCPurchaseGated: () => false
}))
jest.mock('@audius/common/services', () => ({ FeatureFlags: {} }))
jest.mock('@audius/common/utils', () => ({
  makeStableUid: String,
  Genre: {},
  formatCount: String,
  formatLineupTileDuration: () => '3:44',
  removeNullable: Boolean,
  isTrackCollaborationAccepted: () => false
}))
jest.mock('@audius/common/store', () => ({
  trendingPageActions: {},
  trendingPageSelectors: { getTrendingGenre: () => null },
  tracksSocialActions: {
    repostTrack: (id: number) => ({ repost: id }),
    undoRepostTrack: (id: number) => ({ undo: id })
  },
  shareModalUIActions: { requestOpen: (payload: unknown) => payload },
  playbackSelectors: {
    makeGetCurrent: () => () => null,
    getTrackId: () => (mockTrack.playing ? 7 : null),
    getPlaying: () => mockTrack.playing
  },
  playbackPositionSelectors: { getTrackPosition: () => mockTrack.position },
  gatedContentActions: { setLockedContentId: () => 'locked' },
  PurchaseableContentType: { TRACK: 'track' },
  usePremiumContentPurchaseModal: () => ({}),
  usePublishConfirmationModal: () => ({}),
  repostsUserListActions: {},
  favoritesUserListActions: {},
  mobileOverflowMenuUIActions: { open: (payload: unknown) => payload },
  OverflowSource: {},
  OverflowAction: { VIEW_FAVORITES: 'favorites', VIEW_REPOSTS: 'reposts' },
  canStartStation: () => false,
  getAiLabelOverflowActions: () => []
}))
jest.mock('react-redux', () => ({
  useStore: () => ({}),
  useDispatch: () => mockDispatch,
  useSelector: (select: () => unknown) => select()
}))
jest.mock('app/hooks/useNavigation', () => ({
  useNavigation: () => ({ push: mockPush })
}))
jest.mock('app/hooks/useIsUSDCEnabled', () => ({
  useIsUSDCEnabled: () => false
}))
jest.mock('app/hooks/useRequiresAccount', () => ({
  useRequiresAccountHandler: (fn: unknown) => (mockUser ? fn : mockLogin)
}))
jest.mock('app/store/drawers/slice', () => ({ setVisibility: () => 'drawer' }))
jest.mock('../comments/CommentDrawerContext', () => ({
  useCommentDrawer: () => ({ open: mockComment })
}))
jest.mock(
  '@audius/harmony-native',
  () => {
    const { View, Text } = require('react-native')
    return {
      Paper: View,
      Flex: View,
      Text,
      IconShare: View,
      IconKebabHorizontal: View,
      IconMessage: View,
      IconButton: View,
      IconPlay: View,
      IconPause: View,
      IconCrown: View,
      IconTrending: View,
      IconVolumeLevel2: View,
      IconCheck: View
    }
  },
  { virtual: true }
)
jest.mock('app/styles', () => ({
  makeStyles: () => () => ({}),
  flexRowCentered: () => ({})
}))
jest.mock('app/styles/spacing', () => ({ spacing: Number }))
jest.mock('app/utils/theme', () => ({ useThemeColors: () => ({}) }))
jest.mock('app/components/core', () => ({
  SectionList: require('react-native').SectionList,
  Text: require('react-native').Text,
  FadeInView: require('react-native').View
}))
jest.mock('app/components/text', () => require('react-native').Text)
jest.mock('app/components/user-badges', () => ({ UserBadges: () => null }))
jest.mock('app/components/repost-button', () => ({
  RepostButton: require('react-native').Pressable
}))
jest.mock('app/components/favorite-button', () => ({
  FavoriteButton: require('react-native').Pressable
}))
jest.mock('../track-flair', () => ({
  TrackFlair: require('react-native').View,
  Size: {}
}))
jest.mock('../image/TrackImage', () => ({
  TrackImage: require('react-native').View
}))
jest.mock('../track/TrackDogEar', () => ({ TrackDogEar: () => null }))
jest.mock('../track/TrackAccessTypeLabel', () => ({
  TrackAccessTypeLabel: () => null
}))
jest.mock('../track/TrackLockedStatusBadge', () => ({
  TrackLockedStatusBadge: () => null
}))
jest.mock('../offline-downloads', () => ({
  TrackDownloadStatusIndicator: () => null
}))
jest.mock('./FeedbackWantedTag', () => ({ FeedbackWantedTag: () => null }))
jest.mock('./AiGeneratedTag', () => ({ AiGeneratedTag: () => null }))
jest.mock('./LineupTileAccessStatus', () => ({
  LineupTileAccessStatus: () => null
}))

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }))
jest.mock('@audius/sdk', () => ({ EntityType: { TRACK: 'track' } }))
jest.mock('app/components/core/BottomChin', () => ({
  useBottomChinHeight: () => 0
}))
jest.mock('app/components/lineup-tile', () => require('./TrackTile'))
jest.mock('app/hooks/useScrollToTop', () => ({ useScrollToTop: () => {} }))
jest.mock('app/screens/coin-details-screen/components/TextPostCard', () => ({}))
jest.mock('app/services/analytics', () => ({
  track: jest.fn(),
  make: jest.fn()
}))

let mockWindow = { width: 390, fontScale: 1 }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => mockWindow
}))
const tile = (props = {}) =>
  render(<TrackTile id={7} index={0} togglePlay={mockPlay} {...props} />)
beforeEach(() => {
  jest.clearAllMocks()
  mockWindow = { width: 390, fontScale: 1 }
  mockTrack = { ...track }
  mockUser = 1
})
it('routes counts to one action each and exposes the user lists in More', () => {
  const ui = tile()
  expect(ui.queryByText('#1 Trending')).toBeNull()
  fireEvent.press(ui.getByText('17'))
  expect(mockDispatch).toHaveBeenCalledWith({ repost: 7 })
  fireEvent.press(ui.getByText('28'))
  expect(mockFavorite).toHaveBeenCalledTimes(1)
  fireEvent.press(ui.getByText('9'))
  expect(mockComment).toHaveBeenCalledWith(
    expect.objectContaining({ entityId: 7 })
  )
  fireEvent.press(ui.getByLabelText('More Options'))
  expect(mockDispatch).toHaveBeenCalledWith(
    expect.objectContaining({ overflowActions: ['favorites', 'reposts'] })
  )
  fireEvent.press(ui.getByLabelText('Share Content'))
  expect(mockDispatch).toHaveBeenCalledWith({
    source: 'tile',
    trackId: 7,
    type: 'track'
  })
  expect(mockPush).not.toHaveBeenCalled()
  expect(mockPlay).not.toHaveBeenCalled()
  fireEvent.press(ui.getByText(track.title))
  expect(mockPush).toHaveBeenCalledWith('Track', { trackId: 7 })
  fireEvent.press(ui.getByText('Mira Vale'))
  expect(mockPush).toHaveBeenCalledWith('Profile', { id: 2 })
  fireEvent.press(ui.getByLabelText('Play After Hours'))
  expect(mockPlay).toHaveBeenCalledTimes(1)
})
it.each([
  [true, 0, true],
  [true, 1, false],
  [false, 0, false]
])(
  'only features the #1 Trending track (%s, %s)',
  (isTrending, index, expected) => {
    expect(
      !!tile({ isTrending, index, featured: true }).queryByText('#1 Trending')
    ).toBe(expected)
  }
)
it('requests login for both guest toggles', () => {
  mockUser = undefined
  const ui = tile()
  fireEvent.press(ui.getByText('17'))
  fireEvent.press(ui.getByText('28'))
  expect(mockLogin).toHaveBeenCalledTimes(2)
  expect(mockDispatch).not.toHaveBeenCalled()
})
it('hides disabled comments and owner toggles', () => {
  mockUser = 2
  mockTrack.comments_disabled = true
  const ui = tile()
  for (const count of ['17', '28', '9'])
    expect(ui.queryByText(count)).toBeNull()
})
it('does not expose gated plays or trigger unlock from More', () => {
  mockTrack.stream_conditions = {}
  const ui = tile()
  expect(ui.queryByText(/plays/)).toBeNull()
  expect(ui.queryByText('28')).toBeNull()
  fireEvent.press(ui.getByLabelText('More Options'))
  expect(mockDispatch).toHaveBeenCalledTimes(1)
})
it('skips deleted tracks', () => {
  mockTrack.is_delete = true
  expect(tile().toJSON()).toBeNull()
})
it('keeps playback progress, active state and collaborators', () => {
  mockTrack.playing = true
  mockTrack.position = { status: 'COMPLETED' }
  mockTrack.collaborators = [{ name: 'Niko James', user_id: 3 }]
  const ui = tile()
  ui.getByLabelText('Pause After Hours')
  ui.getByText('Played')
  ui.getByText('Mira Vale, Niko James')
})

it('renders exactly two tracks with one hero through Trending and none on Feed', () => {
  const trending = render(<TrendingLineup timeRange={TimeRange.WEEK} />)
  expect(trending.getAllByText(track.title)).toHaveLength(2)
  trending.getByText('#1 Trending')
  trending.unmount()
  const feed = render(<TrackLineup source='FEED' trackIds={[7, 8]} />)
  expect(feed.getAllByText(track.title)).toHaveLength(2)
  expect(feed.queryByText('#1 Trending')).toBeNull()
})

it.each([
  [390, 1, 'row'],
  [280, 1, 'column'],
  [360, 1.8, 'column']
] as const)(
  'lays out a long title at %s dp and %s text scale',
  (width, fontScale, direction) => {
    mockWindow = { width, fontScale }
    mockTrack.title = 'After Hours '.repeat(10).trim()
    mockTrack.collaborators = [
      { name: 'A very long collaborator name', user_id: 3 }
    ]
    const ui = tile()
    const art = ui.getByLabelText('Play ' + mockTrack.title)
    let container = art.parent
    while (container && !container.props.style?.[1]?.flexDirection)
      container = container.parent
    expect(container?.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ flexDirection: direction })
      ])
    )
    ui.getByText(mockTrack.title)
    ui.getByText(/Mira Vale, A very long/)
  }
)
it('honors hidden play and share fields', () => {
  mockTrack.field_visibility = { play_count: false, share: false }
  const ui = tile()
  expect(ui.queryByLabelText('Share Content')).toBeNull()
  expect(ui.queryByText(/plays/)).toBeNull()
})
it('does not expose unlisted counts or lists', () => {
  mockTrack.is_unlisted = true
  const ui = tile()
  for (const count of ['17', '28', '9'])
    expect(ui.queryByText(count)).toBeNull()
  fireEvent.press(ui.getByLabelText('More Options'))
  expect(mockDispatch).toHaveBeenCalledWith(
    expect.objectContaining({ overflowActions: [] })
  )
})
it('retains selected state and undoes a previous repost', () => {
  mockTrack.has_current_user_reposted = true
  const ui = tile()
  const repost = ui.getByLabelText('Repost, 17')
  expect(repost.props.accessibilityState.selected).toBe(true)
  fireEvent.press(repost)
  expect(mockDispatch).toHaveBeenCalledWith({ undo: 7 })
})
