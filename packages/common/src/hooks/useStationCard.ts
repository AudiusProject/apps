import { useTrack, useUser } from '~/api'
import { canStartStation, type StationSeed } from '~/store/playback'

import { useStartArtistStation, useStartTrackStation } from './useStartStation'
import { useStationLibrary, useChangeStation } from './useStationLibrary'

export const useStationCard = (seed: StationSeed) => {
  const artist = seed.kind === 'artist'
  const user = useUser(artist ? seed.id : null)
  const track = useTrack(artist ? null : seed.id)
  const { data } = useStationLibrary()
  const { mutate } = useChangeStation()
  const startTrack = useStartTrackStation()
  const startArtist = useStartArtistStation()
  const saved = data?.saved.some(
    (s) => s.id === seed.id && s.kind === seed.kind
  )
  const title = artist ? user.data?.name : track.data?.title
  const available = artist ? !!user.data : canStartStation(track.data)
  return {
    label: title
      ? title + ' Station'
      : (artist ? user : track).isLoading
        ? 'Loading station…'
        : 'Unavailable ' + seed.kind + ' station',
    path: artist && user.data ? '/' + user.data.handle : track.data?.permalink,
    available: available && !startArtist.isPending,
    restart: () => {
      if (artist) startArtist.mutate(seed.id)
      else if (available) startTrack(seed.id)
    },
    canSave: !!data,
    saveLabel: saved ? 'Unsave' : 'Save',
    toggle: () => mutate({ action: saved ? 'unsave' : 'save', seed })
  }
}
