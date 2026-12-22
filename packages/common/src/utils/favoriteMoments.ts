import { findLast } from 'lodash'

import type { ID } from '~/models/Identifiers'

export type FavoriteMoment = {
  trackTimestampS: number
  count: number
  followedUserId?: ID
}

const VISIBLE_WINDOW_S = 4
const BIG_MOMENT_MIN_COUNT = 4

export const getCurrentFavoriteMoment = (
  moments: FavoriteMoment[],
  position: number
): FavoriteMoment | undefined =>
  findLast(
    moments,
    ({ trackTimestampS }) =>
      trackTimestampS <= position &&
      position < trackTimestampS + VISIBLE_WINDOW_S
  )

export const getFavoriteMomentDuringComment = (
  moments: FavoriteMoment[],
  position: number,
  commentTimestampS: number
): FavoriteMoment | undefined =>
  findLast(
    moments,
    ({ trackTimestampS }) =>
      trackTimestampS <= position &&
      trackTimestampS + VISIBLE_WINDOW_S > commentTimestampS
  )

export const isBigFavoriteMoment = ({ count }: FavoriteMoment) =>
  count >= BIG_MOMENT_MIN_COUNT

export const formatFavoriteMomentOthers = (count: number) => {
  const others = count - 1
  if (others <= 0) return ''
  return others === 1 ? 'and 1 other' : `and ${others} others`
}

export const formatFavoriteMomentPeople = (count: number) => `${count} people`
