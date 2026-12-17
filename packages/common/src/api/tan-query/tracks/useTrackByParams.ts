import { ID } from '~/models/Identifiers'

import { QueryOptions } from '../types'

import { useTrack } from './useTrack'
import { useTrackByPermalink } from './useTrackByPermalink'

type TrackParams = {
  handle?: string | null
  slug?: string | null
  trackId?: ID | null
  shareKey?: string | null
}

export const useTrackByParams = (
  params: TrackParams | null,
  options?: QueryOptions
) => {
  const { handle, slug, trackId, shareKey } = params ?? {}
  const permalink = handle ? `/${handle}/${slug}` : null

  const trackQuery = useTrack(trackId, options)
  const permalinkQuery = useTrackByPermalink(permalink, options, shareKey)

  return trackId ? trackQuery : permalinkQuery
}
