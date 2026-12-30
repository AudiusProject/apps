import * as common from '@audius/common/store'
import type {
  DeviceCommand,
  RemotePlaybackState,
  PlaybackRoom
} from '@audius/common/store'
import { Id } from '@audius/sdk'
import createSagaMiddleware from '@redux-saga/core'
import {
  applyMiddleware,
  combineReducers,
  createStore,
  Middleware
} from 'redux'
import { afterEach, expect, it, vi } from 'vitest'

import { watchQueueAutoplay } from './sagas'
import * as first from './syncSagas'

vi.mock('redux-saga', () => vi.importActual('@redux-saga/core'))
vi.mock('@audius/common/adapters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@audius/common/adapters')>()),
  transformAndCleanList: (data: unknown) => data
}))
const account = vi.hoisted(() => ({ user_id: 1, guest: false }))
vi.mock('@audius/common/api', () => ({
  primeTrackDataSaga: () => {},
  queryAccountUser: () => account,
  selectIsGuestAccount: () => account.guest
}))
const {
  playbackActions: a,
  playbackReducer,
  controlMiddleware,
  getStationQueueSource,
  findStationQueueSource,
  getStationSeedTrackIds
} = common
afterEach(() => {
  vi.useRealTimers()
  vi.doUnmock('@audius/common/store')
})

