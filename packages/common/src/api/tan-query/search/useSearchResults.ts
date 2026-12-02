import { Mood, OptionalId, EntityType } from '@audius/sdk'
import {
  InfiniteData,
  useInfiniteQuery,
  useQueryClient
} from '@tanstack/react-query'
import { isEmpty } from 'lodash'

import { searchResultsFromSDK } from '~/adapters'
import { useCurrentUserId } from '~/api'
import { useQueryContext } from '~/api/tan-query/utils'
import {
  ID,
  SearchSource,
  UserMetadata,
  UserCollectionMetadata,
  UserTrackMetadata
} from '~/models'
import { FeatureFlags } from '~/services'
import { SearchKind, SearchSortMethod } from '~/store'
import { Genre, formatMusicalKey } from '~/utils'

import { QUERY_KEYS } from '../queryKeys'
import {
  FlatUseInfiniteQueryResult,
  QueryKey,
  QueryOptions,
  LineupData
} from '../types'
import { makeLoadNextPage } from '../utils/infiniteQueryLoadNextPage'
import { primeCollectionData } from '../utils/primeCollectionData'
import { primeTrackData } from '../utils/primeTrackData'
import { primeUserData } from '../utils/primeUserData'

export type SearchCategory = 'all' | 'tracks' | 'albums' | 'playlists' | 'users'

export const labelByCategory: Record<SearchCategory, string> = {
  all: 'All',
  tracks: 'Tracks',
  users: 'Profiles',
  albums: 'Albums',
  playlists: 'Playlists'
}

export type SearchFilters = {
  genre?: Genre
  mood?: Mood
  bpm?: string
  key?: string
  isVerified?: boolean
  hasDownloads?: boolean
  isPremium?: boolean
}

export type SearchFilter = keyof SearchFilters

export type SearchArgs = {
  query?: string
  limit?: number
  offset?: number
  source?: SearchSource
  sortMethod?: SearchSortMethod
  disableAnalytics?: boolean
  pageSize?: number
} & SearchFilters

const getMinMaxFromBpm = (bpm?: string) => {
  const bpmParts = bpm ? bpm.split('-') : [undefined, undefined]
  const bpmMin = bpmParts[0] ? parseFloat(bpmParts[0]) : undefined
  const bpmMax = bpmParts[1] ? parseFloat(bpmParts[1]) : bpmMin

  const bufferedBpmMin = bpmMin ? Math.round(bpmMin) - 0.5 : undefined
  const bufferedBpmMax = bpmMax ? Math.round(bpmMax) + 0.5 : undefined

  return [bufferedBpmMin, bufferedBpmMax]
}

export const getSearchResultsQueryKey = <T extends SearchCategory>({
  query,
  category,
  currentUserId,
  sortMethod,
  pageSize,
  ...filters
}: SearchArgs & { category: T; currentUserId: ID | null | undefined }) =>
  [
    QUERY_KEYS.search,
    category,
    query?.trim(),
    { currentUserId, sortMethod, pageSize, ...filters }
  ] as unknown as QueryKey<
    InfiniteData<
      T extends 'tracks'
        ? UserTrackMetadata[]
        : T extends 'users'
          ? UserMetadata[]
          : T extends 'albums' | 'playlists'
            ? UserCollectionMetadata[]
            : {
                tracks: UserTrackMetadata[]
                users: UserMetadata[]
                albums: UserCollectionMetadata[]
                playlists: UserCollectionMetadata[]
              }
    >
  >

export const SEARCH_PAGE_SIZE = 12

const getNextOffsetUnlessEmpty = (
  lastPage: unknown[],
  pages: unknown[][],
  pageSize: number
) => (lastPage.length === 0 ? undefined : pages.length * pageSize)

