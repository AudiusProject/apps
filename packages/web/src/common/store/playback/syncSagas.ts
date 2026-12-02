/**
 * Cross-device playback sync ("pick up where you left off").
 *
 * Publish: whenever this device's playback meaningfully changes, and on a
 * heartbeat while playing, its snapshot (queue, index, position,
 * shuffle/repeat) is PUT to the API. Last write wins.
 *
 * Hydrate: on startup and whenever the app regains focus, if this device is
 * not playing and the server holds a snapshot newer than anything this
 * session has seen, the queue is restored cued-up-but-paused. Pressing play
 * then loads the track at the saved position (see `resume` in watchPlay).
 *
 * Shared by web, desktop and native mobile. Gated by PLAYBACK_STATE_SYNC.
 */
import { queryCurrentUserId } from '@audius/common/api'
import { FeatureFlags } from '@audius/common/services'
import {
  CommonState,
  PLAYBACK_DEVICE_ID_LS_KEY,
  PlaybackDeviceInfo,
  fromPlaybackSnapshot,
  getContext,
  getPlaybackDeviceInfoOverride,
  playbackActions,
  toPlaybackSnapshot
} from '@audius/common/store'
import { waitForAccount } from '@audius/common/utils'
import {
  call,
  debounce,
  delay,
  put,
  select,
  takeLeading
} from 'typed-redux-saga'

export const PUBLISH_DEBOUNCE_MS = 1500
export const HEARTBEAT_INTERVAL_MS = 30 * 1000
/** Floor between server checks, so focus/blur flapping can't spam the API. */
export const MIN_SYNC_INTERVAL_MS = 5 * 1000

/** Actions after which this device's snapshot is worth re-publishing. */
const PUBLISH_ACTIONS = [
  playbackActions.playSucceeded.type,
  playbackActions.setPlayingState.type,
  playbackActions.seekTo.type,
  playbackActions.set.type,
  playbackActions.setIndex.type,
  playbackActions.addToQueue.type,
  playbackActions.playNext.type,
  playbackActions.removeFromQueue.type,
  playbackActions.reorder.type,
  playbackActions.clearUpcoming.type,
  playbackActions.setShuffle.type,
  playbackActions.setRepeat.type,
  playbackActions.setPlaybackRate.type,
  playbackActions.stop.type
]

/**
 * Highest server version this session has either applied or written itself.
 * A snapshot at or below it is one we already know about.
 */
let lastKnownVersion = 0
let lastSyncAt = 0

/** Test hook: sagas keep per-session state at module scope. */
export const resetPlaybackSyncState = () => {
  lastKnownVersion = 0
  lastSyncAt = 0
}

const getPlayback = (state: CommonState) => state.playback

