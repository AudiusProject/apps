import { describe, expect } from 'vitest'

import { fireEvent, it, render, screen } from 'test/test-utils'

import { USDCFundingOptions } from './USDCFundingOptions'

const usdcMint = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

describe('USDCFundingOptions', () => {
  it('keeps the third-party options collapsed and discloses fees', () => {
    render(<USDCFundingOptions environment='production' usdcMint={usdcMint} />)

    const details = screen
      .getByText('Get USDC on Solana via Bitpont')
      .closest('details')
    expect(details).toBeInTheDocument()
    expect(details).not.toHaveAttribute('open')
    expect(screen.getByText(/may charge fees/)).toBeInTheDocument()
    expect(screen.getByText(/send it on Solana/)).toBeInTheDocument()
  })

  it('links to fixed Solana USDC destinations without wallet parameters', () => {
    render(<USDCFundingOptions environment='production' usdcMint={usdcMint} />)

    expect(
      screen.getByText('Swap SOL for USDC on Solana').closest('a')
    ).toHaveAttribute('href', 'https://www.bitpont.com/swap/sol/usdc/')
    expect(
      screen.getByText('Bridge USDC from Base to Solana').closest('a')
    ).toHaveAttribute(
      'href',
      'https://www.bitpont.com/bridge/base/usdc/solana/usdc/'
    )
  })

  it('keeps both routes behind the external link warning', () => {
    render(<USDCFundingOptions environment='production' usdcMint={usdcMint} />)
    fireEvent.click(screen.getByText('Get USDC on Solana via Bitpont'))

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(2)
    for (const link of links) {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noreferrer')
      // The Audius warning must cancel direct navigation to each provider URL.
      expect(fireEvent.click(link)).toBe(false)
    }
  })

  it('does not offer mainnet funding in development', () => {
    render(<USDCFundingOptions environment='development' usdcMint={usdcMint} />)
    expect(screen.queryByText(/via Bitpont/)).not.toBeInTheDocument()
  })

  it('does not offer funding for another mint', () => {
    render(
      <USDCFundingOptions environment='production' usdcMint='other-mint' />
    )
    expect(screen.queryByText(/via Bitpont/)).not.toBeInTheDocument()
  })
})