const useSearchQueryProps = <T>(
  {
    query: rawQuery = '',
    category,
    source = 'search results page',
    sortMethod,
    disableAnalytics,
    pageSize = SEARCH_PAGE_SIZE,
    ...filters
  }: SearchArgs & { category: SearchCategory },
  options?: QueryOptions
) => {
  const { data: currentUserId } = useCurrentUserId()
  const query = rawQuery.trim()
  const queryKeyArgs = {
    query,
    category,
    currentUserId,
    sortMethod,
    pageSize,
    ...filters
  }
  const { audiusSdk, getFeatureEnabled } = useQueryContext()
  const queryClient = useQueryClient()

  return {
    initialPageParam: 0,
    queryKey: getSearchResultsQueryKey(queryKeyArgs),
    queryFn: async ({
      pageParam
    }: {
      pageParam: any
    }): Promise<{
      tracks: UserTrackMetadata[]
      users: UserMetadata[]
      albums: UserCollectionMetadata[]
      playlists: UserCollectionMetadata[]
    }> => {
      const isUSDCEnabled = await getFeatureEnabled(FeatureFlags.USDC_PURCHASES)

      const kind = category as SearchKind

      if (!query && isEmpty(filters)) {
        return {
          tracks: [],
          users: [],
          albums: [],
          playlists: []
        }
      }

      const sdk = await audiusSdk()

      const [bpmMin, bpmMax] = getMinMaxFromBpm(filters.bpm)
      const key = formatMusicalKey(filters.key)
      const isTagsSearch = query?.[0] === '#'

      const searchParams = {
        kind,
        userId: OptionalId.parse(currentUserId),
        query: isTagsSearch ? query.slice(1) : query,
        limit: pageSize,
        offset: pageParam,
        includePurchaseable: isUSDCEnabled,
        bpmMin,
        bpmMax,
        key: key ? [key] : undefined,
        genre: filters.genre ? [filters.genre] : undefined,
        mood: filters.mood ? [filters.mood] : undefined,
        sortMethod,
        isVerified: filters.isVerified,
        hasDownloads: filters.hasDownloads,
        isPurchaseable: filters.isPremium
      }

      const { data } = isTagsSearch
        ? await sdk.search.searchTags(searchParams)
        : await sdk.search.search(searchParams)

      const { tracks, playlists, albums, users } = searchResultsFromSDK(
        data,
        queryClient
      )

      const primeSearchSlice = <
        T extends LineupData | UserMetadata | UserCollectionMetadata
      >(
        data: T[],
        category: SearchCategory
      ) => {
        queryClient.setQueryData(
          getSearchResultsQueryKey({
            ...queryKeyArgs,
            category
          }),
          // @ts-ignore search type is conditional on category, too verbose to inline
          (queryData: InfiniteData<T[]>): InfiniteData<T[]> => {
            const pages = [...((queryData?.pages as T[][]) ?? [])]
            const currentIndex = Math.floor(pageParam / pageSize)
            if (currentIndex > pages.length) return queryData
            pages[currentIndex] = data
            return {
              pages,
              pageParams: pages.map((_, i) => i * pageSize)
            }
          }
        )
      }

      const shouldPrimeCache = category === 'all'

      if (tracks?.length) {
        primeTrackData({ tracks, queryClient })
        if (shouldPrimeCache) {
          primeSearchSlice(
            tracks.map((t) => ({ id: t.track_id, type: EntityType.TRACK })),
            'tracks'
          )
        }
      }

      if (users?.length) {
        primeUserData({ users, queryClient })
        if (shouldPrimeCache) {
          primeSearchSlice(users, 'users')
        }
      }

      if (albums?.length || playlists?.length) {
        primeCollectionData({
          collections: [...albums, ...playlists],
          queryClient
        })
        if (albums?.length && shouldPrimeCache) {
          primeSearchSlice(albums, 'albums')
        }

        if (playlists?.length && shouldPrimeCache) {
          primeSearchSlice(playlists, 'playlists')
        }
      }

      const formattedTracks = tracks.map((track) => ({
        ...track,
        user: {
          ...((track as UserTrackMetadata).user ?? {}),
          user_id: track.owner_id
        }
      }))

      return {
        tracks: formattedTracks,
        users,
        albums,
        playlists
      }
    },
    select: (data: InfiniteData<T[]>) => {
      return data?.pages?.flat()
    },
    ...options,
    enabled: options?.enabled !== false
  }
}

export const useSearchAllResults = (
  searchArgs: SearchArgs,
  options?: QueryOptions
) => {
  const { pageSize = SEARCH_PAGE_SIZE } = searchArgs
  const queryProps = useSearchQueryProps(
    {
      ...searchArgs,
      category: 'all'
    },
    options
  )

  return useInfiniteQuery({
    ...queryProps,
    getNextPageParam: (
      _lastPage: {
        tracks: UserTrackMetadata[]
        users: UserMetadata[]
        albums: UserCollectionMetadata[]
        playlists: UserCollectionMetadata[]
      },
      pages
    ) => {
      return pages.length * pageSize
    },
    select: (data) => {
      return data?.pages?.reduce(
        (acc, page) => {
          return {
            tracks: [...acc?.tracks, ...page.tracks],
            users: [...acc?.users, ...page.users],
            albums: [...acc?.albums, ...page.albums],
            playlists: [...acc?.playlists, ...page.playlists]
          }
        },
        { tracks: [], users: [], albums: [], playlists: [] }
      )
    }
  })
}

