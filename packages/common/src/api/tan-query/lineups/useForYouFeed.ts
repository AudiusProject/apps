import { useMemo } from 'react'

import { EntityType, Id } from '@audius/sdk'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'

import { transformAndCleanList, userFeedItemFromSDK } from '~/adapters'
import { useQueryContext } from '~/api/tan-query/utils'
import { ID, UserCollectionMetadata, UserTrackMetadata } from '~/models'
import { SIGN_UP_GENRES_KEY } from '~/services/local-storage/constants'

import { QUERY_KEYS } from '../queryKeys'
import { LineupData, QueryKey, QueryOptions } from '../types'
import { useCurrentUserId } from '../users/account/useCurrentUserId'
import { useLoadNextPage } from '../utils/infiniteQueryLoadNextPage'
import { primeCollectionData } from '../utils/primeCollectionData'
import { primeTrackData } from '../utils/primeTrackData'

export const FOR_YOU_INITIAL_PAGE_SIZE = 10
export const FOR_YOU_LOAD_MORE_PAGE_SIZE = 10

type ForYouFeedArgs = {
  initialPageSize?: number
  loadMorePageSize?: number
}

export const getForYouFeedQueryKey = (userId: ID | null | undefined) => {
  return [QUERY_KEYS.forYouFeed, userId] as unknown as QueryKey<LineupData[]>
}

export const useForYouFeed = (
  {
    initialPageSize = FOR_YOU_INITIAL_PAGE_SIZE,
    loadMorePageSize = FOR_YOU_LOAD_MORE_PAGE_SIZE
  }: ForYouFeedArgs = {},
  options?: QueryOptions
) => {
  const { data: currentUserId } = useCurrentUserId()
  const { audiusSdk, localStorage } = useQueryContext()
  const queryClient = useQueryClient()

  const queryKey = getForYouFeedQueryKey(currentUserId)

  const query = useInfiniteQuery({
    initialPageParam: 0,
    getNextPageParam: (lastPage: LineupData[], allPages) => {
      const isFirstPage = allPages.length === 1
      const currentPageSize = isFirstPage ? initialPageSize : loadMorePageSize
      if (lastPage.length < currentPageSize) return undefined
      return allPages.reduce((total, page) => total + page.length, 0)
    },
    queryKey,
    queryFn: async ({ pageParam }): Promise<LineupData[]> => {
      if (!currentUserId) return []
      const isFirstPage = pageParam === 0
      const currentPageSize = isFirstPage ? initialPageSize : loadMorePageSize
      const [sdk, signUpGenres] = await Promise.all([
        audiusSdk(),
        localStorage.getJSONValue<string[]>(SIGN_UP_GENRES_KEY)
      ])
      const { data = [] } = await sdk.users.getUserForYouFeed({
        id: Id.parse(currentUserId),
        userId: Id.parse(currentUserId),
        limit: currentPageSize,
        offset: pageParam,
        // Only used by the server until the user has some listening history.
        genre: signUpGenres?.length ? signUpGenres : undefined
      })

      const feed = transformAndCleanList(data, userFeedItemFromSDK).map(
        ({ item }) => item
      )
      if (feed === null) return []

      const { tracks, collections } = feed.reduce(
        (acc, item) => {
          if ('track_id' in item) {
            acc.tracks.push(item)
          } else {
            acc.collections.push(item)
          }
          return acc
        },
        {
          tracks: [] as UserTrackMetadata[],
          collections: [] as UserCollectionMetadata[]
        }
      )

      primeTrackData({ tracks, queryClient })
      primeCollectionData({ collections, queryClient })

      return feed.map((item) =>
        'track_id' in item
          ? { id: item.track_id, type: EntityType.TRACK }
          : { id: item.playlist_id, type: EntityType.PLAYLIST }
      )
    },
    select: (data) => data?.pages.flat(),
    staleTime: Infinity,
    ...options,
    enabled: options?.enabled !== false && currentUserId != null
  })

  const data = useMemo(() => query.data ?? [], [query.data])
  const trackIds = useMemo(
    () =>
      data.filter((d) => d.type === EntityType.TRACK).map((d) => d.id as ID),
    [data]
  )

  const isDisabled = currentUserId == null || options?.enabled === false

  const loadNextPage = useLoadNextPage(query)

  return {
    data,
    trackIds,
    isPending: isDisabled ? false : query.isPending,
    isLoading: isDisabled ? false : query.isLoading,
    isFetching: query.isFetching,
    isSuccess: query.isSuccess,
    isError: query.isError,
    isInitialLoading: isDisabled ? false : query.isInitialLoading,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    loadNextPage,
    refetch: query.refetch,
    queryKey
  }
}
