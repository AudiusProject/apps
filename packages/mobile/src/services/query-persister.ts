import { QUERY_KEYS } from '@audius/common/api'
import { EntityType } from '@audius/sdk'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import type {
  PersistedClient,
  PersistQueryClientOptions
} from '@tanstack/react-query-persist-client'

import { localStoragePreloadPromise } from 'app/services/local-storage'
import { queryClient } from 'app/services/query-client'

const QUERY_CACHE_BUSTER = 'v2'
const QUERY_CACHE_STORAGE_KEY = 'tanquery-cache'
const QUERY_CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24

const LINEUP_QUERY_KEYS: readonly string[] = [
  QUERY_KEYS.trending,
  QUERY_KEYS.feed
]

const PERSIST_QUERY_KEY_ALLOWLIST: ReadonlySet<string> = new Set([
  QUERY_KEYS.account,
  QUERY_KEYS.accountUser,
  QUERY_KEYS.walletAddresses,

  QUERY_KEYS.user,
  QUERY_KEYS.track,
  QUERY_KEYS.collection,

  QUERY_KEYS.feedTab,
  QUERY_KEYS.feedFilter,

  QUERY_KEYS.trendingIds,
  ...LINEUP_QUERY_KEYS
])

type ReferencedEntityIds = {
  trackIds: Set<number>
  collectionIds: Set<number>
  userIds: Set<number>
}

type LineupEntry = { id?: unknown; type?: unknown }

let referencedEntityIds: ReferencedEntityIds | null = null

const isCollectionEntry = (entry: LineupEntry) =>
  entry.type === EntityType.PLAYLIST

const getReferencedEntityIds = (): ReferencedEntityIds => {
  if (referencedEntityIds) return referencedEntityIds

  const trackIds = new Set<number>()
  const collectionIds = new Set<number>()
  const userIds = new Set<number>()
  const queryCache = queryClient.getQueryCache()

  for (const lineupKey of LINEUP_QUERY_KEYS) {
    for (const query of queryCache.findAll({ queryKey: [lineupKey] })) {
      const data = query.state.data as { pages?: unknown[] } | undefined
      const firstPage = data?.pages?.[0]
      if (!Array.isArray(firstPage)) continue
      for (const entry of firstPage as LineupEntry[]) {
        if (typeof entry?.id !== 'number') continue
        if (isCollectionEntry(entry)) collectionIds.add(entry.id)
        else trackIds.add(entry.id)
      }
    }
  }

  for (const collectionId of collectionIds) {
    const collection = queryClient.getQueryData<{
      playlist_owner_id?: number
    }>([QUERY_KEYS.collection, collectionId])
    if (collection?.playlist_owner_id) {
      userIds.add(collection.playlist_owner_id)
    }
  }

  for (const trackId of trackIds) {
    const track = queryClient.getQueryData<{ owner_id?: number }>([
      QUERY_KEYS.track,
      trackId
    ])
    if (track?.owner_id) userIds.add(track.owner_id)
  }

  const account = queryClient.getQueryData<{ userId?: number | null }>([
    QUERY_KEYS.account,
    QUERY_KEYS.accountUser
  ])
  if (account?.userId) userIds.add(account.userId)

  referencedEntityIds = { trackIds, collectionIds, userIds }
  Promise.resolve().then(() => {
    referencedEntityIds = null
  })
  return referencedEntityIds
}

const ENTITY_ID_SETS: Record<string, keyof ReferencedEntityIds> = {
  [QUERY_KEYS.track]: 'trackIds',
  [QUERY_KEYS.collection]: 'collectionIds',
  [QUERY_KEYS.user]: 'userIds'
}

type InfiniteDataShape = { pages: unknown[]; pageParams: unknown[] }

const isInfiniteData = (data: unknown): data is InfiniteDataShape =>
  !!data &&
  typeof data === 'object' &&
  Array.isArray((data as InfiniteDataShape).pages) &&
  Array.isArray((data as InfiniteDataShape).pageParams)

export const keepFirstPageOnly = (client: PersistedClient): PersistedClient => {
  const queries = client.clientState.queries.map((query) => {
    const data = query.state.data
    if (!isInfiniteData(data) || data.pages.length <= 1) return query
    return {
      ...query,
      state: {
        ...query.state,
        data: {
          pages: data.pages.slice(0, 1),
          pageParams: data.pageParams.slice(0, 1)
        }
      }
    }
  })
  return { ...client, clientState: { ...client.clientState, queries } }
}

const earlyCacheRead = localStoragePreloadPromise
  .catch(() => undefined)
  .then(() => AsyncStorage.getItem(QUERY_CACHE_STORAGE_KEY))
let isEarlyCacheReadUsed = false

const persisterStorage = {
  getItem: (key: string) => {
    if (key === QUERY_CACHE_STORAGE_KEY && !isEarlyCacheReadUsed) {
      isEarlyCacheReadUsed = true
      return earlyCacheRead
    }
    return AsyncStorage.getItem(key)
  },
  setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
  removeItem: (key: string) => AsyncStorage.removeItem(key)
}

const queryClientPersister = createAsyncStoragePersister({
  storage: persisterStorage,
  key: QUERY_CACHE_STORAGE_KEY,
  throttleTime: 5000,
  serialize: (client) => JSON.stringify(keepFirstPageOnly(client))
})

export const queryClientPersistOptions: Omit<
  PersistQueryClientOptions,
  'queryClient'
> = {
  persister: queryClientPersister,
  buster: QUERY_CACHE_BUSTER,
  maxAge: QUERY_CACHE_MAX_AGE_MS,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) => {
      const topKey = query.queryKey?.[0]
      if (typeof topKey !== 'string') return false
      if (!PERSIST_QUERY_KEY_ALLOWLIST.has(topKey)) return false
      if (query.state.status !== 'success') return false

      const entitySet = ENTITY_ID_SETS[topKey]
      if (entitySet) {
        const id = query.queryKey[1]
        if (typeof id !== 'number') return false
        return getReferencedEntityIds()[entitySet].has(id)
      }
      return true
    }
  }
}
