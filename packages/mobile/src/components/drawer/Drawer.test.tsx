import React from 'react'

import { Animated } from 'react-native'
import type { ReactTestRenderer } from 'react-test-renderer'
import { act, create } from 'react-test-renderer'

import Drawer from './Drawer'

const FRAME_MS = 16
const SCREEN_HEIGHT = 874

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

jest.mock('react-native', () => {
  const Actual = jest.requireActual(
    'react-native/Libraries/Animated/AnimatedImplementation'
  ).default
  return {
    Animated: {
      View: 'AnimatedView',
      Value: Actual.Value,
      spring: (value: unknown, config: object) =>
        Actual.spring(value, { ...config, useNativeDriver: false })
    },
    Keyboard: { isVisible: () => false, dismiss: jest.fn() },
    PanResponder: { create: () => ({ panHandlers: {} }) },
    Platform: { OS: 'ios' },
    TouchableWithoutFeedback: 'TouchableWithoutFeedback',
    View: 'View'
  }
})
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ top: 62, bottom: 34 })
}))
jest.mock('app/hooks/useAndroidBackHandler', () => ({
  useAndroidBackHandler: jest.fn()
}))
jest.mock('app/styles', () => ({ makeStyles: () => () => ({}) }))
jest.mock('app/utils/animation', () => ({ attachToDy: jest.fn() }))
jest.mock('./DrawerHeader', () => ({ DrawerHeader: 'DrawerHeader' }))
jest.mock('./constants', () => ({
  getFullDrawerHeight: () => 874,
  useFullDrawerHeight: () => 874
}))

describe('Drawer', () => {
  let now = 0
  let frames: Array<() => void> = []
  let drawer: ReactTestRenderer | undefined

  const runFrames = (duration: number) => {
    const end = now + duration
    while (now < end) {
      now += FRAME_MS
      const pending = frames
      frames = []
      pending.forEach((frame) => frame())
    }
  }

  beforeEach(() => {
    now = 0
    frames = []
    jest.spyOn(Date, 'now').mockImplementation(() => now)
    jest
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation(((frame: () => void) =>
        frames.push(frame)) as typeof requestAnimationFrame)
  })

  afterEach(() => {
    act(() => drawer?.unmount())
    jest.restoreAllMocks()
  })

  const openDrawer = (translationAnim: Animated.Value) => {
    act(() => {
      drawer = create(
        <Drawer
          isOpen
          onClose={jest.fn()}
          translationAnim={translationAnim}
          disableSafeAreaView
          shouldBackgroundDim={false}
        >
          {null}
        </Drawer>
      )
    })
    act(() => {
      drawer?.root
        .findAll((node) => Boolean(node.props.onLayout))[0]
        .props.onLayout({ nativeEvent: { layout: { height: SCREEN_HEIGHT } } })
    })
  }

  it('comes to rest soon after sliding open, so its buttons take taps', () => {
    const translationAnim = new Animated.Value(SCREEN_HEIGHT)
    let position = SCREEN_HEIGHT
    translationAnim.addListener(({ value }) => {
      position = value
    })
    openDrawer(translationAnim)

    runFrames(600)

    expect(position).toBe(0)
    expect(frames).toHaveLength(0)
  })
})
