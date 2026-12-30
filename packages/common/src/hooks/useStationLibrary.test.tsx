// @vitest-environment jsdom
import { createElement } from 'react'

import {
  QueryClient,
  QueryClientProvider,
  onlineManager
} from '@tanstack/react-query'
import { renderHook, waitFor, act } from '@testing-library/react'
import { it, vi, expect } from 'vitest'

import { useStationCard } from './useStationCard'
import { useStationLibrary, useChangeStation } from './useStationLibrary'

const mock = vi.hoisted(() => ({
  userId: null as number | null,
  removed: false,
  dispatch: vi.fn(),
  tracks: vi.fn(),
  remote: vi.fn()
}))
vi.mock('react-redux', () => ({ useDispatch: () => mock.dispatch }))
vi.mock('~/api', () => ({
  useCurrentUserId: () => ({ data: mock.userId }),
  useTrack: () => ({ data: mock.removed ? undefined : { title: 'Track' } }),
  useUser: () => ({ data: { name: 'Artist' } })
}))
vi.mock('~/api/tan-query/utils', () => ({
  primeTrackData: vi.fn(),
  useQueryContext: () => ({
    localStorage: window.localStorage,
    audiusBackend: { stationLibrary: mock.remote },
    audiusSdk: async () => ({ users: { getTracksByUser: mock.tracks } })
  })
}))
vi.mock('~/store/ui/toast/slice', () => ({ toast: () => ({ type: 'toast' }) }))
vi.mock('~/store/playback', async () => ({
  ...(await import('../store/playback/station')),
  canStartStation: (track: unknown) => !!track,
  playbackActions: { playFrom: (payload: unknown) => payload }
}))
vi.mock('~/adapters/track', () => ({ userTrackMetadataFromSDK: vi.fn() }))
vi.mock('~/adapters/utils', () => ({
  transformAndCleanList: (items: unknown) => items
}))
vi.mock('~/models/Analytics', () => ({ Name: {}, PlaybackSource: {} }))
vi.mock('@audius/sdk', () => ({
  Id: { parse: Number },
  OptionalId: { parse: Number }
}))
vi.mock('./useAnalytics', () => ({
  useAnalytics: () => ({ trackEvent: vi.fn() })
}))

it('restarts from a canonical seed, isolates guest and account state and refetches on reconnect', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  })
  const artist = { kind: 'artist', id: 3 } as const
  const track = { kind: 'track', id: 3 } as const
  const hook = renderHook(
    () => ({
      library: useStationLibrary(),
      change: useChangeStation(),
      artist: useStationCard(artist),
      track: useStationCard(track)
    }),
    {
      wrapper: ({ children }) =>
        createElement(QueryClientProvider, { client }, children)
    }
  )
  const { result, rerender } = hook
  await waitFor(() => expect(result.current.library.data?.recent).toEqual([]))
  act(() => result.current.track.restart())
  await waitFor(() =>
    expect(result.current.library.data?.recent).toEqual([track])
  )
  expect(mock.dispatch).toHaveBeenCalledWith({
    startIndex: 0,
    tracks: [{ trackId: 3, source: 'STATION_TRACKS:3,track:3' }]
  })
  for (const id of [7, 8]) {
    mock.tracks.mockResolvedValueOnce({ data: [{ owner_id: 3, track_id: id }] })
    act(() => result.current.artist.restart())
    await waitFor(() =>
      expect(mock.dispatch).toHaveBeenCalledWith({
        startIndex: 0,
        tracks: [{ trackId: id, source: 'STATION_TRACKS:' + id + ',artist:3' }]
      })
    )
  }
  await waitFor(() =>
    expect(result.current.library.data?.recent).toEqual([artist, track])
  )
  mock.removed = true
  rerender()
  expect(result.current.track.available).toBe(false)
  expect(result.current.track.label).toContain('Unavailable')
  act(() => onlineManager.setOnline(false))
  act(() => result.current.artist.toggle())
  await waitFor(() =>
    expect(result.current.library.data?.saved).toEqual([artist])
  )
  act(() => onlineManager.setOnline(true))
  mock.remote.mockImplementation(async ({ userId }) => ({
    saved: [{ kind: 'track', id: userId }],
    recent: []
  }))
  for (const id of [22, 23]) {
    mock.userId = id
    rerender()
    expect(result.current.library.data).toBeUndefined()
    await waitFor(() =>
      expect(result.current.library.data?.saved[0].id).toBe(id)
    )
  }
  mock.remote.mockResolvedValue({ saved: [], recent: [artist] })
  act(() => {
    onlineManager.setOnline(false)
    onlineManager.setOnline(true)
  })
  await waitFor(() =>
    expect(result.current.library.data?.recent).toEqual([artist])
  )
  mock.userId = 24
  mock.remote.mockReset().mockRejectedValue(new Error('404'))
  rerender()
  await waitFor(() => expect(result.current.library.isError).toBe(true))
  expect(result.current.track.canSave).toBe(false)
  act(() => result.current.change.mutate({ action: 'play', seed: artist }))
  await waitFor(() => expect(mock.remote.mock.calls.length).toBeGreaterThan(1))
  expect(mock.remote.mock.calls.every(([request]) => !request.change)).toBe(
    true
  )
  mock.userId = null
  client.removeQueries({ queryKey: ['stationLibrary', 'guest'] })
  rerender()
  await waitFor(() =>
    expect(result.current.library.data?.saved).toEqual([artist])
  )
  act(() => result.current.artist.toggle())
  await waitFor(() => expect(result.current.library.data?.saved).toEqual([]))
  hook.unmount()
  client.clear()
})