export const useSearchTrackResults = (
  searchArgs: SearchArgs,
  options?: QueryOptions
) => {
  const { pageSize = SEARCH_PAGE_SIZE } = searchArgs
  const queryProps = useSearchQueryProps(
    {
      ...searchArgs,
      category: 'tracks',
      pageSize
    },
    options
  )

  const { data: currentUserId } = useCurrentUserId()
  const queryKey = getSearchResultsQueryKey({
    ...searchArgs,
    category: 'tracks',
    currentUserId,
    pageSize
  })

  const query = useInfiniteQuery({
    ...queryProps,
    queryKey,
    getNextPageParam: (lastPage: LineupData[], pages) =>
      getNextOffsetUnlessEmpty(lastPage, pages, pageSize),
    queryFn: async ({ pageParam }) => {
      const data = await queryProps.queryFn({ pageParam })
      return data.tracks.map((t) => ({
        id: t.track_id,
        type: EntityType.TRACK
      }))
    },
    select: (data) => {
      return data.pages.flat()
    }
  })

  const data = query.data ?? []
  const trackIds = data
    .filter((d) => d.type === EntityType.TRACK)
    .map((d) => d.id as ID)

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
    loadNextPage: makeLoadNextPage(query),
    queryKey,
    pageSize
  }
}

export const useSearchUserResults = (
  searchArgs: SearchArgs,
  options?: QueryOptions
) => {
  const { pageSize = SEARCH_PAGE_SIZE } = searchArgs
  const queryProps = useSearchQueryProps(
    {
      ...searchArgs,
      category: 'users'
    },
    options
  )

  const queryData = useInfiniteQuery({
    ...queryProps,
    getNextPageParam: (lastPage: UserMetadata[], pages) =>
      getNextOffsetUnlessEmpty(lastPage, pages, pageSize),
    queryFn: async ({ pageParam }) => {
      const data = await queryProps.queryFn({ pageParam })
      return data.users
    }
  }) as FlatUseInfiniteQueryResult<UserMetadata>

  const queryDataWithLoadNextPage = queryData as typeof queryData & {
    loadNextPage: () => void
  }
  queryDataWithLoadNextPage.loadNextPage = makeLoadNextPage(queryData)

  return queryDataWithLoadNextPage
}

export const useSearchAlbumResults = (
  searchArgs: SearchArgs,
  options?: QueryOptions
) => {
  const { pageSize = SEARCH_PAGE_SIZE } = searchArgs
  const queryProps = useSearchQueryProps<UserCollectionMetadata>(
    {
      ...searchArgs,
      category: 'albums'
    },
    options
  )

  const queryData = useInfiniteQuery({
    ...queryProps,
    getNextPageParam: (lastPage: UserCollectionMetadata[], pages) =>
      getNextOffsetUnlessEmpty(lastPage, pages, pageSize),
    queryFn: async ({ pageParam }) => {
      const data = await queryProps.queryFn({ pageParam })
      return data.albums
    }
  })

  const queryDataWithLoadNextPage = queryData as typeof queryData & {
    loadNextPage: () => void
  }
  queryDataWithLoadNextPage.loadNextPage = makeLoadNextPage(queryData)

  return queryDataWithLoadNextPage
}

export const useSearchPlaylistResults = (
  searchArgs: SearchArgs,
  options?: QueryOptions
) => {
  const { pageSize = SEARCH_PAGE_SIZE } = searchArgs
  const queryProps = useSearchQueryProps<UserCollectionMetadata>(
    {
      ...searchArgs,
      category: 'playlists'
    },
    options
  )

  const queryData = useInfiniteQuery({
    ...queryProps,
    getNextPageParam: (lastPage: UserCollectionMetadata[], pages) =>
      getNextOffsetUnlessEmpty(lastPage, pages, pageSize),
    queryFn: async ({ pageParam }) => {
      const data = await queryProps.queryFn({ pageParam })
      return data.playlists
    }
  })

  const queryDataWithLoadNextPage = queryData as typeof queryData & {
    loadNextPage: () => void
  }
  queryDataWithLoadNextPage.loadNextPage = makeLoadNextPage(queryData)

  return queryDataWithLoadNextPage
}
