import { memo } from 'react'

import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Svg, { Polygon } from 'react-native-svg'

import { getBrandPalette } from 'app/components/brand'

import { useIsDarkSignOn } from './useIsDarkSignOn'

export const SignOnBackdrop = memo(function SignOnBackdrop() {
  const isDark = useIsDarkSignOn()
  const { width, height } = useWindowDimensions()
  const palette = getBrandPalette(isDark)

  const points = [
    `0,${height * 0.46}`,
    `${width},${height * 0.34}`,
    `${width},${height}`,
    `0,${height}`
  ].join(' ')

  return (
    <View
      pointerEvents='none'
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.ground }]}
    >
      <Svg width={width} height={height}>
        <Polygon points={points} fill={palette.panel} />
      </Svg>
    </View>
  )
})
