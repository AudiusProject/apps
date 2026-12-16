import { useMemo } from 'react'

import { EntityType, Id, type GetUserFeedFilterEnum } from '@audius/sdk'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'

import { transformAndCleanList, userFeedItemFromSDK } from '~/adapters'
import { useQueryContext } from '~/api/tan-query/utils'
import {
  Comment,
  FeedFilter,
  UserCollectionMetadata,
  ID,
  UserTrackMetadata
} from '~/models'
import { Nullable } from '~/utils/typeUtils'

import { QUERY_KEYS } from '../queryKeys'
import { LineupData, QueryKey, QueryOptions } from '../types'
import { useCurrentUserId } from '../users/account/useCurrentUserId'
import { useLoadNextPage } from '../utils/infiniteQueryLoadNextPage'
import { primeCollectionData } from '../utils/primeCollectionData'
import { primeCommentData } from '../utils/primeCommentData'
import { primeTrackData } from '../utils/primeTrackData'

const filterMap: { [k in FeedFilter]: GetUserFeedFilterEnum } = {
  [FeedFilter.ALL]: 'all',
  [FeedFilter.ORIGINAL]: 'original',
  [FeedFilter.REPOST]: 'repost'
}

type FeedArgs = {
  userId?: Nullable<ID> | undefined
  filter?: FeedFilter
  initialPageSize?: number
  loadMorePageSize?: number
}

export const getFeedQueryKey = ({ userId, filter }: FeedArgs) => {
  return [QUERY_KEYS.feed, userId, { filter }] as unknown as QueryKey<
    (UserTrackMetadata | UserCollectionMetadata)[]
  >
}

export const FEED_INITIAL_PAGE_SIZE = 10
export const FEED_LOAD_MORE_PAGE_SIZE = 4

export const useFeed = (
  {
    filter = FeedFilter.ALL,
    initialPageSize = FEED_INITIAL_PAGE_SIZE,
    loadMorePageSize = FEED_LOAD_MORE_PAGE_SIZE
  }: FeedArgs,
  options?: QueryOptions
) => {
  const { data: currentUserId } = useCurrentUserId()
  const { audiusSdk } = useQueryContext()
  const queryClient = useQueryClient()

  const queryKey = getFeedQueryKey({ userId: currentUserId, filter })

  const query = useInfiniteQuery({
    initialPageParam: 0,
    getNextPageParam: (lastPage: LineupData[], allPages) => {
      const isFirstPage = allPages.length === 1
      const currentPageSize = isFirstPage ? initialPageSize : loadMorePageSize
      if (lastPage.length < currentPageSize) return undefined
      return allPages.reduce((total, page) => total + page.length, 0)
    },
    queryKey,
    queryFn: async ({ pageParam }) => {
      const isFirstPage = pageParam === 0
      const currentPageSize = isFirstPage ? initialPageSize : loadMorePageSize
      const sdk = await audiusSdk()
      const { data = [] } = await sdk.users.getUserFeed({
        id: Id.parse(currentUserId),
        userId: Id.parse(currentUserId),
        filter: filterMap[filter],
        limit: currentPageSize,
        offset: pageParam,
        withUsers: true,
        includePosts: true
      })

      const feed = transformAndCleanList(data, userFeedItemFromSDK)
      if (feed === null) return []

      const tracks: UserTrackMetadata[] = []
      const collections: UserCollectionMetadata[] = []
      const posts: Comment[] = []
      const lineup: LineupData[] = []
      for (const entry of feed) {
        if (entry.type === 'post') {
          posts.push(entry.item)
          lineup.push({ id: entry.item.id, type: EntityType.COMMENT })
        } else if ('track_id' in entry.item) {
          tracks.push(entry.item)
          lineup.push({ id: entry.item.track_id, type: EntityType.TRACK })
        } else {
          collections.push(entry.item)
          lineup.push({ id: entry.item.playlist_id, type: EntityType.PLAYLIST })
        }
      }

      primeTrackData({ tracks, queryClient })
      primeCollectionData({ collections, queryClient })
      primeCommentData({ comments: posts, queryClient })

      return lineup
    },
    select: (data) => data?.pages.flat(),
    staleTime: 5 * 60 * 1000,
    ...options,
    enabled: options?.enabled !== false && currentUserId != null
  })

  const data = useMemo(() => query.data ?? [], [query.data])
  const trackIds = useMemo(
    () =>
      data.filter((d) => d.type === EntityType.TRACK).map((d) => d.id as ID),
    [data]
  )

  const loadNextPage = useLoadNextPage(query)

  return {
    data,
    trackIds,
    isPending: query.isPending,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isSuccess: query.isSuccess,
    isError: query.isError,
    isInitialLoading: query.isInitialLoading,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    loadNextPage,
    refetch: query.refetch,
    queryKey
  }
}
