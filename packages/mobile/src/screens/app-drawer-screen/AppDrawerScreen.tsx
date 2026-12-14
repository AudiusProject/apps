import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useHasAccount } from '@audius/common/api'
import type { DrawerContentComponentProps } from '@react-navigation/drawer'
import {
  createDrawerNavigator,
  useDrawerStatus
} from '@react-navigation/drawer'
import { useNavigation } from '@react-navigation/native'
import { Platform, View, StyleSheet, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { IconAudiusLogoHorizontal } from '@audius/harmony-native'
import { AudioPlayer } from 'app/components/audio/AudioPlayer'
import { RepeatListener } from 'app/components/audio/RepeatListener'
import { useDrawer } from 'app/hooks/useDrawer'

import { AppScreen } from '../app-screen'

import { AppDrawerContextProvider } from './AppDrawerContext'
import { LeftNavEdgeHandle } from './LeftNavEdgeHandle'
import {
  LEFT_NAV_PINNED_WIDTH,
  LeftNavPinContext,
  useLeftNavPin,
  useLeftNavPinState
} from './LeftNavPinContext'
import { LeftNavDrawer } from './left-nav-drawer'

const DRAWER_SWIPE_EDGE_WIDTH = 40
const DRAWER_WIDTH_RATIO = 0.75
const DRAWER_MAX_WIDTH = 340
const ISLAND_LOGO_TOP = 14
const ISLAND_LOGO_HEIGHT = 25

const Drawer = createDrawerNavigator()

type AppTabScreenProps = {
  navigation: DrawerContentComponentProps['navigation']
  gesturesDisabled: boolean
  setGesturesDisabled: (gesturesDisabled: boolean) => void
  setIsAtStackRoot: (isAtStackRoot: boolean) => void
  isAtStackRoot: boolean
}

const AppStack = memo(function AppStack(props: AppTabScreenProps) {
  const {
    navigation: drawerHelpers,
    gesturesDisabled,
    setGesturesDisabled,
    setIsAtStackRoot,
    isAtStackRoot
  } = props

  const drawerNavigation = useNavigation() as any
  const isDrawerOpen = useDrawerStatus() === 'open'
  const { isWideLandscape, canPin, isPinned, togglePinned } = useLeftNavPin()
  const { isOpen: isNowPlayingDrawerOpen } = useDrawer('NowPlaying')
  const showEdgeHandle =
    isWideLandscape &&
    !isPinned &&
    !isDrawerOpen &&
    !isNowPlayingDrawerOpen &&
    !isAtStackRoot

  const handlePressEdgeHandle = useCallback(() => {
    if (canPin) {
      togglePinned()
    } else {
      drawerHelpers.openDrawer()
    }
  }, [canPin, togglePinned, drawerHelpers])

  return (
    <AppDrawerContextProvider
      drawerNavigation={drawerNavigation}
      drawerHelpers={drawerHelpers}
      gesturesDisabled={gesturesDisabled}
      setGesturesDisabled={setGesturesDisabled}
      setIsAtStackRoot={setIsAtStackRoot}
    >
      <AppScreen />
      {showEdgeHandle ? (
        <LeftNavEdgeHandle onPress={handlePressEdgeHandle} />
      ) : null}
    </AppDrawerContextProvider>
  )
})

export const AppDrawerScreen = memo(() => {
  const hasAccount = useHasAccount()
  const [gesturesDisabled, setGesturesDisabled] = useState(false)
  const [isAtStackRoot, setIsAtStackRootState] = useState(true)
  const { isOpen: isNowPlayingDrawerOpen } = useDrawer('NowPlaying')
  const insets = useSafeAreaInsets()
  const { width: windowWidth } = useWindowDimensions()
  const drawerWidth = Math.min(
    Math.round(windowWidth * DRAWER_WIDTH_RATIO),
    DRAWER_MAX_WIDTH
  )
  const leftNavPin = useLeftNavPinState()
  const { isPinned } = leftNavPin
  const showIslandLogo =
    Platform.OS === 'ios' && insets.top >= ISLAND_LOGO_TOP + ISLAND_LOGO_HEIGHT
  const drawerHelpersRef = useRef<
    DrawerContentComponentProps['navigation'] | null
  >(null)

  const setIsAtStackRoot = useCallback((next: boolean) => {
    setIsAtStackRootState((prev) => (prev === next ? prev : next))
  }, [])

  const drawerScreenOptions = useMemo(
    () => ({
      headerShown: false,
      swipeEdgeWidth: DRAWER_SWIPE_EDGE_WIDTH,
      drawerType: isPinned ? ('permanent' as const) : ('slide' as const),
      drawerStyle: { width: isPinned ? LEFT_NAV_PINNED_WIDTH : drawerWidth },
      swipeEnabled:
        hasAccount &&
        !isPinned &&
        isAtStackRoot &&
        !gesturesDisabled &&
        !isNowPlayingDrawerOpen
    }),
    [
      hasAccount,
      isPinned,
      isAtStackRoot,
      gesturesDisabled,
      isNowPlayingDrawerOpen,
      drawerWidth
    ]
  )

  useEffect(() => {
    if (!hasAccount || isNowPlayingDrawerOpen) {
      drawerHelpersRef.current?.closeDrawer()
    }
  }, [hasAccount, isNowPlayingDrawerOpen])

  const gestureProps = {
    gesturesDisabled,
    setGesturesDisabled,
    setIsAtStackRoot
  }

  return (
    <LeftNavPinContext.Provider value={leftNavPin}>
      <RepeatListener />
      <AudioPlayer />
      <Drawer.Navigator
        screenOptions={drawerScreenOptions}
        defaultStatus='closed'
        drawerContent={(props) => {
          drawerHelpersRef.current = props.navigation
          return <LeftNavDrawer {...gestureProps} {...props} />
        }}
      >
        <Drawer.Screen name='App'>
          {(props) => (
            <AppStack
              {...props}
              {...gestureProps}
              isAtStackRoot={isAtStackRoot}
            />
          )}
        </Drawer.Screen>
      </Drawer.Navigator>
      {/*
        iOS-only screenshot logo, positioned behind the Dynamic Island so it
        is invisible during normal use but appears in App Store screenshots
        (and on devices without a Dynamic Island). Rendered at the top of the
        component tree above the navigator so it stays put during stack
        push/pop transitions instead of fading with the leaving screen.
        pointerEvents=none lets touches pass through to the navigator below.
      */}
      {showIslandLogo ? (
        <View pointerEvents='none' style={styles.dynamicIslandLogo}>
          <IconAudiusLogoHorizontal
            height={ISLAND_LOGO_HEIGHT}
            width={120}
            color='subdued'
          />
        </View>
      ) : null}
    </LeftNavPinContext.Provider>
  )
})

const styles = StyleSheet.create({
  dynamicIslandLogo: {
    position: 'absolute',
    top: ISLAND_LOGO_TOP,
    left: 0,
    right: 0,
    alignItems: 'center',
    opacity: 0.45
  }
})
