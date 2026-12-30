import type { ReactElement } from 'react'

import { fireEvent, render } from '@testing-library/react-native'

import { getFeedControlsLayout } from 'app/screens/feed-screen/FeedTabs'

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
const mockCommit = jest.fn()
jest.mock('app/screens/feed-screen/useFeedSelection', () => ({
  useFeedSelection: () => ({ feedTab: mockTab, commitTab: mockCommit })
}))
jest.mock('@audius/common/models', () => ({
  FeedTab: { FOR_YOU: 'FOR_YOU', LATEST: 'LATEST' }
}))
jest.mock('app/hooks/useContentWidth', () => ({ useContentWidth: () => 390 }))
jest.mock('../app-drawer-screen', () => ({
  useLeftNavPin: () => ({ canPin: false, isPinned: false })
}))
jest.mock('./GlassChromeContext', () => ({
  useGlassScrollY: () => ({ value: 0 }),
  useHeaderTopInset: () => 12
}))
jest.mock('app/styles', () => ({ makeStyles: () => () => ({}) }))
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  useReducedMotion: () => false,
  useAnimatedStyle: (style: () => object) => style()
}))

it('keeps the selector inline when it fits and stacks it for narrow panes or large text', () => {
  expect(getFeedControlsLayout(360, 1, false).stacked).toBe(false)
  expect(getFeedControlsLayout(320, 1, false).stacked).toBe(true)
  expect(getFeedControlsLayout(390, 1.4, false).stacked).toBe(true)
})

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
    const { getByRole, getAllByRole } = render(
      root.props.pinnedControls.content
    )
    expect(getAllByRole('radio')).toHaveLength(2)
    const label = tab === 'LATEST' ? 'For You' : 'Latest'
    fireEvent.press(getByRole('radio', { name: label }))
    expect(mockCommit).toHaveBeenLastCalledWith(
      tab === 'LATEST' ? 'FOR_YOU' : 'LATEST'
    )
  }
)
