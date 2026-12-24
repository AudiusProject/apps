import { describe, it, expect } from 'vitest'

import { AUTOPLAY_LOOKAHEAD, shouldQueueAutoplay } from './autoplay'
import { getStationQueueSource } from './station'
import { QueueSource, RepeatMode } from './types'

const base = {
  index: 0,
  length: 20,
  shuffle: false,
  repeatMode: RepeatMode.OFF,
  source: 'trending-week',
  skip: false,
  ignoreSkip: false
}

const check = (overrides: Partial<typeof base>) =>
  shouldQueueAutoplay({ ...base, ...overrides })

describe('shouldQueueAutoplay', () => {
  it('waits while plenty of tracks are left', () => {
    expect(check({ index: 20 - AUTOPLAY_LOOKAHEAD - 1 })).toBe(false)
  })

  it('loads more once few enough tracks are left', () => {
    expect(check({ index: 20 - AUTOPLAY_LOOKAHEAD })).toBe(true)
    expect(check({ index: 19 })).toBe(true)
  })

  it('loads more right away for a short queue', () => {
    expect(check({ index: 0, length: 3 })).toBe(true)
  })

  it('does nothing before playback starts', () => {
    expect(check({ index: -1, length: 0 })).toBe(false)
  })

  it('does nothing while shuffling', () => {
    expect(check({ index: 19, shuffle: true })).toBe(false)
  })

  it('does nothing while repeating the queue', () => {
    expect(check({ index: 19, repeatMode: RepeatMode.ALL })).toBe(false)
  })

  it('only loads more on repeat-one when the listener skips', () => {
    const single = { index: 19, repeatMode: RepeatMode.SINGLE }
    expect(check(single)).toBe(false)
    expect(check({ ...single, skip: true })).toBe(true)
    expect(check({ ...single, ignoreSkip: true })).toBe(true)
  })

  it('leaves a lone track from a track page alone', () => {
    expect(check({ length: 1, source: QueueSource.TRACK_TRACKS })).toBe(false)
  })

  it('keeps a station going while shuffling or repeating', () => {
    const station = { index: 19, source: getStationQueueSource([1]) }
    expect(check({ ...station, shuffle: true })).toBe(true)
    expect(check({ ...station, repeatMode: RepeatMode.ALL })).toBe(true)
    expect(check({ ...station, repeatMode: RepeatMode.SINGLE })).toBe(true)
  })

  it('waits while a station has plenty of tracks left', () => {
    expect(check({ index: 0, source: getStationQueueSource([1]) })).toBe(false)
  })
})
