import { render, screen } from '@testing-library/react-native'
import { Platform, View } from 'react-native'
import { FadeIn } from 'react-native-reanimated'

import { ScreenContext } from './ScreenContextProvider'
import { ScreenPrimaryContent } from './ScreenPrimaryContent'

jest.mock('./hooks/useIsScreenReady', () => ({}))
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  FadeIn: 'FadeIn'
}))

afterEach(() => jest.restoreAllMocks())

const content = { props: { testID: 'content' } }
const fadedContent = {
  type: 'AnimatedView',
  props: { entering: FadeIn },
  children: [content]
}

it.each([
  ['ios', false, fadedContent],
  ['android', false, content],
  ['ios', true, content],
  ['android', true, content]
] as const)(
  'renders the entrance on %s with skeleton=%s',
  (os, hasSkeleton, expected) => {
    jest.replaceProperty(Platform, 'OS', os)
    const setIsPrimaryContentReady = jest.fn()
    const renderContent = (isScreenReady: boolean) => (
      <ScreenContext.Provider
        value={{
          isScreenReady,
          isPrimaryContentReady: false,
          setIsPrimaryContentReady
        }}
      >
        <ScreenPrimaryContent
          skeleton={hasSkeleton ? <View testID='skeleton' /> : undefined}
        >
          <View testID='content' />
        </ScreenPrimaryContent>
      </ScreenContext.Provider>
    )

    const { rerender } = render(renderContent(false))
    const skeleton = expect.objectContaining({
      props: expect.objectContaining({ testID: 'skeleton' }),
      children: null
    })
    expect(screen.toJSON()).toEqual(hasSkeleton ? skeleton : null)
    expect(setIsPrimaryContentReady).not.toHaveBeenCalled()

    rerender(renderContent(true))
    expect(screen.toJSON()).toMatchObject(expected)
    expect(screen.queryByTestId('skeleton')).toBeNull()
    expect(setIsPrimaryContentReady).toHaveBeenCalledWith(true)
  }
)