it.each(['success', 'blocked', 'timeout'])(
  'transfers an active station with destination result %s',
  async (mode) => {
    first.resetPlaybackSyncState()
    let attempts = 0
    let acks = 0
    vi.resetModules()
    vi.doMock('@audius/common/store', () => common)
    const second = await import('./syncSagas')
    vi.useFakeTimers()
    const devices: PlaybackRoom['devices'] = {}
    let row: RemotePlaybackState | undefined
    let command: DeviceCommand | null = null
    const backend = {
      getPlaybackState: async () => row,
      putPlaybackState: async ({ deviceId, state }: any) => {
        row = {
          device_id: deviceId,
          device_name: 'Player',
          device_type: 'web',
          version: (row?.version ?? 0) + 1,
          updated_at: new Date().toISOString(),
          state
        }
        return row
      },
      playbackControl: async ({ input }: any) => {
        devices[input.device] = { name: 'Test', expires: Date.now() + 15000 }
        if (input.send)
          command = {
            ...input.send,
            from: input.device,
            status: 'pending',
            expires: Date.now() + 10000
          }
        if (
          command?.status === 'starting' &&
          input.ack === command.id &&
          input.device === command.destination
        ) {
          if (++acks === 1) throw new Error('receipt timed out')
          command.status = input.status === 'done' ? 'started' : 'blocked'
        }
        if (
          command &&
          command.id === input.ack &&
          input.device === command.target
        ) {
          command.status = input.status
          if (input.state && input.status === 'done') {
            command.status = input.start ? 'starting' : 'ready'
            await backend.putPlaybackState({
              deviceId: command.destination,
              state: {
                ...input.state,
                is_playing: false,
                position_ms: input.position
              }
            })
          }
        }
        return structuredClone({
          owner: row?.device_id ?? '',
          version: row?.version ?? 0,
          devices,
          command,
          now: Date.now()
        })
      }
    }
    const related = vi.fn(async ({ trackId }: { trackId: string }) => ({
      data: [{ track_id: trackId === Id.parse(42) ? 101 : 102 }]
    }))
    function player(sync: typeof first) {
      let audible = false
      let position = 13
      const audioPlayer = {
        canReceiveTransfer: () => true,
        transferPlaying: async () => audible,
        pauseForTransfer: async () => {
          audible = false
        },
        pause: () => {
          audible = false
        },
        stop: () => {
          audible = false
        },
        getPosition: () => position
      }
      const saga = createSagaMiddleware({
        context: {
          audioPlayer,
          audiusSdk: async () => ({ tracks: { getRelatedTracks: related } }),
          remoteConfigInstance: { getRemoteVar: () => 10 },
          audiusBackendInstance: backend,
          isNativeMobile: false,
          isElectron: false
        }
      })
      const audio: Middleware = (store) => (next) => (action) => {
        const result = next(action)
        if (a.pause.match(action)) {
          audioPlayer.pause()
          store.dispatch(a.setPlayingState({ playing: false }))
        }
        if (a.seekTo.match(action)) position = action.payload.seconds
        if (
          a.play.match(action) ||
          a.next.match(action) ||
          a.previous.match(action)
        ) {
          if (sync === second && ++attempts === 1 && mode === 'timeout')
            return result
          audible = sync !== second || attempts > 1 || mode === 'success'
          const { queue, index, resume } = store.getState().playback
          position = resume?.seconds ?? position
          store.dispatch(
            a.playSucceeded({ trackId: queue[index].trackId, index })
          )
        }
        return result
      }
      const store = createStore(
        combineReducers({
          playback: playbackReducer,
          reachability: () => ({ networkReachable: true })
        }),
        applyMiddleware(controlMiddleware, saga, audio)
      )
      const refill = saga.run(watchQueueAutoplay)
      const task = saga.run(sync.watchControl)
      return {
        dispatch: store.dispatch,
        state: () => store.getState().playback,
        audible: () => audible,
        position: () => position,
        reconnect: (snapshot: RemotePlaybackState) =>
          saga.run(sync.applyRemotePlaybackState, snapshot).toPromise(),
        publish: () => saga.run(sync.publishPlaybackState).toPromise(),
        stop: () => {
          task.cancel()
          refill.cancel()
        }
      }
    }
    const A = player(first)
    const B = player(second)
    const tick = () => vi.advanceTimersByTimeAsync(7100)
    try {
      await vi.advanceTimersByTimeAsync(1)
      const source = getStationQueueSource([42, 77], {
        kind: 'artist',
        id: 101
      })
      A.dispatch(
        a.playFrom({
          tracks: [1, 2, 3].map((trackId) => ({ trackId, source })),
          startIndex: 0
        })
      )
      A.dispatch(a.play({}))
      await A.publish()
      const older = structuredClone(row!)
      await tick()
      expect(B.state().resume?.trackId).toBe(1)
      expect(B.audible()).toBe(false)
      B.dispatch(a.pause({}))
      await tick()
      expect(A.audible()).toBe(false)
      B.dispatch(a.play({}))
      await tick()
      expect(A.audible()).toBe(true)
      B.dispatch(a.next({ skip: true }))
      await tick()
      expect(A.state().index).toBe(1)
      B.dispatch(a.previous())
      await tick()
      expect(A.state().index).toBe(0)
      B.dispatch(a.seekTo({ seconds: 67 }))
      await tick()
      expect(A.position()).toBe(67)
      B.dispatch(a.removeFromQueue({ index: 2 }))
      await tick()
      expect(A.state().queue).toHaveLength(2)
      expect(B.audible()).toBe(false)
      const room = B.state().control!
      B.dispatch(
        a.requestControl({
          action: 'transfer',
          destination: room.self,
          userId: 1,
          target: room.owner,
          version: room.version
        })
      )
      await tick()
      await tick()
      expect(A.audible()).toBe(false)
      expect(attempts).toBe(1)
      expect(acks).toBe(2)
      expect(B.state().control?.command?.status).toBe(
        mode === 'success' ? 'started' : 'blocked'
      )
      if (mode !== 'success') {
        expect(B.audible()).toBe(false)
        expect(B.state().resume?.seconds).toBe(67)
        B.dispatch(a.play({}))
      }
      expect(B.position()).toBe(67)
      expect(B.audible()).toBe(true)
      await B.publish()
      await tick()
      await A.reconnect(older)
      expect(A.state().resume?.device).toBe(room.self)
      expect(B.audible()).toBe(true)
      expect(A.audible()).toBe(false)
      const seed = findStationQueueSource(B.state().queue, B.state().index)
      expect(getStationSeedTrackIds(seed)).toEqual([42, 77])
      expect(seed).toBe(source)
      B.dispatch(
        a.queueAutoplay({
          seedTrackId: 1,
          stationSource: seed,
          genre: 'Rock',
          exclusionList: [],
          currentUserId: 1
        })
      )
      await tick()
      expect(related.mock.calls.map(([arg]) => arg.trackId)).toEqual([
        Id.parse(42),
        Id.parse(77)
      ])
      expect(B.state().queue.slice(-2)).toEqual([
        { trackId: 101, source },
        { trackId: 102, source }
      ])
      account.user_id = 2
      account.guest = true
      await tick()
      expect(B.state().control).toBeUndefined()
      expect(B.state().queue).toEqual([])
      expect(B.audible()).toBe(false)
    } finally {
      A.stop()
      B.stop()
      account.user_id = 1
      account.guest = false
    }
  }
)
