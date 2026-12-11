import type { ReactNode } from 'react'
import { useEffect, useRef, useCallback, useMemo } from 'react'

import { useTheme } from '@emotion/react'
import type { LottieViewProps } from 'lottie-react-native'
import LottieView from 'lottie-react-native'
import { Pressable, StyleSheet } from 'react-native'
import { usePrevious } from 'react-use'

import { LinearGradient } from '@audius/harmony-native'

import { BOTTOM_BAR_BUTTON_HEIGHT, BOTTOM_BAR_TOP_PADDING } from '../constants'

export type BaseBottomTabBarButtonProps = {
  name: string
  children?: ReactNode
  isActive: boolean
  isPending?: boolean
  onPress: (isActive: boolean, routeName: string, routeKey: string) => boolean
  onLongPress: () => void
  routeKey: string
  floating?: boolean
}

export type BottomTabBarButtonProps = BaseBottomTabBarButtonProps & {
  colorKeypaths?: string[]
  routeKey: string
} & LottieViewProps

const styles = StyleSheet.create({
  root: {
    width: '20%',
    alignItems: 'center',
    paddingTop: BOTTOM_BAR_TOP_PADDING
  },
  floatingRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconWrapper: {
    width: 28,
    height: BOTTOM_BAR_BUTTON_HEIGHT
  },
  underlay: {
    width: '100%',
    height: BOTTOM_BAR_BUTTON_HEIGHT + BOTTOM_BAR_TOP_PADDING,
    position: 'absolute'
  }
})

export const BottomTabBarButton = (props: BottomTabBarButtonProps) => {
  const {
    name,
    routeKey,
    isActive,
    isPending = false,
    onPress,
    onLongPress,
    floating,
    children,
    colorKeypaths: keypaths,
    ...lottieProps
  } = props
  const { color } = useTheme()
  const animationRef = useRef<LottieView | null | undefined>(undefined)
  const previousActive = usePrevious(isActive)
  const initialIsActive = Boolean(
    (isActive && previousActive === undefined) || (previousActive && isActive)
  )
  const isColorActive = isActive || isPending
  const previousColorActive = usePrevious(isColorActive)

  const handlePress = useCallback(() => {
    const willActivate = onPress(isActive, name, routeKey)
    if (willActivate) {
      animationRef.current?.play()
    }
  }, [onPress, routeKey, isActive, name])

  useEffect(() => {
    if (previousColorActive && !isColorActive) {
      animationRef.current?.reset()
    }
  }, [isColorActive, previousColorActive])

  const handleLongPress = useCallback(() => {
    if (isActive) {
      onLongPress()
    } else {
      handlePress()
    }
  }, [onLongPress, handlePress, isActive])

  const { primary } = color.primary
  const { neutral } = color.neutral

  const colorFilters = useMemo(() => {
    return keypaths?.map((keypath) => ({
      keypath,
      color: isColorActive ? primary : neutral
    }))
  }, [isColorActive, keypaths, primary, neutral])

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={handleLongPress}
      pointerEvents='box-only'
      style={floating ? styles.floatingRoot : styles.root}
    >
      {({ pressed }) => {
        return (
          <>
            {/* The glass gives its own press feedback when floating. */}
            {pressed && !floating ? (
              <LinearGradient
                style={styles.underlay}
                colors={[color.neutral.n100, color.neutral.n25]}
              />
            ) : null}
            <LottieView
              ref={(animation) => {
                animationRef.current = animation
              }}
              {...lottieProps}
              loop={false}
              style={styles.iconWrapper}
              autoPlay={initialIsActive}
              colorFilters={colorFilters}
            />
            {children}
          </>
        )
      }}
    </Pressable>
  )
}
