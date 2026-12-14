// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { useCoinBalance } from '../api'

import { useFormattedCoinBalance } from './useFormattedCoinBalance'

vi.mock('../api', () => ({
  useCoinBalance: vi.fn(() => ({ data: null, isPending: false }))
}))
vi.mock('../api/tan-query/coins/useFanClub', () => ({
  useFanClub: () => ({ data: null, isPending: false })
}))

afterEach(cleanup)

it.each([
  [undefined, true, true],
  [{ includeExternalWallets: false }, false, true],
  [{ includeStaked: false }, true, false]
] as const)(
  'selects the requested balance sources for %j',
  (options, includeExternalWallets, includeStaked) => {
    renderHook(() => useFormattedCoinBalance('mint', options))

    expect(useCoinBalance).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mint: 'mint',
        includeExternalWallets,
        includeStaked
      })
    )
  }
)
