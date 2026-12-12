import { useTrending } from '@audius/common/api'
import { TimeRange } from '@audius/common/models'
import { trendingPageSelectors } from '@audius/common/store'
import { useSelector } from 'react-redux'

import { useTrendingQueryArgs } from './TrendingLineup'

const { getTrendingTimeRange } = trendingPageSelectors

export const TrendingTracksPrefetch = () => {
  const timeRange = useSelector(getTrendingTimeRange) ?? TimeRange.WEEK
  useTrending(useTrendingQueryArgs(timeRange))
  return null
}
