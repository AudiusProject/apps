import { describe, it, expect } from 'vitest'

import playbackReducer, { actions, initialState } from './slice'
import {
  PLAYBACK_SNAPSHOT_VERSION,
  REMOTE_PLAYING_STALE_MS,
  SNAPSHOT_QUEUE_AHEAD,
  SNAPSHOT_QUEUE_BEHIND,
  fromPlaybackSnapshot,
  getResumePlayingOn,
  getResumeSeconds,
  toPlaybackSnapshot
} from './snapshot'
import type { PlaybackState, PlaybackTrack } from './types'
import { PlayerBehavior, RepeatMode } from './types'

const track = (
  id: number,
  extra: Partial<PlaybackTrack> = {}
): PlaybackTrack => ({
  trackId: id,
  source: 'COLLECTION_TRACKS',
  ...extra
})

const playing = (tracks: PlaybackTrack[], startIndex: number): PlaybackState =>
  playbackReducer(
    playbackReducer(initialState, actions.playFrom({ tracks, startIndex })),
    actions.playSucceeded({
      trackId: tracks[startIndex].trackId,
      index: startIndex
    })
  )

const overTheWire = (state: PlaybackState, seconds: number) =>
  JSON.parse(JSON.stringify(toPlaybackSnapshot(state, seconds)))

describe('playback snapshot', () => {
  it('publishes nothing for an empty queue', () => {
    expect(toPlaybackSnapshot(initialState, 0)).toBeNull()
  })

  it('round-trips queue, index, position and modes', () => {
    const tracks = [
      track(1),
      track(2, {
        collectionId: 77,
        playerBehavior: PlayerBehavior.PREVIEW_OR_FULL
      }),
      track(3)
    ]
    let state = playing(tracks, 1)
    state = playbackReducer(state, actions.setRepeat({ mode: RepeatMode.ALL }))
    state = playbackReducer(state, actions.setPlaybackRate({ rate: '1.5x' }))

    const wire = overTheWire(state, 42.5)
    expect(wire.v).toBe(PLAYBACK_SNAPSHOT_VERSION)
    expect(wire.is_playing).toBe(true)
    expect(wire.position_ms).toBe(42500)
    expect(typeof wire.queue[0].track_id).toBe('string')

    expect(fromPlaybackSnapshot(wire)).toEqual({
      queue: tracks,
      index: 1,
      repeat: RepeatMode.ALL,
      shuffle: false,
      shuffleOriginalQueue: [],
      shuffleOriginalIndices: [],
      playbackRate: '1.5x',
      seconds: 42.5,
      isPlaying: true
    })
  })

  it('carries shuffle so the other device can un-shuffle to the same order', () => {
    const tracks = [track(1), track(2), track(3), track(4), track(5)]
    const shuffled = playbackReducer(
      playing(tracks, 2),
      actions.setShuffle({ enable: true })
    )
    const payload = fromPlaybackSnapshot(overTheWire(shuffled, 0))!
    expect(payload.shuffle).toBe(true)
    expect(payload.queue).toEqual(shuffled.queue)
    expect(payload.shuffleOriginalQueue).toEqual(tracks)

    const restored = playbackReducer(initialState, actions.hydrate(payload))
    const unshuffled = playbackReducer(
      restored,
      actions.setShuffle({ enable: false })
    )
    expect(unshuffled.queue).toEqual(tracks)
    expect(unshuffled.queue[unshuffled.index]).toEqual(track(3))
  })

  it('windows a huge queue around the current track', () => {
    const tracks = Array.from({ length: 1000 }, (_, i) => track(i + 1))
    const wire = overTheWire(playing(tracks, 500), 0)
    expect(wire.queue).toHaveLength(
      SNAPSHOT_QUEUE_BEHIND + 1 + SNAPSHOT_QUEUE_AHEAD
    )
    const payload = fromPlaybackSnapshot(wire)!
    expect(payload.queue[payload.index]).toEqual(track(501))
    expect(payload.queue[0]).toEqual(track(501 - SNAPSHOT_QUEUE_BEHIND))
  })

  it('sanitizes position', () => {
    const state = playing([track(1)], 0)
    expect(toPlaybackSnapshot(state, NaN)!.position_ms).toBe(0)
    expect(toPlaybackSnapshot(state, -3)!.position_ms).toBe(0)
  })

  it('rejects anything malformed rather than guessing', () => {
    const good = overTheWire(playing([track(1), track(2)], 0), 10)
    expect(fromPlaybackSnapshot(good)).not.toBeNull()

    expect(fromPlaybackSnapshot(null)).toBeNull()
    expect(fromPlaybackSnapshot('nope')).toBeNull()
    expect(fromPlaybackSnapshot({})).toBeNull()
    expect(fromPlaybackSnapshot({ ...good, v: 999 })).toBeNull()
    expect(fromPlaybackSnapshot({ ...good, queue: [] })).toBeNull()
    expect(fromPlaybackSnapshot({ ...good, index: 2 })).toBeNull()
    expect(fromPlaybackSnapshot({ ...good, index: -1 })).toBeNull()
    expect(fromPlaybackSnapshot({ ...good, index: 0.5 })).toBeNull()
    expect(
      fromPlaybackSnapshot({
        ...good,
        queue: [good.queue[0], { track_id: 'not-a-hash-id!', source: 'x' }]
      })
    ).toBeNull()
  })

  it('falls back to safe defaults for unknown optional fields', () => {
    const good = overTheWire(playing([track(1), track(2)], 0), 10)
    const payload = fromPlaybackSnapshot({
      ...good,
      repeat: 'SIDEWAYS',
      shuffle: true,
      shuffle_original_indices: [0, 0],
      playback_rate: '9x',
      position_ms: 'soon'
    })!
    expect(payload.repeat).toBe(RepeatMode.OFF)
    expect(payload.shuffle).toBe(true)
    expect(payload.shuffleOriginalQueue).toEqual([])
    expect(payload.shuffleOriginalIndices).toEqual([])
    expect(payload.playbackRate).toBeUndefined()
    expect(payload.seconds).toBe(0)
  })
})

