import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSelector, useDispatch } from 'react-redux'

import { useCurrentUserId } from '~/api'
import { useQueryContext } from '~/api/tan-query/utils'
import {
  StationSeed,
  playbackSelectors,
  findStationQueueSource,
  getStationSeed
} from '~/store/playback'
import { toast } from '~/store/ui/toast/slice'

export const useActiveStation = () =>
  getStationSeed(
    findStationQueueSource(
      useSelector(playbackSelectors.getPlaybackQueue),
      useSelector(playbackSelectors.getPlaybackIndex)
    )
  )
type Change = { action: 'save' | 'unsave' | 'play'; seed: StationSeed }
const guestKey = 'guest-stations-v1'
type Library = { saved: StationSeed[]; recent: StationSeed[] }
const useStationStorage = () => {
  const { data: userId, isLoading } = useCurrentUserId()
  const { localStorage, audiusBackend, audiusSdk } = useQueryContext()
  const key = ['stationLibrary', isLoading ? 'pending' : userId || 'guest']
  const request = async (change?: Change): Promise<Library> => {
    if (isLoading) throw new Error('Account still loading')
    if (userId)
      return audiusBackend.stationLibrary({
        sdk: await audiusSdk(),
        userId,
        change
      })
    const library: Library = JSON.parse(
      (await localStorage.getItem(guestKey)) || 'null'
    ) ?? { saved: [], recent: [] }
    if (change) {
      const { seed, action } = change
      const list = action === 'play' ? 'recent' : 'saved'
      const rest = library[list].filter(
        (s) => s.kind !== seed.kind || s.id !== seed.id
      )
      library[list] =
        action === 'unsave'
          ? rest
          : [seed, ...rest].slice(0, list === 'recent' ? 30 : 200)
      await localStorage.setItem(guestKey, JSON.stringify(library))
    }
    return library
  }
  return { key, request, isLoading }
}
export const useStationLibrary = () => {
  const { key, request, isLoading } = useStationStorage()
  return useQuery({
    networkMode: key[1] === 'guest' ? 'always' : 'online',
    enabled: !isLoading,
    queryKey: key,
    queryFn: () => request(),
    staleTime: 15000,
    refetchOnReconnect: 'always',
    refetchOnWindowFocus: 'always'
  })
}
export const useChangeStation = () => {
  const { key, request } = useStationStorage()
  const client = useQueryClient()
  const dispatch = useDispatch()
  const mutation = useMutation({
    networkMode: key[1] === 'guest' ? 'always' : 'online',
    scope: { id: key.join(':') },
    mutationFn: async ({
      write,
      queryKey,
      change
    }: {
      write: typeof request
      change: Change
      queryKey: typeof key
    }) => {
      // Older servers support snapshot sync but have no station library.
      // Require a successful read before the first authenticated write.
      if (queryKey[1] !== 'guest' && !client.getQueryData(queryKey)) {
        await client.fetchQuery({
          queryKey,
          queryFn: () => write(),
          retry: false
        })
      }
      return write(change)
    },
    onSuccess: async (data, { queryKey }) => {
      await client.cancelQueries({ queryKey })
      client.setQueryData(queryKey, data)
    },
    onError: (_, { change }) => {
      if (change.action === 'play') return
      dispatch(
        toast({ content: 'Could not update stations. Please try again.' })
      )
    }
  })
  return {
    mutate: (change: Change) =>
      mutation.mutate({ write: request, change, queryKey: key })
  }
}
