import {
  PlaybackConflictError,
  fromPlaybackSnapshot,
  initialPlaybackState,
  playbackActions,
  playbackReducer,
  setPlaybackDeviceInfo,
  toPlaybackSnapshot
} from '@audius/common/store'
import type { PlaybackState, PlaybackTrack } from '@audius/common/store'
import { runSaga, stdChannel } from '@redux-saga/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  IDLE_POLL_MS,
  TAKEOVER_GRACE_MS,
  applyRemotePlaybackState,
  describeUserAgent,
  markLocalPlay,
  publishPlaybackState,
  resetPlaybackSyncState,
  syncPlaybackStateFromServer,
  watchControl,
  watchRemotePlaybackState
} from './syncSagas'

const mockAccount = vi.hoisted(() => ({
  user: { user_id: 1 } as { user_id: number; isGuest?: boolean }
}))

vi.mock('redux-saga', () => vi.importActual('@redux-saga/core'))

vi.mock('@audius/common/api', () => ({
  // eslint-disable-next-line require-yield
  queryAccountUser: function* () {
    return mockAccount.user
  },
  selectIsGuestAccount: (user?: { isGuest?: boolean }) => !!user?.isGuest
}))

const track = (id: number): PlaybackTrack => ({ trackId: id, source: 'x' })

const playingState = (ids: number[], index: number): PlaybackState =>
  playbackReducer(
    playbackReducer(
      initialPlaybackState,
      playbackActions.playFrom({ tracks: ids.map(track), startIndex: index })
    ),
    playbackActions.playSucceeded({ trackId: ids[index], index })
  )

const pausedState = (ids: number[], index: number): PlaybackState =>
  playbackReducer(
    playingState(ids, index),
    playbackActions.setPlayingState({ playing: false })
  )

const remoteFrom = (
  state: PlaybackState,
  seconds: number,
  version: number,
  updatedAt = '2026-12-02T00:00:00Z'
) => ({
  device_id: 'other-device',
  device_name: 'iPhone',
  device_type: 'ios' as const,
  state: JSON.parse(JSON.stringify(toPlaybackSnapshot(state, seconds))),
  version,
  updated_at: updatedAt
})

const setup = ({
  playback = initialPlaybackState,
  remote = null as ReturnType<typeof remoteFrom> | null,
  position = 0,
  isNativeMobile = false,
  storage = {} as Record<string, string>
} = {}) => {
  let state = { playback }
  const channel = stdChannel()
  const pushes: ((state: any) => void)[] = []
  const audioPlayer = {
    getPosition: vi.fn(() => position),
    stop: vi.fn(),
    pause: vi.fn()
  }
  const backend = {
    getPlaybackState: vi.fn(async () => remote),
    putPlaybackState: vi.fn(async (_args: any) => ({ ...remote, version: 1 })),
    playbackControl: vi.fn(async (_args: any): Promise<any> => null)
  }
  const context = {
    audioPlayer,
    audiusBackendInstance: backend,
    audiusSdk: async () => ({
      chats: {
        addEventListener: (_: string, listener: (state: any) => void) => {
          pushes.push(listener)
        },
        removeEventListener: () => {}
      }
    }),
    queryClient: { getQueryData: () => undefined },
    isNativeMobile,
    isElectron: false,
    localStorage: {
      getItem: async (key: string) => storage[key] ?? null,
      setItem: async (key: string, value: string) => {
        storage[key] = value
      }
    }
  }
  const dispatched: any[] = []
  const start = (saga: () => Generator<any, any, any>) =>
    runSaga(
      {
        channel,
        dispatch: (action: any) => {
          dispatched.push(action)
          state = { playback: playbackReducer(state.playback, action) }
          channel.put(action)
        },
        getState: () => state,
        context
      },
      saga
    )
  const run = (saga: () => Generator<any, any, any>) => start(saga).toPromise()
  return {
    start,
    run,
    push: (remote: any) => pushes.forEach((listener) => listener(remote)),
    dispatched,
    backend,
    audioPlayer,
    storage,
    getPlayback: () => state.playback,
    setPlayback: (playback: PlaybackState) => {
      state = { playback }
    }
  }
}

