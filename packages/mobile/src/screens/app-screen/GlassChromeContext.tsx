import type { ReactNode } from 'react'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState
} from 'react'

import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import {
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withSpring,
  useReducedMotion
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnUI } from 'react-native-worklets'

import {
  boundedScrollY,
  compactFadeProgress,
  nextHiddenProgress
} from './chromeProgress'

const MIN_HEADER_TOP_INSET = 12

export const useHeaderTopInset = () =>
  Math.max(useSafeAreaInsets().top, MIN_HEADER_TOP_INSET)

type GlassChromeContextValue = {
  headerHeight: number
  subHeaderHeight: number
  setHeaderHeight: (height: number) => void
  setSubHeaderHeight: (height: number) => void
  scrollY: SharedValue<number>
  hidden: SharedValue<number>
  previousY: SharedValue<number>
  activeList: {
    current: NativeSyntheticEvent<NativeScrollEvent>['target'] | null
  }
}

const ESTIMATED_HEADER_ROW_HEIGHT = 56

const GlassChromeContext = createContext<GlassChromeContextValue | undefined>(
  undefined
)

export const GlassChromeProvider = (props: { children: ReactNode }) => {
  const topInset = useHeaderTopInset()

  const [headerHeight, setHeaderHeightState] = useState(
    () => topInset + ESTIMATED_HEADER_ROW_HEIGHT
  )
  const [subHeaderHeight, setSubHeaderHeightState] = useState(0)
  const scrollY = useSharedValue(0)
  const hidden = useSharedValue(0)
  const activeList = useRef<
    NativeSyntheticEvent<NativeScrollEvent>['target'] | null
  >(null)
  const previousY = useSharedValue(0)
  const headerRowHeight = headerHeight - topInset

  const reduceMotion = useReducedMotion()
  useAnimatedReaction(
    () => scrollY.value,
    (current) => {
      hidden.value = reduceMotion
        ? 0
        : nextHiddenProgress(
            hidden.value,
            previousY.value,
            current,
            headerRowHeight
          )
      previousY.value = current
    },
    [headerRowHeight, reduceMotion]
  )

  const setHeaderHeight = useCallback((height: number) => {
    setHeaderHeightState((current) =>
      Math.abs(current - height) < 1 ? current : height
    )
  }, [])

  const setSubHeaderHeight = useCallback((height: number) => {
    setSubHeaderHeightState((current) =>
      Math.abs(current - height) < 1 ? current : height
    )
  }, [])

  const value = useMemo(
    () => ({
      headerHeight,
      subHeaderHeight,
      setHeaderHeight,
      setSubHeaderHeight,
      scrollY,
      hidden,
      previousY,
      activeList
    }),
    [
      headerHeight,
      subHeaderHeight,
      setHeaderHeight,
      setSubHeaderHeight,
      scrollY,
      hidden,
      previousY
    ]
  )

  return (
    <GlassChromeContext.Provider value={value}>
      {props.children}
    </GlassChromeContext.Provider>
  )
}

const useGlassChrome = () => {
  const context = useContext(GlassChromeContext)
  if (!context) {
    throw new Error(
      'Glass chrome hooks must be used inside a <GlassChromeProvider>'
    )
  }
  return context
}

export const useRootHeaderHeight = () => useGlassChrome().headerHeight

export const useSubHeaderHeight = () => useGlassChrome().subHeaderHeight

export const useGlassHeaderInset = () => {
  const { headerHeight, subHeaderHeight } = useGlassChrome()
  return headerHeight + subHeaderHeight
}

export const useSetRootHeaderHeight = () => useGlassChrome().setHeaderHeight

export const useSetSubHeaderHeight = () => useGlassChrome().setSubHeaderHeight

export const useGlassScrollY = () => useGlassChrome().scrollY

export const useChromeHiddenProgress = () => useGlassChrome().hidden

export const useHeaderScrollOffset = () => {
  const scrollY = useGlassScrollY()
  const { headerHeight, subHeaderHeight } = useGlassChrome()
  const max = headerHeight + subHeaderHeight
  return useDerivedValue(() => Math.min(scrollY.value, max))
}

export const useCompactTitleProgress = () => {
  const scrollY = useGlassScrollY()
  const { headerHeight } = useGlassChrome()
  const topInset = useHeaderTopInset()
  const end = headerHeight - topInset
  return useDerivedValue(() => compactFadeProgress(scrollY.value, end))
}

export const useCompactControlsProgress = () => {
  const scrollY = useGlassScrollY()
  const { headerHeight, subHeaderHeight } = useGlassChrome()
  const topInset = useHeaderTopInset()
  const end = headerHeight - topInset + subHeaderHeight / 2
  return useDerivedValue(() => compactFadeProgress(scrollY.value, end))
}

export const useCompactProgressAt = (end: number) => {
  const scrollY = useGlassScrollY()
  return useDerivedValue(() =>
    end > 0 ? compactFadeProgress(scrollY.value, end) : 0
  )
}

export const useSyncGlassScroll = () => {
  const { scrollY, previousY } = useGlassChrome()
  return useCallback(
    (offset: number) => {
      previousY.value = offset
      scrollY.value = offset
    },
    [scrollY, previousY]
  )
}

export const useGlassScrollHandler = () => {
  const { scrollY, activeList } = useGlassChrome()
  return useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      activeList.current = event.target
      const { contentOffset, contentSize, layoutMeasurement, contentInset } =
        event.nativeEvent
      scrollY.value = boundedScrollY(
        contentOffset.y,
        contentSize.height + (contentInset?.bottom ?? 0),
        layoutMeasurement.height
      )
    },
    [scrollY, activeList]
  )
}

// Only the list that supplied the last chrome offset can settle the bar.
// A subsequent scroll assignment interrupts the spring immediately.
export const useSettleChrome = () => {
  const chrome = useContext(GlassChromeContext)
  return useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!chrome || chrome.activeList.current !== event.target) return
      const { hidden } = chrome
      scheduleOnUI(() => {
        'worklet'
        if (hidden.value > 0 && hidden.value < 1) {
          hidden.value = withSpring(Math.round(hidden.value), {
            damping: 30,
            stiffness: 320,
            overshootClamping: true
          })
        }
      })
    },
    [chrome]
  )
}
