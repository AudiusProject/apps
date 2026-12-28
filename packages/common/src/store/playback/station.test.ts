import { describe, it, expect } from 'vitest'

import {
  findStationQueueSource,
  getStationSeed,
  getStationQueueSource,
  getStationSeedTrackIds,
  interleaveTracks,
  isStationQueueSource
} from './station'

const entry = (trackId: number, source: string) => ({ trackId, source })

describe('station queue source', () => {
  it('round-trips its seed tracks', () => {
    expect(getStationSeedTrackIds(getStationQueueSource([7]))).toEqual([7])
    expect(getStationSeedTrackIds(getStationQueueSource([7, 8, 9]))).toEqual([
      7, 8, 9
    ])
  })

  it('ignores other and malformed sources', () => {
    expect(isStationQueueSource('RECOMMENDED_TRACKS')).toBe(false)
    expect(isStationQueueSource(getStationQueueSource([]))).toBe(false)
    expect(isStationQueueSource('STATION_TRACKS:abc')).toBe(false)
    expect(isStationQueueSource(null)).toBe(false)
    expect(isStationQueueSource(undefined)).toBe(false)
  })
})

describe('findStationQueueSource', () => {
  const station = getStationQueueSource([1])

  it('keeps the station going through a track the listener added', () => {
    const queue = [
      entry(1, station),
      entry(2, 'RECOMMENDED_TRACKS'),
      entry(3, station)
    ]
    expect(findStationQueueSource(queue, 1)).toBe(station)
  })

  it('ignores a station further down the queue', () => {
    const queue = [entry(2, 'PROFILE_TRACKS'), entry(1, station)]
    expect(findStationQueueSource(queue, 0)).toBeNull()
  })

  it('handles an empty queue', () => {
    expect(findStationQueueSource([], -1)).toBeNull()
  })
})

describe('interleaveTracks', () => {
  it('takes from each list in turn', () => {
    expect(interleaveTracks([[1, 4, 6], [2], [3, 5]])).toEqual([
      1, 2, 3, 4, 5, 6
    ])
  })

  it('handles no lists', () => {
    expect(interleaveTracks([])).toEqual([])
  })
})

it('retains the canonical artist through refills and edits even with one seed', () => {
  const artist = { kind: 'artist', id: 9 } as const
  const source = getStationQueueSource([7], artist)
  const queue = [
    entry(7, source),
    entry(4, 'manual'),
    entry(8, source),
    entry(10, source)
  ]
  for (const i of [0, 1, 2, 3]) {
    const current = findStationQueueSource(queue, i)
    expect(getStationSeed(current)).toEqual(artist)
    expect(getStationSeedTrackIds(current)).toEqual([7])
  }
  expect(getStationSeed('STATION_TRACKS:7')).toBeNull()
  expect(
    getStationSeed(findStationQueueSource([entry(4, 'profile')], 0))
  ).toBeNull()
  expect(
    getStationSeed(getStationQueueSource([7], { kind: 'track', id: 7 }))
  ).toEqual({ kind: 'track', id: 7 })
})
