// @vitest-environment jsdom
import { createElement } from 'react'
import type { ReactNode } from 'react'

import {
  QueryClient,
  QueryClientProvider,
  QueryObserver
} from '@tanstack/react-query'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useQueries } from './useQueries'

const makeQueries = (count: number) =>
  Array.from({ length: count }, (_, id) => ({
    queryKey: ['track', id],
    queryFn: async () => ({ id })
  }))

const render = (queries: ReturnType<typeof makeQueries> | undefined) => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, experimental_prefetchInRender: true }
    }
  })
  return renderHook(() => useQueries({ queries }), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children)
  })
}

describe('useQueries', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('returns the data of every query in order once they all load', async () => {
    const { result } = render(makeQueries(3))
    expect(result.current.isPending).toBe(true)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([{ id: 0 }, { id: 1 }, { id: 2 }])
  })

  it('stays pending without queries', () => {
    const { result } = render(undefined)
    expect(result.current.isPending).toBe(true)
    expect(result.current.data).toBeUndefined()
  })

  it('does not register every property on every query while a long queue loads', async () => {
    const trackProp = vi.spyOn(QueryObserver.prototype, 'trackProp')
    const { result } = render(makeQueries(100))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(trackProp).not.toHaveBeenCalled()
  })
})
