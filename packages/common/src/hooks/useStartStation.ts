import { useCallback } from 'react'

import { Id, OptionalId } from '@audius/sdk'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useDispatch } from 'react-redux'

import { userTrackMetadataFromSDK } from '~/adapters/track'
import { transformAndCleanList } from '~/adapters/utils'
import { useCurrentUserId } from '~/api'
import { primeTrackData, useQueryContext } from '~/api/tan-query/utils'
import { ID } from '~/models'
import { Name, PlaybackSource } from '~/models/Analytics'
import {
  canStartStation,
  getStationQueueSource,
  playbackActions
} from '~/store/playback'
import type { StationSeed } from '~/store/playback'
import { toast } from '~/store/ui/toast/slice'

import { useAnalytics } from './useAnalytics'
import { useChangeStation } from './useStationLibrary'

const ARTIST_TRACKS_TO_CHECK = 10
const ARTIST_SEED_TRACKS = 3

const messages = {
  started: 'Station started. Similar tracks will keep playing.',
  unavailable: "We couldn't start a station for this artist."
}

const usePlayStation = () => {
  const dispatch = useDispatch()
  const { mutate: record } = useChangeStation()
  const { trackEvent } = useAnalytics()

  return useCallback(
    (seedTrackIds: ID[], seed: StationSeed) => {
      const [trackId] = seedTrackIds
      dispatch(
        playbackActions.playFrom({
          tracks: [
            { trackId, source: getStationQueueSource(seedTrackIds, seed) }
          ],
          startIndex: 0
        })
      )
      record({ action: 'play', seed })
      dispatch(toast({ content: messages.started }))
      trackEvent({
        eventName: Name.PLAYBACK_PLAY,
        id: `${trackId}`,
        source: PlaybackSource.STATION
      })
    },
    [dispatch, trackEvent, record]
  )
}

export const useStartTrackStation = () => {
  const playStation = usePlayStation()
  return useCallback(
    (trackId: ID) => playStation([trackId], { kind: 'track', id: trackId }),
    [playStation]
  )
}

export const useStartArtistStation = () => {
  const dispatch = useDispatch()
  const queryClient = useQueryClient()
  const { audiusSdk } = useQueryContext()
  const { data: currentUserId } = useCurrentUserId()
  const playStation = usePlayStation()

  return useMutation({
    mutationFn: async (userId: ID) => {
      const sdk = await audiusSdk()
      const { data = [] } = await sdk.users.getTracksByUser({
        id: Id.parse(userId),
        userId: OptionalId.parse(currentUserId),
        sort: 'plays',
        filterTracks: 'public',
        limit: ARTIST_TRACKS_TO_CHECK
      })
      const seedTracks = transformAndCleanList(data, userTrackMetadataFromSDK)
        .filter((track) => track.owner_id === userId && canStartStation(track))
        .slice(0, ARTIST_SEED_TRACKS)
      if (seedTracks.length === 0) {
        throw new Error(`No tracks to start a station for user ${userId}`)
      }
      primeTrackData({ tracks: seedTracks, queryClient })
      return seedTracks.map((track) => track.track_id)
    },
    onSuccess: (ids, id) => playStation(ids, { kind: 'artist', id }),
    onError: () => {
      dispatch(toast({ content: messages.unavailable }))
    }
  })
}
