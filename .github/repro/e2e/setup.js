import Pressability from 'react-native/Libraries/Pressability/Pressability'

const now = Date.now()
globalThis.__E2E_USER = {
  user_id: 2000000011,
  handle: 'e2etester',
  handle_lc: 'e2etester',
  name: 'E2E Tester',
  wallet: '0xe2e',
  erc_wallet: '0xe2e',
  spl_wallet: null,
  bio: null,
  location: null,
  website: null,
  album_count: 0,
  playlist_count: 0,
  repost_count: 0,
  track_count: 0,
  followee_count: 0,
  follower_count: 0,
  artist_pick_track_id: null,
  blocknumber: 1,
  cover_photo: {},
  cover_photo_sizes: null,
  profile_picture: {},
  profile_picture_sizes: null,
  creator_node_endpoint: null,
  current_user_followee_follow_count: 0,
  does_current_user_follow: false,
  does_follow_current_user: false,
  is_deactivated: false,
  is_verified: false,
  profile_type: null,
  twitter_handle: null,
  instagram_handle: null,
  tiktok_handle: null,
  verified_with_twitter: false,
  verified_with_instagram: false,
  verified_with_tiktok: false,
  created_at: new Date(now).toISOString(),
  updated_at: new Date(now).toISOString()
}

const log = { lines: [], n: 0, listeners: new Set() }
globalThis.__E2E_LOG = log
const push = (line) => {
  log.n += 1
  log.lines = [...log.lines.slice(-24), `${log.n}:${line}`]
  log.listeners.forEach((l) => l())
}
globalThis.__E2E_PUSH = push

const r = (n) => (n == null ? '?' : Math.round(n))
const proto = (Pressability.default ?? Pressability).prototype
const orig = proto._receiveSignal
proto._receiveSignal = function (signal, event) {
  const t = event?.nativeEvent?.touches?.[0] ?? event?.nativeEvent
  const before = this._touchState
  if (signal === 'RESPONDER_GRANT') this.__moves = 0
  if (signal === 'ENTER_PRESS_RECT') this.__moves = (this.__moves ?? 0) + 1
  orig.call(this, signal, event)
  if (signal === 'DELAY' || signal === 'ENTER_PRESS_RECT') return
  const g = this._responderRegion
  const region = g ? `[${r(g.left)},${r(g.top)},${r(g.right)},${r(g.bottom)}]` : '-'
  if (signal === 'LEAVE_PRESS_RECT' && before === this._touchState) return
  push(
    `${signal.replace('RESPONDER_', '')}@${r(t?.pageX)},${r(t?.pageY)} was=${before.replace('RESPONDER_', '')} rect=${region} mv=${this.__moves ?? 0}`
  )
}
