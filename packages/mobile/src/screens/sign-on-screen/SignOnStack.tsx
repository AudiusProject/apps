import { useCallback, useEffect, useRef, useState } from 'react'

import {
  useCurrentAccountUser,
  selectIsAccountComplete
} from '@audius/common/api'
import { MobileOS } from '@audius/common/models'
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import {
  getFinishedPhase1,
  getHandleField,
  getPage,
  getStartedAndFinishedSignup
} from 'common/store/pages/signon/selectors'
import type { Pages } from 'common/store/pages/signon/types'
import { Platform } from 'react-native'
import { useSelector } from 'react-redux'

import { ScreenOptionsContext, defaultScreenOptions } from 'app/app/navigation'
import { useNavigation } from 'app/hooks/useNavigation'

import type { RootScreenParamList } from '../root-screen'

import { SignOnBackButton } from './components/SignOnBackButton'
import { SignOnHeaderLogo } from './components/SignOnHeaderLogo'
import { SignOnThemeProvider } from './components/glass/SignOnThemeProvider'
import { AccountLoadingScreen } from './screens/AccountLoadingScreen'
import { ConfirmEmailScreen } from './screens/ConfirmEmailScreen'
import { CreatePasswordScreen } from './screens/CreatePasswordScreen'
import { FinishProfileScreen } from './screens/FinishProfileScreen'
import { PickHandleScreen } from './screens/PickHandleScreen'
import { ReviewHandleScreen } from './screens/ReviewHandleScreen'
import { SelectArtistsScreen } from './screens/SelectArtistScreen'
import { SelectGenresScreen } from './screens/SelectGenresScreen'
import { SignOnScreen } from './screens/SignOnScreen'
import { getSignOnScreen } from './utils/getSignOnScreen'

const Stack = createNativeStackNavigator()
const screenOptionsOverrides: NativeStackNavigationOptions = {
  animationTypeForReplace: 'pop',
  // Every sign-up screen paints its own aurora backdrop; let it run up under
  // the navigation bar so the back button floats on the glass.
  headerTransparent: true,
  headerStyle: { backgroundColor: 'transparent' },
  headerTitle: () => <SignOnHeaderLogo />,
  headerLeft: ({ canGoBack }) => (canGoBack ? <SignOnBackButton /> : null),
  // iOS 26 wraps header bar items in a shared Liquid Glass pill; opt out so
  // the back button is a plain arrow.
  unstable_headerLeftItems: ({ canGoBack }) =>
    canGoBack
      ? [
          {
            type: 'custom',
            element: <SignOnBackButton />,
            hidesSharedBackground: true
          }
        ]
      : []
}

type SignOnStackProps = {
  isSplashScreenDismissed: boolean
}

export const SignOnStack = (props: SignOnStackProps) => {
  const { isSplashScreenDismissed } = props
  const [screenOptions, setScreenOptions] =
    useState<NativeStackNavigationOptions>({
      ...defaultScreenOptions,
      ...screenOptionsOverrides
    })

  const finishedPhase1 = useSelector(getFinishedPhase1)
  const { data: hasCompleteAccount } = useCurrentAccountUser({
    select: selectIsAccountComplete
  })
  const hasFinishedSignUp = useSelector(getStartedAndFinishedSignup)
  const hasCompletedAccount = hasCompleteAccount && hasFinishedSignUp

  const pastPhase1 = finishedPhase1 || hasCompletedAccount

  const isAndroid = Platform.OS === MobileOS.ANDROID

  const updateOptions = useCallback(
    (newOptions: NativeStackNavigationOptions) => {
      setScreenOptions({
        ...defaultScreenOptions,
        ...screenOptionsOverrides,
        gestureEnabled: false,
        ...newOptions
      })
    },
    []
  )

  const page = useSelector(getPage)
  const handle = useSelector(getHandleField)
  const navigation = useNavigation<RootScreenParamList>()
  const lastHandledPage = useRef<Pages | null>(null)

  useEffect(() => {
    if (lastHandledPage.current === page) return
    lastHandledPage.current = page

    const screen = getSignOnScreen({
      page,
      hasHandle: Boolean(handle.value)
    })
    if (screen) navigation.navigate('SignOnStack', { screen, pop: true })
  }, [handle.value, navigation, page])

  return (
    <ScreenOptionsContext.Provider
      value={{ options: screenOptions, updateOptions }}
    >
      <SignOnThemeProvider>
        <Stack.Navigator
          initialRouteName='SignOn'
          screenOptions={screenOptions}
        >
          {!pastPhase1 ? (
            <Stack.Group>
              <Stack.Screen name='SignOn' options={{ headerShown: false }}>
                {() => (
                  <SignOnScreen
                    isSplashScreenDismissed={isSplashScreenDismissed}
                  />
                )}
              </Stack.Screen>
              <Stack.Screen
                name='ConfirmEmail'
                component={ConfirmEmailScreen}
              />
              <Stack.Screen
                name='CreatePassword'
                component={CreatePasswordScreen}
              />
              <Stack.Screen name='PickHandle' component={PickHandleScreen} />
              <Stack.Screen
                name='ReviewHandle'
                component={ReviewHandleScreen}
              />
              <Stack.Screen
                name='FinishProfile'
                component={FinishProfileScreen}
              />
            </Stack.Group>
          ) : undefined}
          <Stack.Screen
            name='SelectGenre'
            component={SelectGenresScreen}
            options={{
              headerLeft: () => null,
              unstable_headerLeftItems: () => [],
              gestureEnabled: false,
              ...(isAndroid ? { animation: 'none' } : undefined)
            }}
          />
          <Stack.Screen name='SelectArtists' component={SelectArtistsScreen} />
          <Stack.Screen
            name='AccountLoading'
            component={AccountLoadingScreen}
            options={{
              headerShown: false,
              ...(isAndroid ? { animation: 'none' } : undefined)
            }}
          />
        </Stack.Navigator>
      </SignOnThemeProvider>
    </ScreenOptionsContext.Provider>
  )
}
