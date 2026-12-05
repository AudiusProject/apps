import { HashId, Id } from '@audius/sdk'

import { FeedTab } from '../../models'

import type { HydratePayload } from './slice'
import {
  PlaybackRate,
  PlaybackState,
  PlaybackTrack,
  PlayerBehavior,
  RepeatMode,
  playbackRateValueMap
} from './types'

/**
 * Wire format for cross-device playback sync: what one device publishes to
 * `/v1/users/:id/playback-state` and another restores from. The server treats
 * it as an opaque JSON object, so this file is the contract between clients.
 * Bump `v` for incompatible changes; readers ignore versions they don't know.
 */
export const PLAYBACK_SNAPSHOT_VERSION = 1

/** Queue entries kept behind / ahead of the current track when publishing. */
export const SNAPSHOT_QUEUE_BEHIND = 50
export const SNAPSHOT_QUEUE_AHEAD = 200

export type PlaybackSnapshotTrack = {
  track_id: string
  source: string
  collection_id?: string
  feed_type?: string
  player_behavior?: string
}

export type PlaybackSnapshot = {
  v: number
  queue: PlaybackSnapshotTrack[]
  index: number
  position_ms: number
  is_playing: boolean
  repeat: RepeatMode
  shuffle: boolean
  /**
   * `queue[i]` sat at `shuffle_original_indices[i]` before shuffling. Only
   * sent when the whole queue fit in the snapshot; without it the receiver
   * keeps the shuffled order if shuffle is later turned off.
   */
  shuffle_original_indices?: number[]
  playback_rate: PlaybackRate
}

export type PlaybackDeviceType = 'web' | 'desktop' | 'ios' | 'android' | 'other'

/** Server envelope around a snapshot. */
export type RemotePlaybackState = {
  device_id: string
  device_name: string | null
  device_type: PlaybackDeviceType | null
  state: unknown
  version: number
  updated_at: string
}

const toSnapshotTrack = (track: PlaybackTrack): PlaybackSnapshotTrack => ({
  track_id: Id.parse(track.trackId),
  source: track.source,
  ...(track.collectionId
    ? { collection_id: Id.parse(track.collectionId) }
    : {}),
  ...(track.feedType ? { feed_type: track.feedType } : {}),
  ...(track.playerBehavior ? { player_behavior: track.playerBehavior } : {})
})

const isPermutation = (
  indices: unknown,
  length: number
): indices is number[] => {
  if (!Array.isArray(indices) || indices.length !== length) return false
  const seen = new Array<boolean>(length).fill(false)
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= length || seen[i]) return false
    seen[i] = true
  }
  return true
}

/**
 * Builds the snapshot to publish, or null when there is nothing worth
 * publishing (empty queue / no current track).
 */
export const toPlaybackSnapshot = (
  state: PlaybackState,
  positionSeconds: number
): PlaybackSnapshot | null => {
  const { queue, index } = state
  if (index < 0 || index >= queue.length) return null

  const start = Math.max(0, index - SNAPSHOT_QUEUE_BEHIND)
  const end = Math.min(queue.length, index + 1 + SNAPSHOT_QUEUE_AHEAD)
  const isWholeQueue = start === 0 && end === queue.length

  let entries: PlaybackSnapshotTrack[]
  try {
    entries = queue.slice(start, end).map(toSnapshotTrack)
  } catch {
    // An id we can't encode (e.g. a local-only placeholder) - don't publish.
    return null
  }

  const position =
    Number.isFinite(positionSeconds) && positionSeconds > 0
      ? positionSeconds
      : 0

  return {
    v: PLAYBACK_SNAPSHOT_VERSION,
    queue: entries,
    index: index - start,
    position_ms: Math.round(position * 1000),
    is_playing: state.playing,
    repeat: state.repeat,
    shuffle: state.shuffle,
    ...(state.shuffle &&
    isWholeQueue &&
    isPermutation(state.shuffleOriginalIndices, queue.length)
      ? { shuffle_original_indices: state.shuffleOriginalIndices }
      : {}),
    playback_rate: state.playbackRate
  }
}

const fromSnapshotTrack = (raw: unknown): PlaybackTrack | null => {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Record<string, unknown>
  const trackId = HashId.safeParse(entry.track_id)
  if (!trackId.success) return null
  const collectionId = HashId.safeParse(entry.collection_id)
  return {
    trackId: trackId.data,
    source: typeof entry.source === 'string' ? entry.source : '',
    ...(collectionId.success ? { collectionId: collectionId.data } : {}),
    ...(Object.values(FeedTab).includes(entry.feed_type as FeedTab)
      ? { feedType: entry.feed_type as FeedTab }
      : {}),
    ...(Object.values(PlayerBehavior).includes(
      entry.player_behavior as PlayerBehavior
    )
      ? { playerBehavior: entry.player_behavior as PlayerBehavior }
      : {})
  }
}

/**
 * Validates a snapshot from the server and turns it into a `hydrate` payload.
 * Returns null for anything unusable: the data crossed a trust boundary (other
 * app versions, other clients), so nothing about its shape is assumed.
 */
export const fromPlaybackSnapshot = (raw: unknown): HydratePayload | null => {
  if (!raw || typeof raw !== 'object') return null
  const snapshot = raw as Partial<PlaybackSnapshot>
  if (snapshot.v !== PLAYBACK_SNAPSHOT_VERSION) return null
  if (!Array.isArray(snapshot.queue) || snapshot.queue.length === 0) return null

  const queue: PlaybackTrack[] = []
  for (const entry of snapshot.queue) {
    const track = fromSnapshotTrack(entry)
    // Dropping one entry would shift every index after it; reject instead.
    if (!track) return null
    queue.push(track)
  }

  const index = snapshot.index
  if (
    typeof index !== 'number' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= queue.length
  ) {
    return null
  }

  const shuffle = snapshot.shuffle === true
  let shuffleOriginalQueue: PlaybackTrack[] = []
  let shuffleOriginalIndices: number[] = []
  if (
    shuffle &&
    isPermutation(snapshot.shuffle_original_indices, queue.length)
  ) {
    shuffleOriginalIndices = snapshot.shuffle_original_indices
    shuffleOriginalQueue = new Array<PlaybackTrack>(queue.length)
    shuffleOriginalIndices.forEach((originalIndex, i) => {
      shuffleOriginalQueue[originalIndex] = queue[i]
    })
  }

  const positionMs =
    typeof snapshot.position_ms === 'number' &&
    Number.isFinite(snapshot.position_ms) &&
    snapshot.position_ms > 0
      ? snapshot.position_ms
      : 0

  return {
    queue,
    index,
    repeat: Object.values(RepeatMode).includes(snapshot.repeat as RepeatMode)
      ? (snapshot.repeat as RepeatMode)
      : RepeatMode.OFF,
    shuffle,
    shuffleOriginalQueue,
    shuffleOriginalIndices,
    ...(snapshot.playback_rate && snapshot.playback_rate in playbackRateValueMap
      ? { playbackRate: snapshot.playback_rate }
      : {}),
    seconds: positionMs / 1000
  }
}

export type PlaybackDeviceInfo = {
  name: string
  type: PlaybackDeviceType
}

let deviceInfoOverride: PlaybackDeviceInfo | null = null

/**
 * Lets a platform describe itself for "last played on ..." (native mobile
 * calls this at startup; web/desktop are derived from the user agent).
 */
export const setPlaybackDeviceInfo = (info: PlaybackDeviceInfo) => {
  deviceInfoOverride = info
}

export const getPlaybackDeviceInfoOverride = () => deviceInfoOverride
