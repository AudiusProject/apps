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
}

export const LeftNavPinContext = createContext<LeftNavPin>({
  isWideLandscape: false,
  canPin: false,
  isPinned: false,
  togglePinned: () => {}
})

export const useLeftNavPinState = (): LeftNavPin => {
  const { width, height } = useWindowDimensions()
  const hasTrack = !!useSelector(getTrackId)
  const hasAccount = useHasAccount()
  const [prefersPinned, setPrefersPinned] = useState(true)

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

  const canPin = isWideLandscape && !hasTrack

  const isPinned = canPin && prefersPinned

  return useMemo(
    () => ({ isWideLandscape, canPin, isPinned, togglePinned }),
    [isWideLandscape, canPin, isPinned, togglePinned]
  )
}

export const useLeftNavPin = () => useContext(LeftNavPinContext)
