import { useMemo } from 'react'

import { useQueries as useTanQueries } from '@tanstack/react-query'
import type {
  QueriesOptions,
  QueryClient,
  UseQueryResult
} from '@tanstack/react-query'

import { combineQueryResults } from './combineQueryResults'

type UseQueriesConfig<
  T extends Array<any>,
  TCombinedResult = UseQueryResult<T, Error>
> = {
  queries?: readonly [...QueriesOptions<T>]
  combine?: (result: TCombinedResult[]) => TCombinedResult
}

const NEVER_RESOLVES = [
  {
    queryKey: ['never-resolves'],
    queryFn: () => new Promise(() => {})
  }
]

export function useQueries<T extends Array<any>>(
  { queries, ...options }: UseQueriesConfig<T>,
  queryClient?: QueryClient
) {
  const queriesWithoutPropTracking = useMemo(
    () =>
      (queries ?? NEVER_RESOLVES).map((query) => ({
        notifyOnChangeProps: 'all',
        ...query
      })),
    [queries]
  )

  return useTanQueries(
    {
      queries: queriesWithoutPropTracking as unknown as readonly [
        ...QueriesOptions<T>
      ],
      // @ts-expect-error
      combine: combineQueryResults<T>,
      ...options
    },
    queryClient
  )
}
