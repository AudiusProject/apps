import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'

import { useHasAccount } from '@audius/common/api'
import { playbackSelectors } from '@audius/common/store'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useWindowDimensions } from 'react-native'
import { useSelector } from 'react-redux'

import { WIDE_LAYOUT_MIN_WIDTH } from 'app/components/fold'

const { getTrackId } = playbackSelectors

const STORAGE_KEY = 'LEFT_NAV_PINNED'

export const LEFT_NAV_PINNED_WIDTH = 280

type LeftNavPin = {
  isWideLandscape: boolean
  canPin: boolean
  isPinned: boolean
  togglePinned: () => void
  isNowPlayingCollapsed: boolean
  setNowPlayingCollapsed: (collapsed: boolean) => void
}

export const LeftNavPinContext = createContext<LeftNavPin>({
  isWideLandscape: false,
  canPin: false,
  isPinned: false,
  togglePinned: () => {},
  isNowPlayingCollapsed: false,
  setNowPlayingCollapsed: () => {}
})

export const useLeftNavPinState = (): LeftNavPin => {
  const { width, height } = useWindowDimensions()
  const hasTrack = !!useSelector(getTrackId)
  const hasAccount = useHasAccount()
  const [prefersPinned, setPrefersPinned] = useState(true)
  const [isNowPlayingCollapsed, setNowPlayingCollapsed] = useState(false)

  useEffect(() => {
    if (!hasTrack) setNowPlayingCollapsed(false)
  }, [hasTrack])

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored !== null) setPrefersPinned(stored === 'true')
    })
  }, [])

  const togglePinned = useCallback(() => {
    const next = !prefersPinned
    setPrefersPinned(next)
    AsyncStorage.setItem(STORAGE_KEY, String(next))
  }, [prefersPinned])

  const isWideLandscape =
    hasAccount && width >= WIDE_LAYOUT_MIN_WIDTH && width > height

  const canPin = isWideLandscape && (!hasTrack || isNowPlayingCollapsed)

  const isPinned = canPin && prefersPinned

  return useMemo(
    () => ({
      isWideLandscape,
      canPin,
      isPinned,
      togglePinned,
      isNowPlayingCollapsed,
      setNowPlayingCollapsed
    }),
    [isWideLandscape, canPin, isPinned, togglePinned, isNowPlayingCollapsed]
  )
}

export const useLeftNavPin = () => useContext(LeftNavPinContext)
