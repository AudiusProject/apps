import type { PlaybackStartStatus } from './waitForPlaybackToStart'
import { waitForPlaybackToStart } from './waitForPlaybackToStart'

const makeClock = () => {
  let time = 0
  return {
    now: () => time,
    sleep: async (ms: number) => {
      time += ms
    }
  }
}

const statuses = (...list: PlaybackStartStatus[]) => {
  let i = 0
  return async () => list[Math.min(i++, list.length - 1)]
}

describe('waitForPlaybackToStart', () => {
  it('resolves true once playback starts', async () => {
    const clock = makeClock()
    const started = await waitForPlaybackToStart({
      getStatus: statuses('waiting', 'waiting', 'playing'),
      shouldStop: () => false,
      ...clock
    })
    expect(started).toBe(true)
  })

  it('resolves false when the player stops or fails', async () => {
    const clock = makeClock()
    const started = await waitForPlaybackToStart({
      getStatus: statuses('waiting', 'stopped'),
      shouldStop: () => false,
      ...clock
    })
    expect(started).toBe(false)
  })

  it('stops waiting as soon as the caller moves on', async () => {
    const clock = makeClock()
    let moved = false
    const getStatus = jest.fn(async (): Promise<PlaybackStartStatus> => {
      moved = true
      return 'waiting'
    })
    const started = await waitForPlaybackToStart({
      getStatus,
      shouldStop: () => moved,
      ...clock
    })
    expect(started).toBe(false)
    expect(getStatus).toHaveBeenCalledTimes(1)
  })

  it('gives up after the timeout', async () => {
    const clock = makeClock()
    const started = await waitForPlaybackToStart({
      getStatus: statuses('waiting'),
      shouldStop: () => false,
      timeoutMs: 1000,
      ...clock
    })
    expect(started).toBe(false)
    expect(clock.now()).toBeGreaterThanOrEqual(1000)
  })
})
