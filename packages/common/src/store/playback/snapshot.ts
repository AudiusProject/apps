import { HashId, Id } from '@audius/sdk'

import { FeedTab } from '../../models'

import type { HydratePayload } from './slice'
import {
  PlaybackRate,
  PlaybackResume,
  PlaybackState,
  PlaybackTrack,
  PlayerBehavior,
  RepeatMode,
  playbackRateValueMap
} from './types'

export const PLAYBACK_SNAPSHOT_VERSION = 1

export const SNAPSHOT_QUEUE_BEHIND = 50
export const SNAPSHOT_QUEUE_AHEAD = 200

export type PlaybackSnapshotTrack = {
  // Optional station identity is opaque to transport. The source string
  // remains authoritative for legacy station refill.
  station?: unknown
  track_id: string
  source: string
  collection_id?: string
  feed_type?: string
  player_behavior?: string
}

export type PlaybackSnapshot = {
  speed?: number
  v: number
  queue: PlaybackSnapshotTrack[]
  index: number
  position_ms: number
  is_playing: boolean
  repeat: RepeatMode
  shuffle: boolean
  shuffle_original_indices?: number[]
  playback_rate: PlaybackRate
}

export type PlaybackDeviceType = 'web' | 'desktop' | 'ios' | 'android' | 'other'

export type RemotePlaybackState = {
  device_id: string
  device_name: string | null
  device_type: string | null
  state: unknown
  version: number
  updated_at: string
}

const toSnapshotTrack = (track: PlaybackTrack): PlaybackSnapshotTrack => ({
  track_id: Id.parse(track.trackId),
  source: track.source,
  ...(track.station != null ? { station: track.station } : {}),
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

export const toPlaybackSnapshot = (
  state: PlaybackState,
  positionSeconds: number,
  fullQueue = false
): PlaybackSnapshot | null => {
  const { queue, index } = state
  if (index < 0 || index >= queue.length) return null

  const start = fullQueue ? 0 : Math.max(0, index - SNAPSHOT_QUEUE_BEHIND)
  const end = fullQueue
    ? queue.length
    : Math.min(queue.length, index + 1 + SNAPSHOT_QUEUE_AHEAD)
  const isWholeQueue = start === 0 && end === queue.length

  let entries: PlaybackSnapshotTrack[]
  try {
    entries = queue.slice(start, end).map(toSnapshotTrack)
  } catch {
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
    ...(entry.station != null ? { station: entry.station } : {}),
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

export type ParsedPlaybackSnapshot = HydratePayload & { isPlaying: boolean }

export const fromPlaybackSnapshot = (
  raw: unknown
): ParsedPlaybackSnapshot | null => {
  if (!raw || typeof raw !== 'object') return null
  const snapshot = raw as Partial<PlaybackSnapshot>
  if (snapshot.v !== PLAYBACK_SNAPSHOT_VERSION) return null
  if (!Array.isArray(snapshot.queue) || snapshot.queue.length === 0) return null

  const queue: PlaybackTrack[] = []
  for (const entry of snapshot.queue) {
    const track = fromSnapshotTrack(entry)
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
    seconds: positionMs / 1000,
    isPlaying: snapshot.is_playing === true
  }
}

export const REMOTE_PLAYING_STALE_MS = 75 * 1000

export const getResumePlayingOn = (
  resume: PlaybackResume | null,
  now: number
) =>
  resume?.playingOn && now - resume.asOf < REMOTE_PLAYING_STALE_MS
    ? resume.playingOn
    : null

export const getResumeSeconds = (resume: PlaybackResume, now: number) => {
  if (!resume.playingOn) return resume.seconds
  const elapsedMs = Math.min(
    Math.max(0, now - resume.asOf),
    REMOTE_PLAYING_STALE_MS
  )
  return resume.seconds + (elapsedMs / 1000) * (resume.rate ?? 1)
}

export type PlaybackDeviceInfo = {
  name: string
  type: PlaybackDeviceType
}

let deviceInfoOverride: PlaybackDeviceInfo | null = null

export const setPlaybackDeviceInfo = (info: PlaybackDeviceInfo) => {
  deviceInfoOverride = info
}

export const getPlaybackDeviceInfoOverride = () => deviceInfoOverride
