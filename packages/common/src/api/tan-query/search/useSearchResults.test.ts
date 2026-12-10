import { describe, expect, it } from 'vitest'

import { getSearchAutocompleteQueryKey } from './useSearchAutocomplete'
import { getSearchResultsQueryKey } from './useSearchResults'

describe('getSearchResultsQueryKey', () => {
  it('ignores leading and trailing whitespace in the query', () => {
    const args = { category: 'users' as const, currentUserId: 1, pageSize: 12 }
    expect(getSearchResultsQueryKey({ ...args, query: ' As ' })).toEqual(
      getSearchResultsQueryKey({ ...args, query: 'As' })
    )
  })

  it('differs between signed out and signed in', () => {
    const args = { category: 'users' as const, query: 'As', pageSize: 12 }
    expect(
      getSearchResultsQueryKey({ ...args, currentUserId: null })
    ).not.toEqual(getSearchResultsQueryKey({ ...args, currentUserId: 1 }))
  })
})

describe('getSearchAutocompleteQueryKey', () => {
  it('ignores leading and trailing whitespace in the query', () => {
    expect(getSearchAutocompleteQueryKey(1, { query: 'As ' })).toEqual(
      getSearchAutocompleteQueryKey(1, { query: 'As' })
    )
  })
})