const generateDeviceId = () => {
  const cryptoObj = (globalThis as any).crypto
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID() as string
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

function* getDeviceId() {
  const localStorage = yield* getContext('localStorage')
  const existing = yield* call(
    [localStorage, localStorage.getItem],
    PLAYBACK_DEVICE_ID_LS_KEY
  )
  if (existing) return existing
  const deviceId = generateDeviceId()
  yield* call(
    [localStorage, localStorage.setItem],
    PLAYBACK_DEVICE_ID_LS_KEY,
    deviceId
  )
  return deviceId
}

export const describeUserAgent = (
  userAgent: string,
  isElectron: boolean
): PlaybackDeviceInfo => {
  const os = /iPhone|iPad|iPod/.test(userAgent)
    ? 'iOS'
    : /Android/.test(userAgent)
      ? 'Android'
      : /Mac OS X|Macintosh/.test(userAgent)
        ? 'macOS'
        : /Windows/.test(userAgent)
          ? 'Windows'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : null
  if (isElectron) {
    return { type: 'desktop', name: os ? `Audius for ${os}` : 'Audius Desktop' }
  }
  // Order matters: Edge and Opera also claim Chrome, Chrome also claims Safari.
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /OPR\//.test(userAgent)
      ? 'Opera'
      : /Firefox\//.test(userAgent)
        ? 'Firefox'
        : /Chrome\//.test(userAgent)
          ? 'Chrome'
          : /Safari\//.test(userAgent)
            ? 'Safari'
            : null
  const name =
    browser && os ? `${browser} on ${os}` : (browser ?? os ?? 'Web browser')
  return { type: 'web', name }
}

function* getDeviceInfo() {
  const override = getPlaybackDeviceInfoOverride()
  if (override) return override
  const isNativeMobile = yield* getContext('isNativeMobile')
  if (isNativeMobile) {
    return { type: 'other', name: 'Mobile app' } as PlaybackDeviceInfo
  }
  const isElectron = yield* getContext('isElectron')
  const userAgent =
    typeof navigator !== 'undefined' ? (navigator.userAgent ?? '') : ''
  return describeUserAgent(userAgent, isElectron)
}

function* getSyncUserId() {
  const getFeatureEnabled = yield* getContext('getFeatureEnabled')
  const isEnabled = yield* call(
    getFeatureEnabled,
    FeatureFlags.PLAYBACK_STATE_SYNC
  )
  if (!isEnabled) return null
  const userId = yield* call(queryCurrentUserId)
  return userId ?? null
}

export function* publishPlaybackState() {
  try {
    const userId = yield* call(getSyncUserId)
    if (!userId) return

    const playback = yield* select(getPlayback)
    // Restored from the server and not touched since: nothing new to say, and
    // the audio engine has no real position for it yet.
    if (playback.resume) return

    const audioPlayer = yield* getContext('audioPlayer')
    const position = yield* call([audioPlayer, audioPlayer.getPosition])
    const snapshot = toPlaybackSnapshot(playback, Number(position))
    if (!snapshot) return

    const deviceId = yield* call(getDeviceId)
    const device = yield* call(getDeviceInfo)
    const audiusSdk = yield* getContext('audiusSdk')
    const sdk = yield* call(audiusSdk)
    const audiusBackendInstance = yield* getContext('audiusBackendInstance')
    const remote = yield* call(audiusBackendInstance.putPlaybackState, {
      sdk,
      userId,
      deviceId,
      deviceName: device.name,
      deviceType: device.type,
      state: snapshot
    })
    if (remote && remote.version > lastKnownVersion) {
      lastKnownVersion = remote.version
    }
  } catch {
    // Offline / server hiccup: the next change or heartbeat will retry.
  }
}

/** Local playback always wins over a remote snapshot. */
const isIdle = (playback: CommonState['playback']) =>
  !playback.playing && !playback.buffering

export function* syncPlaybackStateFromServer() {
  try {
    const now = Date.now()
    if (now - lastSyncAt < MIN_SYNC_INTERVAL_MS) return
    lastSyncAt = now

    const userId = yield* call(getSyncUserId)
    if (!userId) return
    if (!isIdle(yield* select(getPlayback))) return

    const audiusSdk = yield* getContext('audiusSdk')
    const sdk = yield* call(audiusSdk)
    const audiusBackendInstance = yield* getContext('audiusBackendInstance')
    const remote = yield* call(audiusBackendInstance.getPlaybackState, {
      sdk,
      userId
    })
    if (!remote || remote.version <= lastKnownVersion) return

    const payload = fromPlaybackSnapshot(remote.state)
    if (!payload) {
      // Unreadable (e.g. newer format). Remember it so we don't re-parse it
      // on every focus, but leave local state alone.
      lastKnownVersion = remote.version
      return
    }

    // The fetch took a moment; the user may have hit play meanwhile.
    const playback = yield* select(getPlayback)
    if (!isIdle(playback)) return

    lastKnownVersion = remote.version

    // Drop whatever the engine had loaded so the play bar doesn't show the
    // old track's position against the restored one. (No-op on native, where
    // the queue change itself reloads the player.)
    if (playback.playingTrackId && !playback.resume) {
      const audioPlayer = yield* getContext('audioPlayer')
      audioPlayer.stop()
    }

    yield* put(playbackActions.hydrate(payload))
  } catch {
    // Not being able to restore is never worth surfacing; try again on the
    // next focus.
  }
}

function* watchPublish() {
  yield* debounce(PUBLISH_DEBOUNCE_MS, PUBLISH_ACTIONS, publishPlaybackState)
}

function* heartbeat() {
  while (true) {
    yield* delay(HEARTBEAT_INTERVAL_MS)
    const playback = yield* select(getPlayback)
    if (playback.playing) {
      yield* call(publishPlaybackState)
    }
  }
}

function* watchRequestSync() {
  yield* takeLeading(
    playbackActions.requestSync.type,
    syncPlaybackStateFromServer
  )
}

function* syncOnStartup() {
  yield* call(waitForAccount)
  yield* call(syncPlaybackStateFromServer)
}

const sagas = () => [watchPublish, heartbeat, watchRequestSync, syncOnStartup]

export default sagas
