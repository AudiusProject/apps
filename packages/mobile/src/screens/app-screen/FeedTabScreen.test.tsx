import type { ReactElement } from 'react'

import { render } from '@testing-library/react-native'

import { FeedTabScreen } from './FeedTabScreen'

let mockTab = 'FOR_YOU'

jest.mock('./createAppTabScreenStack', () => ({
  createAppTabScreenStack:
    (baseScreen: (stack: object) => ReactElement) => () =>
      baseScreen({ Screen: 'Screen' })
}))
jest.mock('app/screens/feed-screen', () => ({ FeedScreen: 'FeedScreen' }))
jest.mock('./MobileRootHeader', () => ({
  MobileRootHeader: 'MobileRootHeader'
}))
jest.mock('app/screens/feed-screen/FeedFilterButton', () => ({
  FeedFilterButton: 'FeedFilterButton'
}))
jest.mock('@audius/common/api', () => ({ useFeedTab: () => [mockTab] }))
jest.mock('@audius/common/models', () => ({ FeedTab: { FOR_YOU: 'FOR_YOU' } }))

it.each(['FOR_YOU', 'LATEST'])(
  'registers the transparent %s Feed header before the screen mounts',
  (tab) => {
    mockTab = tab
    const { options } = FeedTabScreen().props
    expect(options).toMatchObject({
      headerShown: true,
      headerTransparent: true,
      header: expect.any(Function)
    })
    const { root } = render(options.header())
    expect(root.props.title).toBe('Your Feed')
    expect(root.children).toHaveLength(tab === 'LATEST' ? 1 : 0)
  }
)
