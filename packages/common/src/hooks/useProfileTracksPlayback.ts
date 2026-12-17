import { useCallback, useMemo } from 'react'

import { useDispatch, useSelector } from 'react-redux'

import { getProfileTracksQueryKey, useProfileTracks } from '~/api'
import { TracksSortMode } from '~/store/pages/profile/types'

import { playbackActions, playbackSelectors } from '../store/playback'
import type { PlaybackTrack } from '../store/playback/types'

const { makeGetCurrent, getPlaying } = playbackSelectors

export const PROFILE_TRACKS_SOURCE = 'PROFILE_TRACKS'

type UseProfileTracksPlaybackArgs = {
  handle?: string | null
  sort?: TracksSortMode
  enabled?: boolean
}

export const useProfileTracksPlayback = ({
  handle,
  sort,
  enabled = true
}: UseProfileTracksPlaybackArgs) => {
  const dispatch = useDispatch()
  const handleLower = handle?.replace(/^@/, '').toLowerCase() ?? ''

  const queryArgs = useMemo(
    () => (sort ? { handle: handleLower, sort } : { handle: handleLower }),
    [handleLower, sort]
  )
  const { trackIds } = useProfileTracks(queryArgs, {
    enabled: enabled && !!handleLower
  })
  const querySource = useMemo(
    () => ({ queryKey: [...getProfileTracksQueryKey(queryArgs)] as unknown[] }),
    [queryArgs]
  )

  const getCurrent = useMemo(() => makeGetCurrent(), [])
  const current = useSelector(getCurrent)
  const isPlaying = useSelector(getPlaying)

  const isActive =
    current.source === PROFILE_TRACKS_SOURCE &&
    current.trackId != null &&
    trackIds.includes(current.trackId)

  const togglePlay = useCallback(() => {
    if (isActive) {
      dispatch(
        isPlaying ? playbackActions.togglePlay() : playbackActions.play()
      )
      return
    }
    if (trackIds.length === 0) return
    const tracks: PlaybackTrack[] = trackIds.map((trackId) => ({
      trackId,
      source: PROFILE_TRACKS_SOURCE
    }))
    dispatch(playbackActions.playFrom({ tracks, startIndex: 0, querySource }))
  }, [dispatch, isActive, isPlaying, trackIds, querySource])

  return {
    canPlay: trackIds.length > 0,
    isPlaying: isActive && isPlaying,
    togglePlay
  }
}