describe('playback hydrate / resume', () => {
  const payload = fromPlaybackSnapshot(
    overTheWire(playing([track(1), track(2), track(3)], 1), 30)
  )!

  it('cues the track up paused without starting a play cycle', () => {
    const next = playbackReducer(initialState, actions.hydrate(payload))
    expect(next.queue).toHaveLength(3)
    expect(next.index).toBe(1)
    expect(next.playingTrackId).toBe(2)
    expect(next.playingIndex).toBe(1)
    expect(next.playing).toBe(false)
    expect(next.counter).toBe(initialState.counter)
    expect(next.resume).toEqual({
      trackId: 2,
      seconds: 30,
      playingOn: null,
      asOf: 0
    })
  })

  it('ignores a payload whose index points nowhere', () => {
    const next = playbackReducer(
      initialState,
      actions.hydrate({ ...payload, index: 7 })
    )
    expect(next).toEqual(initialState)
  })

  it('keeps resume through things that do not change what is cued up', () => {
    let state = playbackReducer(initialState, actions.hydrate(payload))
    state = playbackReducer(state, actions.setRepeat({ mode: RepeatMode.ALL }))
    state = playbackReducer(state, actions.play({}))
    state = playbackReducer(state, actions.setIndex({ index: 1 }))
    state = playbackReducer(state, actions.set({ trackId: 2, index: 1 }))
    expect(state.resume).toEqual({
      trackId: 2,
      seconds: 30,
      playingOn: null,
      asOf: 0
    })
  })

  it('scrubbing before pressing play moves the resume point', () => {
    let state = playbackReducer(initialState, actions.hydrate(payload))
    state = playbackReducer(state, actions.seekTo({ seconds: 95 }))
    expect(state.resume).toEqual({
      trackId: 2,
      seconds: 95,
      playingOn: null,
      asOf: 0
    })
  })

  it.each([
    ['playback starting', actions.playSucceeded({ trackId: 2, index: 1 })],
    ['skipping', actions.next({ skip: true })],
    ['going back', actions.previous()],
    ['picking another queue entry', actions.playTrackAt({ index: 2 })],
    [
      'playing something new',
      actions.playFrom({ tracks: [track(9)], startIndex: 0 })
    ],
    ['the player moving to another track', actions.setIndex({ index: 2 })],
    ['stopping', actions.stop({})]
  ])('drops resume on %s', (_name, action) => {
    const hydrated = playbackReducer(initialState, actions.hydrate(payload))
    expect(playbackReducer(hydrated, action as any).resume).toBeNull()
  })

  it('a newer hydrate replaces a pending one', () => {
    const first = playbackReducer(initialState, actions.hydrate(payload))
    const second = playbackReducer(
      first,
      actions.hydrate({ ...payload, index: 2, seconds: 5 })
    )
    expect(second.resume).toEqual({
      trackId: 3,
      seconds: 5,
      playingOn: null,
      asOf: 0
    })
  })

  it('follows a device that is still playing until it goes quiet', () => {
    const phone = { name: 'iPhone', type: 'ios' }
    const state = playbackReducer(
      initialState,
      actions.hydrate({ ...payload, playingOn: phone, asOf: 1_000_000 })
    )
    const resume = state.resume!
    expect(getResumePlayingOn(resume, 1_000_000 + 10_000)).toEqual(phone)
    expect(getResumeSeconds(resume, 1_000_000 + 10_000)).toBe(40)
    expect(
      getResumePlayingOn(resume, 1_000_000 + REMOTE_PLAYING_STALE_MS)
    ).toBeNull()
    expect(getResumeSeconds(resume, 1_000_000 + 10 * 60 * 1000)).toBe(
      30 + REMOTE_PLAYING_STALE_MS / 1000
    )
  })

  it('stops following the other device once this one scrubs', () => {
    let state = playbackReducer(
      initialState,
      actions.hydrate({
        ...payload,
        playingOn: { name: 'iPhone', type: 'ios' },
        asOf: 1_000_000
      })
    )
    state = playbackReducer(state, actions.seekTo({ seconds: 95 }))
    expect(getResumePlayingOn(state.resume, 1_000_000)).toBeNull()
    expect(getResumeSeconds(state.resume!, 1_000_000 + 10_000)).toBe(95)
  })
})

it('retains typed and legacy station sources over handoff', () => {
  const tracks = [
    track(1, { source: 'STATION_TRACKS:1,artist:42' }),
    track(2, { source: 'STATION_TRACKS:2' })
  ]
  expect(
    fromPlaybackSnapshot(overTheWire(playing(tracks, 0), 0))?.queue
  ).toEqual(tracks)
})