const withVersionedServer = (
  t: ReturnType<typeof setup>,
  initial: any = null
) => {
  let row = initial
  t.backend.getPlaybackState.mockImplementation(async () => row)
  t.backend.putPlaybackState.mockImplementation(
    async ({ deviceId, expectedVersion, state }: any) => {
      if (row && row.version !== expectedVersion) {
        throw new PlaybackConflictError()
      }
      row = {
        device_id: deviceId,
        device_name: 'Test browser',
        device_type: 'web',
        state: JSON.parse(JSON.stringify(state)),
        version: (row?.version ?? 0) + 1,
        updated_at: new Date().toISOString()
      }
      return row
    }
  )
  return {
    row: () => row,
    write: (next: any) => {
      row = next
    }
  }
}

beforeEach(() => {
  mockAccount.user = { user_id: 1 }
  resetPlaybackSyncState()
  setPlaybackDeviceInfo({ type: 'web', name: 'Test browser' })
  vi.useRealTimers()
})

describe('syncPlaybackStateFromServer', () => {
  it('restores what another device was playing, cued up and paused', async () => {
    const remote = remoteFrom(playingState([10, 20, 30], 1), 64, 5)
    const t = setup({ remote })
    await t.run(syncPlaybackStateFromServer)

    const playback = t.getPlayback()
    expect(playback.queue.map((q) => q.trackId)).toEqual([10, 20, 30])
    expect(playback.index).toBe(1)
    expect(playback.playing).toBe(false)
    expect(playback.resume).toMatchObject({
      trackId: 20,
      seconds: 64,
      playingOn: null,
      asOf: Date.parse('2026-12-02T00:00:00Z')
    })
  })

  it('does nothing for a guest account', async () => {
    mockAccount.user = { user_id: 1, isGuest: true }
    const t = setup({ remote: remoteFrom(playingState([10], 0), 1, 5) })
    await t.run(syncPlaybackStateFromServer)
    await t.run(publishPlaybackState)
    expect(t.backend.getPlaybackState).not.toHaveBeenCalled()
    expect(t.backend.putPlaybackState).not.toHaveBeenCalled()
  })

  it('never interrupts local playback', async () => {
    const local = playingState([1, 2], 0)
    const t = setup({
      playback: local,
      remote: remoteFrom(playingState([10], 0), 1, 5)
    })
    await t.run(syncPlaybackStateFromServer)
    expect(t.backend.getPlaybackState).not.toHaveBeenCalled()
    expect(t.getPlayback()).toEqual(local)
  })

  it('backs off if the user hits play while the request is in flight', async () => {
    const remote = remoteFrom(playingState([10], 0), 1, 5)
    const t = setup({ remote })
    const local = playingState([1, 2], 0)
    t.backend.getPlaybackState.mockImplementation(async () => {
      t.setPlayback(local)
      return remote
    })
    await t.run(syncPlaybackStateFromServer)
    expect(t.getPlayback()).toEqual(local)
  })

  it('replaces a paused local queue with a newer one from elsewhere and unloads the old track', async () => {
    const t = setup({
      playback: pausedState([1, 2], 0),
      remote: remoteFrom(playingState([10, 20], 1), 12, 5)
    })
    await t.run(syncPlaybackStateFromServer)
    expect(t.audioPlayer.stop).toHaveBeenCalled()
    expect(t.getPlayback().resume).toMatchObject({ trackId: 20, seconds: 12 })
  })

  it('ignores a snapshot it cannot read', async () => {
    const remote = {
      ...remoteFrom(playingState([10], 0), 1, 5),
      state: { v: 99 }
    }
    const t = setup({ remote })
    await t.run(syncPlaybackStateFromServer)
    expect(t.getPlayback()).toEqual(initialPlaybackState)
  })

  it('survives the server being unreachable', async () => {
    const t = setup()
    t.backend.getPlaybackState.mockRejectedValue(new Error('offline'))
    await expect(t.run(syncPlaybackStateFromServer)).resolves.not.toThrow()
    expect(t.getPlayback()).toEqual(initialPlaybackState)
  })
})

