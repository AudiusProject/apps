import React from 'react'

import type { ReactTestRenderer } from 'react-test-renderer'
import { act, create } from 'react-test-renderer'

import { AppTabBar } from './AppTabBar'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

jest.mock('react-native', () => ({
  Animated: { Value: class {} },
  StatusBar: { setHidden: jest.fn() },
  StyleSheet: { create: (styles: unknown) => styles }
}))
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useAnimatedStyle: (factory: () => unknown) => factory()
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 34 })
}))
jest.mock('app/components/bottom-tab-bar', () => ({
  BottomTabBar: 'BottomTabBar',
  BOTTOM_BAR_HEIGHT: 41,
  useFloatingTabBar: () => ({ pillBottom: 18 })
}))
jest.mock('app/components/core/BottomBarInsetContext', () => ({
  SetPlayBarVisibilityContext: jest
    .requireActual('react')
    .createContext(jest.fn())
}))
jest.mock('app/components/drawer', () => ({ getFullDrawerHeight: () => 874 }))
jest.mock('app/components/fold', () => ({
  useFoldLayout: () => ({ isWide: false })
}))
jest.mock('app/components/now-playing-drawer', () => ({
  NowPlayingDrawer: 'NowPlayingDrawer'
}))
jest.mock('app/components/ota-update-banner/OtaUpdateBanner', () => ({
  OtaUpdateBanner: 'OtaUpdateBanner'
}))
jest.mock('app/hooks/useDrawer', () => ({
  useDrawer: () => ({ isOpen: false, onClose: jest.fn() })
}))
jest.mock('../app-drawer-screen/LeftNavPinContext', () => ({
  useLeftNavPin: () => ({ isNowPlayingCollapsed: false })
}))
jest.mock('./TabBarAutoHideContext', () => ({
  useTabBarHiddenProgress: () => ({ value: 1 })
}))

describe('AppTabBar', () => {
  it('lets taps through to the play bar that collapses into its row', () => {
    let tabBar: ReactTestRenderer | undefined
    act(() => {
      tabBar = create(<AppTabBar {...({} as any)} />)
    })

    const row = tabBar?.root.findByType('BottomTabBar' as any).parent

    expect(row?.props.pointerEvents).toBe('box-none')
  })
})
