import { describe, expect, it } from 'vitest'

import type { CommonState } from '../commonStore'

import { getFavoriteTimestamp } from './getFavoriteTimestamp'

const stateWith = (playingTrackId: number | null, previewing = false) =>
  ({ playback: { playingTrackId, previewing } }) as unknown as CommonState

describe('getFavoriteTimestamp', () => {
  it('floors the position of the playing track', () => {
    expect(getFavoriteTimestamp(stateWith(1), 1, 83.9)).toBe(83)
  })

  it('is undefined for a track that is not in the player', () => {
    expect(getFavoriteTimestamp(stateWith(2), 1, 83)).toBeUndefined()
    expect(getFavoriteTimestamp(stateWith(null), 1, 83)).toBeUndefined()
  })

  it('is undefined for a preview', () => {
    expect(getFavoriteTimestamp(stateWith(1, true), 1, 12)).toBeUndefined()
  })

  it('is undefined before the track has started', () => {
    expect(getFavoriteTimestamp(stateWith(1), 1, 0)).toBeUndefined()
    expect(getFavoriteTimestamp(stateWith(1), 1, NaN)).toBeUndefined()
  })
})