describe('applyRemotePlaybackState', () => {
  const justNow = () => new Date(Date.now() - 1000).toISOString()
  const deviceIdOf = async (t: ReturnType<typeof setup>) => {
    t.backend.putPlaybackState.mockResolvedValue({ version: 1 } as any)
    const local = t.getPlayback()
    t.setPlayback(playingState([1], 0))
    await t.run(publishPlaybackState)
    t.setPlayback(local)
    return t.backend.putPlaybackState.mock.calls[0][0].deviceId as string
  }

  it('follows another device that is playing, showing where it is', async () => {
    const t = setup()
    const remote = remoteFrom(playingState([10, 20], 1), 12, 5, justNow())
    await t.run(() => applyRemotePlaybackState(remote))

    const { resume, playing } = t.getPlayback()
    expect(playing).toBe(false)
    expect(resume).toMatchObject({
      trackId: 20,
      seconds: 12,
      playingOn: { name: 'iPhone', type: 'ios' }
    })
  })

  it('pauses here when another device starts playing', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-18T12:00:00Z') })
    const t = setup({ playback: playingState([1, 2], 0) })
    markLocalPlay()
    vi.advanceTimersByTime(TAKEOVER_GRACE_MS + 1000)
    const remote = remoteFrom(playingState([10, 20], 0), 3, 5, justNow())
    await t.run(() => applyRemotePlaybackState(remote))

    expect(t.dispatched.map((a) => a.type)).toContain(
      playbackActions.pause.type
    )
    expect(t.getPlayback().queue.map((q) => q.trackId)).toEqual([10, 20])
    expect(t.getPlayback().resume?.playingOn).toEqual({
      name: 'iPhone',
      type: 'ios'
    })
  })

  it('keeps playing when this device only just started', async () => {
    const local = playingState([1, 2], 0)
    const t = setup({ playback: local })
    markLocalPlay()
    const remote = remoteFrom(playingState([10], 0), 1, 5, justNow())
    await t.run(() => applyRemotePlaybackState(remote))
    expect(t.getPlayback()).toEqual(local)
  })

  it('leaves local playback alone when the other device is paused', async () => {
    const local = playingState([1, 2], 0)
    const t = setup({ playback: local })
    const remote = remoteFrom(pausedState([10], 0), 1, 5, justNow())
    await t.run(() => applyRemotePlaybackState(remote))
    expect(t.getPlayback()).toEqual(local)
  })

  it('ignores its own writes coming back over the socket', async () => {
    const t = setup()
    const deviceId = await deviceIdOf(t)
    const remote = {
      ...remoteFrom(playingState([10], 0), 1, 5, justNow()),
      device_id: deviceId
    }
    await t.run(() => applyRemotePlaybackState(remote))
    expect(t.getPlayback()).toEqual(initialPlaybackState)
  })

  it('does not treat a device that went quiet as still playing', async () => {
    const t = setup()
    const remote = remoteFrom(
      playingState([10], 0),
      1,
      5,
      new Date(Date.now() - 10 * 60 * 1000).toISOString()
    )
    await t.run(() => applyRemotePlaybackState(remote))
    expect(t.getPlayback().resume?.playingOn).toBeNull()
  })
})

describe('publishPlaybackState', () => {
  it('publishes the current queue and position under a stable device id', async () => {
    const t = setup({ playback: playingState([1, 2, 3], 2), position: 33.3 })
    await t.run(publishPlaybackState)
    await t.run(publishPlaybackState)

    expect(t.backend.putPlaybackState).toHaveBeenCalledTimes(2)
    const [first, second] = t.backend.putPlaybackState.mock.calls.map(
      (c) => c[0]
    )
    expect(first.userId).toBe(1)
    expect(first.deviceName).toBe('Test browser')
    expect(first.deviceType).toBe('web')
    expect(first.deviceId).toBeTruthy()
    expect(second.deviceId).toBe(first.deviceId)
    expect(fromPlaybackSnapshot(first.state)).toMatchObject({
      index: 2,
      seconds: 33.3
    })
  })

  it('has nothing to publish with an empty queue', async () => {
    const t = setup()
    await t.run(publishPlaybackState)
    expect(t.backend.putPlaybackState).not.toHaveBeenCalled()
  })

  it('does not echo back a snapshot it just restored', async () => {
    const t = setup({ remote: remoteFrom(playingState([10, 20], 0), 9, 5) })
    await t.run(syncPlaybackStateFromServer)
    await t.run(publishPlaybackState)
    expect(t.backend.putPlaybackState).not.toHaveBeenCalled()
  })

  it('does not re-apply its own write on the next focus', async () => {
    vi.useFakeTimers()
    const playback = pausedState([1, 2], 1)
    const t = setup({ playback, position: 20 })
    t.backend.putPlaybackState.mockResolvedValue({ version: 7 } as any)
    await t.run(publishPlaybackState)

    t.backend.getPlaybackState.mockResolvedValue({
      ...remoteFrom(playback, 20, 7)
    } as any)
    vi.advanceTimersByTime(60_000)
    await t.run(syncPlaybackStateFromServer)
    expect(t.getPlayback()).toEqual(playback)
  })
})

