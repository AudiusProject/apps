import { StyleSheet, Animated } from 'react-native'

import { IconAudiusLogoHorizontal } from '@audius/harmony-native'

import { useNowPlayingHeight } from './constants'

const LOGO_HEIGHT = 24
const LOGO_WIDTH = 100

const styles = StyleSheet.create({
  root: {
    height: LOGO_HEIGHT,
    marginVertical: 8,
    alignItems: 'center'
  }
})

type LogoProps = {
  translationAnim: Animated.Value
}

export const Logo = ({ translationAnim }: LogoProps) => {
  const NOW_PLAYING_HEIGHT = useNowPlayingHeight()
  return (
    <Animated.View
      style={[
        styles.root,
        {
          opacity: translationAnim.interpolate({
            inputRange: [0, 0.75 * NOW_PLAYING_HEIGHT, NOW_PLAYING_HEIGHT],
            outputRange: [1, 0, 0],
            extrapolate: 'extend'
          })
        }
      ]}
    >
      <IconAudiusLogoHorizontal
        height={LOGO_HEIGHT}
        width={LOGO_WIDTH}
        color='subdued'
      />
    </Animated.View>
  )
}
