import { describe, expect, it } from 'vitest'

import {
  formatFavoriteMomentOthers,
  getCurrentFavoriteMoment,
  getFavoriteMomentDuringComment,
  isBigFavoriteMoment
} from './favoriteMoments'

const moments = [
  { trackTimestampS: 10, count: 1 },
  { trackTimestampS: 18, count: 5 }
]

describe('getCurrentFavoriteMoment', () => {
  it('starts at the moment and lasts four seconds', () => {
    expect(getCurrentFavoriteMoment(moments, 9.9)).toBeUndefined()
    expect(getCurrentFavoriteMoment(moments, 10)).toBe(moments[0])
    expect(getCurrentFavoriteMoment(moments, 13.9)).toBe(moments[0])
    expect(getCurrentFavoriteMoment(moments, 14)).toBeUndefined()
    expect(getCurrentFavoriteMoment(moments, 18.2)).toBe(moments[1])
  })

  it('is undefined with no moments', () => {
    expect(getCurrentFavoriteMoment([], 10)).toBeUndefined()
  })
})

describe('getFavoriteMomentDuringComment', () => {
  it('finds a moment that passes while the comment shows', () => {
    expect(getFavoriteMomentDuringComment(moments, 17, 16)).toBeUndefined()
    expect(getFavoriteMomentDuringComment(moments, 18, 16)).toBe(moments[1])
    expect(getFavoriteMomentDuringComment(moments, 21, 16)).toBe(moments[1])
  })

  it('keeps a moment that was still showing when the comment arrived', () => {
    expect(getFavoriteMomentDuringComment(moments, 13, 13)).toBe(moments[0])
    expect(getFavoriteMomentDuringComment(moments, 14, 14)).toBeUndefined()
  })
})

describe('isBigFavoriteMoment', () => {
  it('is big from four people', () => {
    expect(isBigFavoriteMoment({ trackTimestampS: 0, count: 3 })).toBe(false)
    expect(isBigFavoriteMoment({ trackTimestampS: 0, count: 4 })).toBe(true)
  })
})

describe('formatFavoriteMomentOthers', () => {
  it('counts everyone but the person named', () => {
    expect(formatFavoriteMomentOthers(1)).toBe('')
    expect(formatFavoriteMomentOthers(2)).toBe('and 1 other')
    expect(formatFavoriteMomentOthers(12)).toBe('and 11 others')
  })
})
