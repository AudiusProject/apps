import {
  boundedScrollY,
  compactFadeProgress,
  nextHiddenProgress
} from './chromeProgress'

describe('scroll-linked chrome', () => {
  it('tracks fractional drags, pauses and direction changes without a threshold', () => {
    let hidden = 0
    for (let i = 0; i < 28; i++) {
      hidden = nextHiddenProgress(hidden, 56 + i / 2, 56 + (i + 1) / 2, 56)
      expect(hidden).toBeCloseTo((i + 1) / 112)
    }
    expect(nextHiddenProgress(hidden, 70, 70, 56)).toBeCloseTo(0.25)
    expect(nextHiddenProgress(hidden, 70, 63, 56)).toBeCloseTo(0.125)
    expect(nextHiddenProgress(0, 0, 70, 56)).toBeCloseTo(hidden)
  })

  it('clamps flings, ignores bottom bounce and expands at the top', () => {
    expect(nextHiddenProgress(0, 0, 500, 56)).toBe(1)
    const bottom = boundedScrollY(540, 900, 400)
    expect(bottom).toBe(500)
    expect(nextHiddenProgress(1, bottom, 500, 56)).toBe(1)
    expect(nextHiddenProgress(1, 500, 0, 56)).toBe(0)
    expect(nextHiddenProgress(0.5, 57, 56, 56)).toBeCloseTo(0.5 - 1 / 56)
    expect(nextHiddenProgress(0, -80, 0, 56)).toBe(0)
    expect(boundedScrollY(80, 100, 400)).toBe(0)
  })

  it('fades the compact controls continuously in both directions', () => {
    expect(
      [50, 80, 87, 94, 101, 108, 120, 94].map((y) =>
        compactFadeProgress(y, 100)
      )
    ).toEqual([0, 0, 0.25, 0.5, 0.75, 1, 1, 0.5])
  })
})