describe('version conflicts', () => {
  const now = () => new Date().toISOString()

  it('takes over when the other device published while this one was starting', async () => {
    const phone = playingState([10, 20], 0)
    const t = setup()
    const server = withVersionedServer(t, remoteFrom(phone, 5, 5, now()))
    await t.run(syncPlaybackStateFromServer)
    server.write(remoteFrom(phone, 35, 6, now()))

    const local = playingState([1, 2], 0)
    t.setPlayback(local)
    markLocalPlay()
    await t.run(publishPlaybackState)

    expect(server.row().version).toBe(7)
    expect(fromPlaybackSnapshot(server.row().state)?.queue).toMatchObject([
      { trackId: 1 },
      { trackId: 2 }
    ])
    expect(t.getPlayback()).toEqual(local)
  })

  it('keeps what was started before the first sync instead of restoring the old queue', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T12:00:00Z') })
    const t = setup({ playback: playingState([1, 2], 0) })
    const server = withVersionedServer(
      t,
      remoteFrom(pausedState([10, 20], 0), 5, 5)
    )
    markLocalPlay()
    await t.run(publishPlaybackState)
    expect(server.row().version).toBe(6)

    t.setPlayback(pausedState([1, 2], 0))
    vi.advanceTimersByTime(60_000)
    await t.run(syncPlaybackStateFromServer)
    expect(t.getPlayback().queue.map((q) => q.trackId)).toEqual([1, 2])
  })

  it('follows the device that took over', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T12:00:00Z') })
    const t = setup({ playback: playingState([1, 2], 0) })
    const server = withVersionedServer(t)
    markLocalPlay()
    await t.run(publishPlaybackState)
    vi.advanceTimersByTime(TAKEOVER_GRACE_MS + 1000)
    server.write(remoteFrom(playingState([10, 20], 0), 3, 2, now()))
    await t.run(publishPlaybackState)

    expect(server.row().version).toBe(2)
    expect(t.getPlayback().playing).toBe(false)
    expect(t.getPlayback().resume).toMatchObject({
      trackId: 10,
      playingOn: { name: 'iPhone' }
    })
  })

  it('recovers when the response to its own write was lost', async () => {
    const t = setup({ playback: playingState([1, 2], 0) })
    const server = withVersionedServer(t)
    await t.run(publishPlaybackState)
    server.write({ ...server.row(), version: 2 })
    await t.run(publishPlaybackState)
    expect(server.row().version).toBe(3)
  })
})

describe('watchControl', () => {
  const roomFor = (
    server: ReturnType<typeof withVersionedServer>,
    devices: string[]
  ) =>
    (async ({ input }: any) => ({
      owner: server.row()?.device_id ?? '',
      version: server.row()?.version ?? 0,
      now: Date.now(),
      devices: Object.fromEntries(
        [input.device, ...devices].map((id) => [
          id,
          { name: id, expires: Date.now() + 15000 }
        ])
      ),
      command: null
    })) as any

  it('does not stop what is playing here because an idle device owns the snapshot', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T12:00:00Z') })
    const t = setup({ playback: playingState([1, 2], 0) })
    const server = withVersionedServer(
      t,
      remoteFrom(pausedState([10, 20], 0), 5, 5)
    )
    t.backend.playbackControl.mockImplementation(
      roomFor(server, ['other-device'])
    )
    markLocalPlay()
    vi.advanceTimersByTime(TAKEOVER_GRACE_MS + 1000)
    const task = t.start(watchControl)
    await vi.advanceTimersByTimeAsync(10_000)
    task.cancel()

    expect(t.dispatched.map((a) => a.type)).not.toContain(
      playbackActions.pause.type
    )
    expect(t.getPlayback().queue.map((q) => q.trackId)).toEqual([1, 2])
    expect(server.row().device_id).not.toBe('other-device')
  })

  it('catches up with its own snapshot so other devices can still control it', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T12:00:00Z') })
    const t = setup({ playback: playingState([1, 2], 0) })
    const server = withVersionedServer(t)
    await t.run(publishPlaybackState)
    server.write({ ...server.row(), version: 2 })
    t.backend.playbackControl.mockImplementation(roomFor(server, []))
    const task = t.start(watchControl)
    await vi.advanceTimersByTimeAsync(100)
    task.cancel()

    await t.run(publishPlaybackState)
    expect(
      t.backend.putPlaybackState.mock.calls.map(([arg]) => arg.expectedVersion)
    ).toEqual([0, 2])
  })
})

