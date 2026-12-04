import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'

import { playbackSelectors } from '@audius/common/store'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useWindowDimensions } from 'react-native'
import { useSelector } from 'react-redux'

import { WIDE_LAYOUT_MIN_WIDTH } from 'app/components/fold'

const { getTrackId } = playbackSelectors

const STORAGE_KEY = 'LEFT_NAV_PINNED'

export const LEFT_NAV_PINNED_WIDTH = 280

type LeftNavPin = {
  canPin: boolean
  isPinned: boolean
  togglePinned: () => void
}

export const LeftNavPinContext = createContext<LeftNavPin>({
  canPin: false,
  isPinned: false,
  togglePinned: () => {}
})

export const useLeftNavPinState = (): LeftNavPin => {
  const { width, height } = useWindowDimensions()
  const hasTrack = !!useSelector(getTrackId)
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

  const canPin = width >= WIDE_LAYOUT_MIN_WIDTH && width > height && !hasTrack

  const isPinned = canPin && prefersPinned

  return useMemo(
    () => ({ canPin, isPinned, togglePinned }),
    [canPin, isPinned, togglePinned]
  )
}

export const useLeftNavPin = () => useContext(LeftNavPinContext)
