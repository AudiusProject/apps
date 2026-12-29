import { queryAccountUser, selectIsGuestAccount } from '@audius/common/api'
import {
  CommonState,
  decodeCommand,
  DeviceCommand,
  PLAYBACK_DEVICE_ID_LS_KEY,
  PlaybackConflictError,
  PlaybackRoom,
  PlaybackSnapshot,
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
import type { Action } from 'redux'
import { buffers, eventChannel } from 'redux-saga'
import {
  call,
  debounce,
  delay,
  put,
  select,
  take,
  takeEvery,
  takeLeading,
  race,
  actionChannel
} from 'typed-redux-saga'

export const PUBLISH_DEBOUNCE_MS = 1500
export const HEARTBEAT_INTERVAL_MS = 30 * 1000
export const MIN_SYNC_INTERVAL_MS = 5 * 1000
export const TAKEOVER_GRACE_MS = 5 * 1000
export const IDLE_POLL_MS = 30 * 1000
const PUBLISH_ATTEMPTS = 3
const SESSION_ID_KEY = 'playbackSessionId'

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
let lastKnownOwner: string | null = null
let lastSyncAt = 0
let lastLocalPlayAt = 0
let listeningUserId: number | null = null

const rememberVersion = (remote: { version: number; device_id: string }) => {
  if (remote.version < lastKnownVersion) return
  lastKnownVersion = remote.version
  lastKnownOwner = remote.device_id
}

export const resetPlaybackSyncState = () => {
  sessionId = generateDeviceId()
  lastKnownVersion = 0
  lastKnownOwner = null
  lastSyncAt = 0
  lastLocalPlayAt = 0
}

const getPlayback = (state: CommonState) => state.playback

const generateDeviceId = () => {
  const cryptoObj = (globalThis as any).crypto
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID() as string
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

const reclaimSessionId = () => {
  try {
    const id = window.sessionStorage.getItem(SESSION_ID_KEY)
    window.sessionStorage.removeItem(SESSION_ID_KEY)
    window.addEventListener('pagehide', () => {
      window.sessionStorage.setItem(SESSION_ID_KEY, sessionId)
    })
    window.addEventListener('pageshow', () => {
      window.sessionStorage.removeItem(SESSION_ID_KEY)
    })
    return id
  } catch {
    return null
  }
}

let sessionId = reclaimSessionId() ?? generateDeviceId()
let storedSessionId: string | null = null
function* getDeviceId() {
  const isNativeMobile = yield* getContext('isNativeMobile')
  if (isNativeMobile && storedSessionId !== sessionId) {
    const localStorage = yield* getContext('localStorage')
    const previous = storedSessionId
      ? null
      : yield* call(
          [localStorage, localStorage.getItem],
          PLAYBACK_DEVICE_ID_LS_KEY
        )
    if (previous) {
      sessionId = previous
    } else {
      yield* call(
        [localStorage, localStorage.setItem],
        PLAYBACK_DEVICE_ID_LS_KEY,
        sessionId
      )
    }
    storedSessionId = sessionId
  }
  return sessionId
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
  const accountUser = yield* call(queryAccountUser)
  if (!accountUser || selectIsGuestAccount(accountUser)) return null
  return accountUser.user_id
}

export function* publishPlaybackState() {
  try {
    const userId = yield* call(getSyncUserId)
    if (!userId || startingTransfer) return

    const playback = yield* select(getPlayback)
    if (
      playback.resume ||
      (playback.control && playback.control.userId !== userId)
    )
      return

    const audioPlayer = yield* getContext('audioPlayer')
    const position = yield* call([audioPlayer, audioPlayer.getPosition])
    const snapshot = toPlaybackSnapshot(playback, Number(position))
    if (!snapshot) return

    const deviceId = yield* call(getDeviceId)
    const device = yield* call(getDeviceInfo)
    const audiusSdk = yield* getContext('audiusSdk')
    const sdk = yield* call(audiusSdk)
    const audiusBackendInstance = yield* getContext('audiusBackendInstance')
    if (
      userId !== (yield* call(getSyncUserId)) ||
      playback.resume ||
      (yield* select(getPlayback)).resume
    )
      return
    const speed = audioPlayer.readSpeed
      ? yield* call(audioPlayer.readSpeed)
      : (audioPlayer.getAudioPlaybackRate?.() ?? 1)

    for (let attempt = 0; attempt < PUBLISH_ATTEMPTS; attempt++) {
      try {
        const remote = yield* call(audiusBackendInstance.putPlaybackState, {
          sdk,
          userId,
          deviceId,
          expectedVersion: lastKnownVersion,
          deviceName: device.name,
          deviceType: device.type,
          state: { ...snapshot, speed }
        })
        if (remote && userId === (yield* call(getSyncUserId))) {
          rememberVersion({ version: remote.version, device_id: deviceId })
        }
        return
      } catch (e) {
        if (!(e instanceof PlaybackConflictError)) throw e
      }

      const latest = yield* call(audiusBackendInstance.getPlaybackState, {
        sdk,
        userId
      })
      const local = yield* select(getPlayback)
      if (!latest || local.resume || userId !== (yield* call(getSyncUserId)))
        return
      const lostOwnership =
        lastKnownOwner === deviceId &&
        latest.device_id !== deviceId &&
        (isIdle(local) || isRemotePlaying(latest, Date.now()))
      if (lostOwnership) {
        yield* call(applyRemotePlaybackState, latest)
        return
      }
      rememberVersion(latest)
    }
  } catch {}
}

const isIdle = (playback: CommonState['playback']) =>
  !playback.playing && !playback.buffering

const getRemoteAsOf = (updatedAt: string, now: number) => {
  const parsed = Date.parse(updatedAt)
  return Number.isFinite(parsed) ? Math.min(parsed, now) : now
}

const isRemotePlaying = (remote: RemotePlaybackState, now: number) =>
  !!fromPlaybackSnapshot(remote.state)?.isPlaying &&
  now - getRemoteAsOf(remote.updated_at, now) < REMOTE_PLAYING_STALE_MS

export function* applyRemotePlaybackState(
  remote: RemotePlaybackState,
  incomingTransfer = false
) {
  const deviceId = yield* call(getDeviceId)
  if (remote.version < lastKnownVersion) return
  if (!incomingTransfer && remote.device_id === deviceId) {
    const current = yield* select(getPlayback)
    const isRelaunch = lastKnownVersion === 0 && current.queue.length === 0
    const isMissedTransfer =
      !!current.resume &&
      current.resume.device !== deviceId &&
      remote.version > lastKnownVersion
    if (isIdle(current) && (isRelaunch || isMissedTransfer)) {
      incomingTransfer = true
    } else {
      rememberVersion(remote)
      return
    }
  }
  if (!incomingTransfer && remote.version <= lastKnownVersion) return

  const parsed = fromPlaybackSnapshot(remote.state)
  if (!parsed) {
    rememberVersion(remote)
    return
  }
  const { isPlaying, ...payload } = parsed

  const now = Date.now()
  const asOf = getRemoteAsOf(remote.updated_at, now)
  const isPlayingElsewhere =
    isPlaying &&
    remote.device_id !== deviceId &&
    now - asOf < REMOTE_PLAYING_STALE_MS

  const playback = yield* select(getPlayback)
  if (!isIdle(playback)) {
    const isTakeover =
      isPlayingElsewhere && now - lastLocalPlayAt > TAKEOVER_GRACE_MS
    if (!isTakeover) return
    yield* put(playbackActions.pause({}))
  }

  rememberVersion(remote)

  if (playback.playingTrackId && !playback.resume) {
    const audioPlayer = yield* getContext('audioPlayer')
    audioPlayer.stop()
  }

  yield* put(
    playbackActions.hydrate({
      ...payload,
      device: remote.device_id,
      version: remote.version,
      rate:
        typeof (remote.state as any).speed === 'number' &&
        (remote.state as any).speed > 0 &&
        (remote.state as any).speed <= 3
          ? (remote.state as any).speed
          : 1,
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
    if (!remote || userId !== (yield* call(getSyncUserId))) return

    if (!isIdle(yield* select(getPlayback))) return
    yield* call(applyRemotePlaybackState, remote)
  } catch {}
}

export function* watchRemotePlaybackState() {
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
  listeningUserId = userId
  try {
    while (true) {
      const remote = yield* take(channel)
      try {
        if (userId === (yield* call(getSyncUserId))) {
          yield* call(applyRemotePlaybackState, remote)
          yield* put(playbackActions.deviceNotice())
        }
      } catch {}
    }
  } finally {
    listeningUserId = null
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
  watchControl,
  watchPublish,
  heartbeat,
  watchRequestSync,
  syncOnStartup,
  watchRemotePlaybackState,
  watchLocalPlay
]

export default sagas

type Request = ReturnType<typeof playbackActions.requestControl>
let startingTransfer = false
type Receipt = {
  start?: boolean
  ack: string
  status: 'done' | 'blocked'
  state?: PlaybackSnapshot
  position?: number
}

export function* executeCommand(command: DeviceCommand, userId: number) {
  const blocked: Receipt = { ack: command.id, status: 'blocked' }
  const playback = yield* select(getPlayback)
  if (
    playback.buffering ||
    !playback.playingTrackId ||
    playback.resume ||
    command.version !== lastKnownVersion ||
    command.target !== sessionId
  )
    return blocked
  if (userId !== (yield* call(getSyncUserId))) return blocked
  const audio = yield* getContext('audioPlayer')
  if (command.action === 'transfer') {
    const snapshot = toPlaybackSnapshot(playback, 0, true)
    if (
      !snapshot ||
      JSON.stringify(snapshot).length > 250000 ||
      snapshot.queue.length !== playback.queue.length
    )
      return blocked
    yield* put(playbackActions.pause({}))
    if (audio.pauseForTransfer) yield* call([audio, audio.pauseForTransfer])
    else yield* call([audio, audio.pause])
    const seconds = Number(yield* call([audio, audio.getPosition]))
    const current = yield* select(getPlayback)
    if (
      !Number.isFinite(seconds) ||
      seconds < 0 ||
      current.playing ||
      current.buffering ||
      current.queue !== playback.queue ||
      current.index !== playback.index ||
      userId !== (yield* call(getSyncUserId))
    )
      return blocked
    return {
      ack: command.id,
      status: 'done',
      start: playback.playing,
      state: snapshot,
      position: Math.round(seconds * 1000)
    } as Receipt
  }
  const action = decodeCommand(command, playback)
  if (!action) return blocked
  yield* put(action)
  if (command.action === 'play') {
    yield* delay(500)
    if (!(yield* select(getPlayback)).playing || audio.audio?.paused)
      return blocked
  }
  return { ack: command.id, status: 'done' } as Receipt
}

function* startDestination(
  c: DeviceCommand,
  userId: number,
  deadline: number,
  continuous: boolean
) {
  const blocked: Receipt = { ack: c.id, status: 'blocked' }
  const state = yield* select(getPlayback)
  const cue = state.resume
  const audio = yield* getContext('audioPlayer')
  if (
    !continuous ||
    !cue ||
    cue.device !== sessionId ||
    cue.version !== c.version + 1 ||
    !isIdle(state) ||
    !audio.canReceiveTransfer?.() ||
    !audio.transferPlaying ||
    !audio.pauseForTransfer ||
    Date.now() + 3000 >= deadline
  )
    return blocked
  startingTransfer = true
  try {
    yield* put(playbackActions.play({}))
    for (let i = 0; i < 25; i++) {
      yield* delay(100)
      const local = yield* select(getPlayback)
      if (
        local.playingTrackId !== cue.trackId ||
        userId !== (yield* call(getSyncUserId)) ||
        lastKnownVersion !== cue.version
      )
        return blocked
      if (Date.now() >= deadline || !audio.canReceiveTransfer()) break
      if (local.playing) {
        try {
          const { active } = yield* race({
            active: call([audio, audio.transferPlaying]),
            timeout: delay(300)
          })
          if (active && Date.now() < deadline)
            return { ack: c.id, status: 'done' } as Receipt
          if (active === undefined) break
        } catch {
          break
        }
      }
    }
    yield* put(playbackActions.cancelTransferStart())
    yield* put(playbackActions.pause({}))
    try {
      yield* call([audio, audio.pauseForTransfer])
    } catch {
      audio.stop()
    }
    if (
      userId === (yield* call(getSyncUserId)) &&
      lastKnownVersion === cue.version
    ) {
      yield* put(
        playbackActions.hydrate({
          ...state,
          device: sessionId,
          version: cue.version,
          seconds: cue.seconds
        })
      )
    }
    return blocked
  } finally {
    startingTransfer = false
  }
}

export function* watchControl() {
  const requests = yield* actionChannel(playbackActions.requestControl.type)
  const wakes = yield* actionChannel(
    [
      playbackActions.deviceNotice.type,
      playbackActions.requestSync.type,
      playbackActions.playSucceeded.type
    ],
    buffers.sliding<Action>(1)
  )
  let account: number | null = null
  let outgoing: Partial<DeviceCommand> | undefined
  let receipt: Receipt | undefined
  let handled = ''
  let lastContact = 0
  let deadline = 0
  let request: Request | undefined
  while (true) {
    let wait = 3000
    try {
      const userId = yield* call(getSyncUserId)
      if (account !== userId) {
        if (account !== null) {
          resetPlaybackSyncState()
          const previous = yield* select(getPlayback)
          if (previous.playing || previous.buffering)
            yield* put(playbackActions.pause({}))
          yield* put(playbackActions.clearDeviceSession())
        }
        account = userId
        outgoing = undefined
        receipt = undefined
        handled = ''
        request = undefined
      }
      if (userId) {
        const self = yield* call(getDeviceId)
        const current = yield* select(getPlayback)
        const room = current.control
        if (
          request &&
          room &&
          request.payload.userId === userId &&
          request.payload.target === room.owner &&
          room.devices[room.owner] &&
          !outgoing &&
          Date.now() - room.received < 12000
        ) {
          outgoing = {
            ...request.payload,
            id: generateDeviceId(),
            version: request.payload.version,
            target: room.owner
          }
          deadline = Date.now() + 9500
        }
        if (Date.now() > deadline) outgoing = undefined
        if (receipt?.state && (current.playing || current.buffering))
          receipt = { ack: receipt.ack, status: 'blocked' }
        const backend = yield* getContext('audiusBackendInstance')
        const sdk = yield* call(yield* getContext('audiusSdk'))
        const device = yield* call(getDeviceInfo)
        const started = Date.now()
        const result: PlaybackRoom | null = yield* call(
          backend.playbackControl,
          {
            sdk,
            userId,
            input: {
              v: 1,
              device: self,
              name: device.name,
              send: outgoing,
              ...receipt
            }
          }
        )
        if (
          result &&
          userId === (yield* call(getSyncUserId)) &&
          sessionId === self
        ) {
          if (Object.keys(result.devices).length === 1) {
            const canWaitForNotice =
              result.wakes &&
              listeningUserId === userId &&
              isIdle(current) &&
              !current.resume?.playingOn
            wait = canWaitForNotice ? IDLE_POLL_MS : 6500
          }
          const c = result.command
          if (c?.id === outgoing?.id) outgoing = undefined
          if (
            c?.status === 'started' &&
            receipt?.ack === c.id &&
            c.destination === self
          )
            yield* call(publishPlaybackState)
          if (!c || c.id !== receipt?.ack || c.status !== 'pending')
            receipt = undefined
          yield* put(
            playbackActions.setControl({
              ...result,
              userId,
              self,
              received: started
            })
          )
          const incoming =
            result.owner === self &&
            current.resume?.device !== self &&
            (result.command?.status === 'ready' ||
              result.command?.status === 'starting') &&
            result.command.destination === self &&
            result.command.version + 1 === result.version &&
            result.version >= lastKnownVersion
          const local = yield* select(getPlayback)
          const isUnpublished =
            !isIdle(local) && !local.resume && lastKnownOwner !== self
          const isBehind = result.version > lastKnownVersion
          if (!incoming && isBehind && isUnpublished) {
            yield* call(publishPlaybackState)
          } else if (incoming || isBehind) {
            const remote = yield* call(backend.getPlaybackState, {
              sdk,
              userId
            })
            if (
              remote &&
              remote.version === result.version &&
              remote.device_id === result.owner &&
              userId === (yield* call(getSyncUserId))
            ) {
              yield* call(applyRemotePlaybackState, remote, incoming)
            }
          }
          if (
            c?.status === 'starting' &&
            c.destination === self &&
            result.owner === self &&
            result.version === c.version + 1 &&
            handled !== c.id
          ) {
            handled = c.id
            receipt = { ack: c.id, status: 'blocked' }
            receipt = yield* startDestination(
              c,
              userId,
              started + c.expires - result.now,
              lastContact > 0 && started - lastContact < 8000
            )
            wait = 0
          }
          lastContact = Date.now()
          if (
            c &&
            c.target === self &&
            c.status === 'pending' &&
            c.id !== handled &&
            c.expires - result.now > Date.now() - started &&
            c.version === result.version &&
            result.owner === self
          ) {
            handled = c.id
            receipt = { ack: c.id, status: 'blocked' }
            receipt = yield* call(executeCommand, c, userId)
            wait = 0
          }
        }
      }
    } catch {
      lastContact = 0
      const control = (yield* select(getPlayback)).control
      if (control && outgoing)
        yield* put(
          playbackActions.setControl({
            ...control,
            message: 'Device busy or unreachable. Try again.'
          })
        )
      if (control && Date.now() - control.received > 15000)
        yield* put(playbackActions.setControl(undefined))
      wait = outgoing || receipt ? 1000 : 15000
    }
    const event = yield* race({
      request: take(requests),
      wake: take(wakes),
      tick: delay(wait)
    })
    request = event.request as Request | undefined
  }
}