describe('watchControl when nothing is playing', () => {
  const idleRoom = (wakes: boolean) =>
    (async ({ input }: any) => ({
      owner: 'other-device',
      version: 5,
      now: Date.now(),
      devices: {
        [input.device]: { name: 'here', expires: Date.now() + 15000 }
      },
      command: null,
      wakes
    })) as any
  const waiting = async (wakes: boolean) => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T12:00:00Z') })
    const remote = remoteFrom(pausedState([10], 0), 5, 5)
    const t = setup({ remote })
    t.backend.playbackControl.mockImplementation(idleRoom(wakes))
    const listener = t.start(watchRemotePlaybackState)
    const control = t.start(watchControl)
    await vi.advanceTimersByTimeAsync(100)
    t.backend.playbackControl.mockClear()
    return {
      ...t,
      remote,
      polls: () => t.backend.playbackControl.mock.calls.length,
      stop: () => {
        listener.cancel()
        control.cancel()
      }
    }
  }

  it('asks twice a minute when the server can wake it', async () => {
    const t = await waiting(true)
    await vi.advanceTimersByTimeAsync(2 * IDLE_POLL_MS)
    t.stop()
    expect(t.polls()).toBe(2)
  })

  it('keeps asking often when the server cannot wake it', async () => {
    const t = await waiting(false)
    await vi.advanceTimersByTimeAsync(2 * IDLE_POLL_MS)
    t.stop()
    expect(t.polls()).toBe(9)
  })

  it('asks at once when the server wakes it', async () => {
    const t = await waiting(true)
    t.push(t.remote)
    await vi.advanceTimersByTimeAsync(100)
    t.stop()
    expect(t.polls()).toBe(1)
  })
})

describe('device identity', () => {
  const load = async () => {
    vi.resetModules()
    return await import('./syncSagas')
  }
  const idFrom = async (sync: Awaited<ReturnType<typeof load>>) => {
    const t = setup({ playback: playingState([1], 0) })
    await t.run(sync.publishPlaybackState)
    return t.backend.putPlaybackState.mock.calls[0][0].deviceId as string
  }

  it('survives a page reload but is not shared with a second tab', async () => {
    const beforeReload = await idFrom(await load())
    window.dispatchEvent(new Event('pagehide'))
    expect(await idFrom(await load())).toBe(beforeReload)
    expect(await idFrom(await load())).not.toBe(beforeReload)
  })

  it('cues its own queue after the app is relaunched, ready to play here', async () => {
    const sync = await load()
    const remote = {
      ...remoteFrom(playingState([10, 20], 1), 64, 5, new Date().toISOString()),
      device_id: 'this-phone'
    }
    const t = setup({
      remote,
      isNativeMobile: true,
      storage: { playbackDeviceId: 'this-phone' }
    })
    await t.run(sync.syncPlaybackStateFromServer)
    expect(t.getPlayback().queue.map((q) => q.trackId)).toEqual([10, 20])
    expect(t.getPlayback().resume).toMatchObject({
      device: 'this-phone',
      seconds: 64,
      playingOn: null
    })
  })
})

describe('describeUserAgent', () => {
  it.each([
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      false,
      { type: 'web', name: 'Chrome on macOS' }
    ],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      false,
      { type: 'web', name: 'Safari on macOS' }
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      false,
      { type: 'web', name: 'Edge on Windows' }
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      false,
      { type: 'web', name: 'Safari on iOS' }
    ],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Audius/1.5.0 Chrome/130.0.0.0 Electron/33.0.0 Safari/537.36',
      true,
      { type: 'desktop', name: 'Audius for macOS' }
    ],
    ['', false, { type: 'web', name: 'Web browser' }]
  ])('%s', (userAgent, isElectron, expected) => {
    expect(describeUserAgent(userAgent, isElectron)).toEqual(expected)
  })
})
