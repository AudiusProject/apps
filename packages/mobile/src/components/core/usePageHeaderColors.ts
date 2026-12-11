import type { Theme } from '@emotion/react'
import type { TextStyle } from 'react-native'

import { useTheme } from '@audius/harmony-native'
import { BRAND_DISPLAY_FONT } from 'app/components/brand/brandFonts'
import { useThemeColors } from 'app/utils/theme'

const MONO_THEME_TYPES: Theme['type'][] = ['default-light', 'default-dark']

const brandTitleStyle: TextStyle = { fontFamily: BRAND_DISPLAY_FONT }

export const usePageHeaderColors = (): string[] => {
  const { type, color } = useTheme()
  const { pageHeaderGradientColor1, pageHeaderGradientColor2 } =
    useThemeColors()
  return MONO_THEME_TYPES.includes(type)
    ? [color.text.default, color.text.default]
    : [pageHeaderGradientColor1, pageHeaderGradientColor2]
}

export const usePageTitleFont = (): TextStyle | undefined => {
  const { type } = useTheme()
  return MONO_THEME_TYPES.includes(type) ? brandTitleStyle : undefined
}
