import { Flex, Text } from '@audius/harmony'

import { ExternalTextLink } from 'components/link/ExternalTextLink'

const SOLANA_USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

const messages = {
  title: 'Get USDC on Solana via Bitpont',
  instructions:
    'Bitpont opens in a new tab and may charge 0.40% in addition to network fees. Check the current token, route, minimum output and total fees before approving any swap or bridge. Get USDC in your own wallet first. Keep SOL for network fees, then check your wallet balance and send only USDC on Solana to the Audius address above.',
  swap: 'Swap SOL for USDC on Solana',
  swapUsdt: 'Swap USDT for USDC on Solana',
  bridge: 'Bridge USDC from Base to Solana',
  bridgeBnb: 'Bridge Binance-Peg USDC from BNB Smart Chain to Solana'
}

type USDCFundingOptionsProps = {
  environment: string
  usdcMint: string
}

export const USDCFundingOptions = ({
  environment,
  usdcMint
}: USDCFundingOptionsProps) => {
  if (environment !== 'production' || usdcMint !== SOLANA_USDC_MINT) {
    return null
  }

  return (
    <details>
      <summary css={{ cursor: 'pointer' }}>
        <Text variant='body' size='s' tag='span'>
          {messages.title}
        </Text>
      </summary>
      <Flex column gap='s' pt='s' alignItems='flex-start'>
        <Text variant='body' size='s' color='subdued'>
          {messages.instructions}
        </Text>
        <ExternalTextLink
          to='https://www.bitpont.com/swap/sol/usdc/'
          variant='visible'
          showUnderline
        >
          {messages.swap}
        </ExternalTextLink>
        <ExternalTextLink
          to='https://www.bitpont.com/swap/usdt/usdc/'
          variant='visible'
          showUnderline
        >
          {messages.swapUsdt}
        </ExternalTextLink>
        <ExternalTextLink
          to='https://www.bitpont.com/bridge/base/usdc/solana/usdc/'
          variant='visible'
          showUnderline
        >
          {messages.bridge}
        </ExternalTextLink>
        <ExternalTextLink
          to='https://www.bitpont.com/bridge/evm-56/usdc/solana/usdc/'
          variant='visible'
          showUnderline
        >
          {messages.bridgeBnb}
        </ExternalTextLink>
      </Flex>
    </details>
  )
}
