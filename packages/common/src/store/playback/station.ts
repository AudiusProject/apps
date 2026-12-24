import type { ID } from '../../models'

import type { PlaybackTrack } from './types'

const STATION_QUEUE_SOURCE = 'STATION_TRACKS'

export const getStationQueueSource = (seedTrackIds: ID[]) =>
  `${STATION_QUEUE_SOURCE}:${seedTrackIds.join(',')}`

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
