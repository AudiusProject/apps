import { queryCurrentUserId } from '@audius/common/api'
import { FeatureFlags } from '@audius/common/services'
import {
  CommonState,
  PLAYBACK_DEVICE_ID_LS_KEY,
  PlaybackDeviceInfo,
  REMOTE_PLAYING_STALE_MS,
  RemotePlaybackState,
  fromPlaybackSnapshot,
  getContext,
  getPlaybackDeviceInfoOverride,
  playbackActions,
  toPlaybackSnapshot
} from '@audius/common/store'
import { waitForAccount } from '@audius/common/utils'
import { eventChannel } from 'redux-saga'
import {
  call,
  debounce,
  delay,
  put,
  select,
  take,
  takeEvery,
  takeLeading
} from 'typed-redux-saga'

export const PUBLISH_DEBOUNCE_MS = 1500
export const HEARTBEAT_INTERVAL_MS = 30 * 1000
export const MIN_SYNC_INTERVAL_MS = 5 * 1000
export const TAKEOVER_GRACE_MS = 5 * 1000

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

let lastKnownVersion = 0
let lastSyncAt = 0
let lastLocalPlayAt = 0

export const resetPlaybackSyncState = () => {
  lastKnownVersion = 0
  lastSyncAt = 0
  lastLocalPlayAt = 0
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
  } catch {}
}

const isIdle = (playback: CommonState['playback']) =>
  !playback.playing && !playback.buffering

const getRemoteAsOf = (updatedAt: string, now: number) => {
  const parsed = Date.parse(updatedAt)
  return Number.isFinite(parsed) ? Math.min(parsed, now) : now
}

export function* applyRemotePlaybackState(remote: RemotePlaybackState) {
  const deviceId = yield* call(getDeviceId)
  if (remote.device_id === deviceId) {
    lastKnownVersion = Math.max(lastKnownVersion, remote.version)
    return
  }
  if (remote.version <= lastKnownVersion) return

  const parsed = fromPlaybackSnapshot(remote.state)
  if (!parsed) {
    lastKnownVersion = remote.version
    return
  }
  const { isPlaying, ...payload } = parsed

  const now = Date.now()
  const asOf = getRemoteAsOf(remote.updated_at, now)
  const isPlayingElsewhere =
    isPlaying && now - asOf < REMOTE_PLAYING_STALE_MS

  const playback = yield* select(getPlayback)
  if (!isIdle(playback)) {
    const isTakeover =
      isPlayingElsewhere && now - lastLocalPlayAt > TAKEOVER_GRACE_MS
    if (!isTakeover) return
    yield* put(playbackActions.pause({}))
  }

  lastKnownVersion = remote.version

  if (playback.playingTrackId && !playback.resume) {
    const audioPlayer = yield* getContext('audioPlayer')
    audioPlayer.stop()
  }

  yield* put(
    playbackActions.hydrate({
      ...payload,
      playingOn: isPlayingElsewhere
        ? { name: remote.device_name, type: remote.device_type }
        : null,
      asOf
    })
  )
}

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
    if (!remote) return

    if (!isIdle(yield* select(getPlayback))) return
    yield* call(applyRemotePlaybackState, remote)
  } catch {}
}

function* watchRemotePlaybackState() {
  yield* call(waitForAccount)
  const userId = yield* call(getSyncUserId)
  if (!userId) return

  const audiusSdk = yield* getContext('audiusSdk')
  const sdk = yield* call(audiusSdk)
  const channel = eventChannel<RemotePlaybackState>((emit) => {
    const onPlaybackState = (state: RemotePlaybackState) => emit(state)
    sdk.chats.addEventListener('playbackState', onPlaybackState)
    return () => {
      sdk.chats.removeEventListener('playbackState', onPlaybackState)
    }
  })
  try {
    while (true) {
      const remote = yield* take(channel)
      try {
        yield* call(applyRemotePlaybackState, remote)
      } catch {}
    }
  } finally {
    channel.close()
  }
}

export const markLocalPlay = () => {
  lastLocalPlayAt = Date.now()
}

function* watchLocalPlay() {
  yield* takeEvery(playbackActions.playSucceeded.type, markLocalPlay)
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

const sagas = () => [
  watchPublish,
  heartbeat,
  watchRequestSync,
  syncOnStartup,
  watchRemotePlaybackState,
  watchLocalPlay
]

export default sagas
