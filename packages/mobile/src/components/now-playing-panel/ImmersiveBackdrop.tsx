import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import type { Color, ID, Track } from '@audius/common/models'
import { averageColorSelectors } from '@audius/common/store'
import type { CommonState } from '@audius/common/store'
import type { Nullable } from '@audius/common/utils'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { StyleSheet, View } from 'react-native'
import {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming
} from 'react-native-reanimated'
import { useSelector } from 'react-redux'

import { ThemeProvider } from '@audius/harmony-native'
import type { ResolvedThemeName } from 'app/utils/theme'
import { ThemeOverrideContext, useResolvedThemeName } from 'app/utils/theme'

import { Visualizer } from './Visualizer'

const { getDominantColorsByTrack } = averageColorSelectors

export const UNPLAYED_WAVEFORM_COLOR = 'rgba(255,255,255,0.45)'
const VISUALIZER_PREFERENCE_KEY = 'now-playing-visualizer'
const TINT_COLOR_COUNT = 3
const MIN_TINT_CHROMA = 40
const BEAT_SCALE = 0.035
const DROP_SCALE = 0.09

const toDarkTheme = (name: ResolvedThemeName): ResolvedThemeName =>
  name === 'matrix'
    ? name
    : name.startsWith('classic')
      ? 'classic-dark'
      : 'default-dark'

type ImmersiveThemeProps = {
  enabled: boolean
  children: ReactNode
}

export const ImmersiveTheme = ({ enabled, children }: ImmersiveThemeProps) => {
  const themeName = useResolvedThemeName()
  const name = enabled ? toDarkTheme(themeName) : themeName

  return (
    <ThemeOverrideContext.Provider value={enabled ? name : null}>
      <ThemeProvider themeName={name}>{children}</ThemeProvider>
    </ThemeOverrideContext.Provider>
  )
}

export const useArtworkPulse = () => {
  const pulse = useSharedValue(0)
  const handlePulse = useCallback(
    (strength: number, isDrop: boolean) => {
      const amount = strength * (isDrop ? DROP_SCALE : BEAT_SCALE)
      pulse.value = withSequence(
        withTiming(amount, { duration: 60 }),
        withTiming(0, { duration: isDrop ? 900 : 260 })
      )
    },
    [pulse]
  )
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value }]
  }))

  return { pulseStyle, handlePulse }
}

export const useVisualizerPreference = () => {
  const [isOn, setIsOn] = useState(false)

  useEffect(() => {
    AsyncStorage.getItem(VISUALIZER_PREFERENCE_KEY).then((value) => {
      if (value === 'true') setIsOn(true)
    })
  }, [])

  const toggle = useCallback(() => {
    setIsOn((current) => {
      AsyncStorage.setItem(VISUALIZER_PREFERENCE_KEY, `${!current}`)
      return !current
    })
  }, [])

  return [isOn, toggle] as const
}

type ImmersiveBackdropProps = {
  onPulse: (strength: number, isDrop: boolean) => void
  track: Nullable<Track>
  trackId: ID
  duration: number
  mediaKey: string
  isPlaying: boolean
  isWide?: boolean
}

const chroma = ({ r, g, b }: Color) => Math.max(r, g, b) - Math.min(r, g, b)

export const ImmersiveBackdrop = ({
  track,
  ...props
}: ImmersiveBackdropProps) => {
  const dominantColors = useSelector((state: CommonState) =>
    getDominantColorsByTrack(state, { track })
  )
  const colors = useMemo(
    () =>
      [...(dominantColors ?? [])]
        .filter((color) => chroma(color) >= MIN_TINT_CHROMA)
        .sort((a, b) => chroma(b) - chroma(a))
        .slice(0, TINT_COLOR_COUNT)
        .map(
          ({ r, g, b }) => `rgb(${r.toFixed()},${g.toFixed()},${b.toFixed()})`
        ),
    [dominantColors]
  )

  return (
    <View pointerEvents='none' style={StyleSheet.absoluteFill}>
      <Visualizer {...props} colors={colors} />
    </View>
  )
}
