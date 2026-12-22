import type { ID } from '~/models/Identifiers'

import type { CommonState } from '../commonStore'

import { getPreviewing, getTrackId } from './selectors'

export const getFavoriteTimestamp = (
  state: CommonState,
  trackId: ID,
  position: number
): number | undefined => {
  if (getTrackId(state) !== trackId || getPreviewing(state)) return undefined
  const seconds = Math.floor(position)
  return seconds > 0 ? seconds : undefined
}
