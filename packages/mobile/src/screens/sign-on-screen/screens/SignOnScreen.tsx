import { useCallback, useEffect, useState } from 'react'

import type { RouteProp } from '@react-navigation/native'
import { useNavigation, useRoute } from '@react-navigation/native'
import {
  setField,
  updateRouteOnCompletion,
  setValueField
} from 'common/store/pages/signon/actions'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View
} from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  IconAudiusLogoHorizontalNew,
  IconClose,
  spacing,
  Text,
  TextLink,
  ThemeProvider as HarmonyThemeProvider
} from '@audius/harmony-native'
import type { NonLinkProps } from 'app/harmony-native/components/TextLink/types'
import { useStatusBarStyle } from 'app/hooks/useStatusBarStyle'
import { dispatch } from 'app/store'

import { GlassCard } from '../components/glass/GlassCard'
import { SignOnBackdrop } from '../components/glass/SignOnBackdrop'
import { SignOnThemeProvider } from '../components/glass/SignOnThemeProvider'
import type { SignOnScreenParamList } from '../types'

import { CreateEmailScreen } from './CreateEmailScreen'
import { SignInScreen } from './SignInScreen'
import type { SignOnScreenType } from './types'

const messages = {
  newToAudius: 'New to Audius?',
  createAccount: 'Create an Account',
  tagline: 'Discover, stream, and share music from independent artists.',
  close: 'Close'
}

const easeOut = Easing.out(Easing.cubic)
const CARD_LAYOUT_DURATION_MS = 250
const cardLayoutTransition = LinearTransition.duration(
  CARD_LAYOUT_DURATION_MS
).easing(easeOut)
const formEntering = FadeInDown.duration(300).easing(easeOut)

const CreateAccountLink = (props: NonLinkProps) => {
  const { onPress } = props

  return (
    <Text
      variant='body'
      size='l'
      textAlign='center'
      color='staticWhite'
      style={styles.subduedOnPhoto}
    >
      {messages.newToAudius}{' '}
      <TextLink variant='inverted' showUnderline onPress={onPress}>
        {messages.createAccount}
      </TextLink>
    </Text>
  )
}

export type SignOnScreenParams = {
  screen: SignOnScreenType
  guestEmail?: string
  routeOnCompletion?: string
}

type SignOnScreenProps = {
  isSplashScreenDismissed: boolean
}

export const SignOnScreen = (props: SignOnScreenProps) => {
  const { isSplashScreenDismissed } = props
  const { params } = useRoute<RouteProp<SignOnScreenParamList, 'SignOn'>>()
  const {
    screen: screenParam = 'sign-up',
    guestEmail,
    routeOnCompletion
  } = params ?? {}
  const [screen, setScreen] = useState<SignOnScreenType>(screenParam)
  const [animateCardLayout, setAnimateCardLayout] = useState(false)
  const insets = useSafeAreaInsets()

  const navigation = useNavigation()
  const rootNavigation = navigation.getParent()
  const canClose = Boolean(
    rootNavigation?.getState()?.routeNames.includes('HomeStack')
  )
  const handleClose = () =>
    rootNavigation?.navigate('HomeStack', undefined, { pop: true })

  useEffect(() => {
    if (guestEmail) {
      dispatch(setValueField('email', guestEmail))
      dispatch(setField('isGuest', true))
    }

    if (routeOnCompletion) {
      dispatch(updateRouteOnCompletion(routeOnCompletion))
    }

    setScreen(screenParam)
  }, [guestEmail, routeOnCompletion, screenParam])

  const changeScreen = useCallback(
    (nextScreen: SignOnScreenType) => {
      if (nextScreen === screen) return
      setAnimateCardLayout(true)
      requestAnimationFrame(() => setScreen(nextScreen))
    },
    [screen]
  )

  useEffect(() => {
    if (!animateCardLayout) return
    const timeout = setTimeout(
      () => setAnimateCardLayout(false),
      CARD_LAYOUT_DURATION_MS + 100
    )
    return () => clearTimeout(timeout)
  }, [animateCardLayout, screen])

  const isDarkMode = useColorScheme() === 'dark'
  const signOnThemeName = isDarkMode ? 'default-dark' : 'default-light'

  // The event photo sits behind the status bar in both themes.
  useStatusBarStyle('light-content')

  if (!isSplashScreenDismissed) return null

  return (
    <HarmonyThemeProvider themeName={signOnThemeName}>
      <SignOnThemeProvider>
        <View style={styles.root}>
          <SignOnBackdrop photo={screen === 'sign-up' ? 'crowd' : 'booth'} />
          <KeyboardAvoidingView
            style={styles.root}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              style={styles.root}
              contentContainerStyle={[
                styles.content,
                {
                  paddingTop: insets.top + spacing.unit10,
                  paddingBottom: insets.bottom + spacing.xl
                }
              ]}
              keyboardShouldPersistTaps='handled'
              showsVerticalScrollIndicator={false}
            >
              <Animated.View
                entering={FadeIn.duration(500)}
                style={styles.brand}
              >
                <IconAudiusLogoHorizontalNew
                  height={44}
                  width={216}
                  color='staticWhite'
                />
                <Text
                  variant='body'
                  size='l'
                  color='staticWhite'
                  textAlign='center'
                  style={styles.subduedOnPhoto}
                >
                  {messages.tagline}
                </Text>
              </Animated.View>
              <Animated.View
                layout={animateCardLayout ? cardLayoutTransition : undefined}
              >
                <GlassCard strong contentStyle={styles.card}>
                  <Animated.View
                    key={screen}
                    entering={formEntering}
                    exiting={FadeOut.duration(120)}
                    style={styles.form}
                  >
                    {screen === 'sign-up' ? (
                      <CreateEmailScreen onChangeScreen={changeScreen} />
                    ) : (
                      <SignInScreen />
                    )}
                  </Animated.View>
                </GlassCard>
              </Animated.View>
              {screen === 'sign-in' ? (
                <Animated.View entering={FadeIn.delay(150)}>
                  <CreateAccountLink onPress={() => changeScreen('sign-up')} />
                </Animated.View>
              ) : null}
            </ScrollView>
          </KeyboardAvoidingView>
          {canClose ? (
            <Pressable
              accessibilityRole='button'
              accessibilityLabel={messages.close}
              hitSlop={spacing.m}
              onPress={handleClose}
              style={({ pressed }) => [
                styles.close,
                { top: insets.top + spacing.m, opacity: pressed ? 0.5 : 1 }
              ]}
            >
              <IconClose size='l' color='staticWhite' />
            </Pressable>
          ) : null}
        </View>
      </SignOnThemeProvider>
    </HarmonyThemeProvider>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.l,
    gap: spacing.unit10
  },
  brand: {
    alignItems: 'center',
    gap: spacing.m,
    paddingHorizontal: spacing.l
  },
  card: {
    padding: spacing.xl
  },
  form: {
    gap: spacing.xl
  },
  close: {
    position: 'absolute',
    right: spacing.l
  },
  // Secondary copy over the photo: white at reduced strength rather than the
  // theme's subdued gray, which loses contrast against the darkened image.
  // Set as a color (not opacity) so nested links stay full white.
  subduedOnPhoto: {
    color: 'rgba(255, 255, 255, 0.8)'
  }
})
