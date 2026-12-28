import type { ID } from '../../models'

import type { PlaybackTrack } from './types'

const STATION_QUEUE_SOURCE = 'STATION_TRACKS'

export type StationSeed = { kind: 'artist' | 'track'; id: ID }

// Older refill parsers discard non-numeric comma-separated entries.
export const getStationSeed = (source: string | null): StationSeed | null => {
  const match = source?.match(
    /^STATION_TRACKS:[1-9]\d*(?:,[1-9]\d*)*,(artist|track):([1-9]\d*)$/
  )
  if (!match || !Number.isSafeInteger(Number(match[2]))) return null
  return {
    kind: match[1] === 'artist' ? 'artist' : 'track',
    id: Number(match[2])
  }
}

export const getStationQueueSource = (seedTrackIds: ID[], seed?: StationSeed) =>
  `${STATION_QUEUE_SOURCE}:${seedTrackIds.join(',')}` +
  (seed ? `,${seed.kind}:${seed.id}` : '')

export const getStationSeedTrackIds = (
  source: string | null | undefined
): ID[] => {
  const prefix = `${STATION_QUEUE_SOURCE}:`
  if (!source?.startsWith(prefix)) return []
  return source
    .slice(prefix.length)
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
}

export const isStationQueueSource = (source: string | null | undefined) =>
  getStationSeedTrackIds(source).length > 0

export const findStationQueueSource = (
  queue: PlaybackTrack[],
  index: number
): string | null => {
  for (let i = Math.min(index, queue.length - 1); i >= 0; i--) {
    if (isStationQueueSource(queue[i].source)) return queue[i].source
  }
  return null
}

export const interleaveTracks = <T>(lists: T[][]): T[] => {
  const longest = Math.max(0, ...lists.map((list) => list.length))
  return Array.from({ length: longest }, (_, i) =>
    lists.filter((list) => i < list.length).map((list) => list[i])
  ).flat()
}
