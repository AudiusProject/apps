import { expect, it } from 'vitest'

import { decodeCommand, DeviceCommand } from './control'
import reducer, { actions, initialState } from './slice'
import {
  fromPlaybackSnapshot,
  getResumeSeconds,
  toPlaybackSnapshot
} from './snapshot'
import { RepeatMode } from './types'

const queue = Array.from({ length: 400 }, (_, i) => ({
  trackId: i + 1,
  source: 'STATION_TRACKS:17,42'
}))
const state = {
  ...initialState,
  queue,
  index: 150,
  repeat: RepeatMode.ALL,
  shuffle: true,
  shuffleOriginalIndices: queue.map((_, i) => 399 - i),
  playbackRate: '1.5x' as const
}
const command = (action: string, payload: unknown): DeviceCommand => ({
  id: '1',
  action,
  payload,
  version: 2,
  status: 'pending',
  expires: 123,
  target: 'A',
  from: 'B'
})

it('retains the complete queue and permutation only on an explicit handoff', () => {
  expect(toPlaybackSnapshot(state, 15)?.queue).toHaveLength(251)
  const full = fromPlaybackSnapshot(toPlaybackSnapshot(state, 15, true))
  expect(full).toMatchObject({
    seconds: 15,
    index: 150,
    queue,
    shuffleOriginalQueue: [...queue].reverse(),
    repeat: RepeatMode.ALL,
    playbackRate: '1.5x'
  })
})

it('translates a trimmed window while protecting invisible tracks', () => {
  const remove = decodeCommand(
    command('removeFromQueue', { visibleIndex: 50, index: 51 }),
    state
  )!
  expect(reducer(state, remove).queue[151]).toEqual(queue[152])
  const reorder = decodeCommand(
    command('reorder', { visibleIndex: 50, orderedIndices: [1, 0] }),
    state
  )!
  expect(reducer(state, reorder).queue[100]).toEqual(queue[101])
  expect(
    decodeCommand(
      command('reorder', { visibleIndex: 50, orderedIndices: [1, 1] }),
      state
    )
  ).toBeNull()
  expect(decodeCommand(command('seekTo', { seconds: -1 }), state)).toBeNull()
  expect(decodeCommand(command('playFrom', {}), state)).toBeNull()
})

it('uses the actual speed for remote progress and forgets the cue at logout', () => {
  const payload = fromPlaybackSnapshot(toPlaybackSnapshot(state, 15, true))!
  const following = reducer(
    initialState,
    actions.hydrate({
      ...payload,
      rate: 1.5,
      asOf: 1000,
      playingOn: { name: 'Player', type: 'web' }
    })
  )
  expect(getResumeSeconds(following.resume!, 5000)).toBe(21)
  expect(reducer(following, { type: 'sign-out/signOut' })).toEqual(initialState)
})

it('passes station identity through hydrate and re-publish without interpreting the source', () => {
  const station = { id: 'opaque', future: { revision: 3 } }
  const tracks = [
    { trackId: 1, source: 'STATION_TRACKS:17,42', station },
    { trackId: 2, source: 'STATION_TRACKS:future:abc/42?mix=2' }
  ]
  const first = toPlaybackSnapshot(
    { ...initialState, queue: tracks, index: 0 },
    17,
    true
  )!
  const parsed = fromPlaybackSnapshot(JSON.parse(JSON.stringify(first)))!
  const next = reducer(initialState, actions.hydrate(parsed))
  expect(next.queue).toEqual(tracks)
  expect(toPlaybackSnapshot(next, 17, true)?.queue).toEqual(first.queue)
  expect(first.queue[1]).not.toHaveProperty('station')
})
