import type { Theme } from '@emotion/react'

import { useTheme } from '@audius/harmony-native'
import { useThemeColors } from 'app/utils/theme'

const MONO_THEME_TYPES: Theme['type'][] = ['default-light', 'default-dark']

export const usePageHeaderColors = (): string[] => {
  const { type, color } = useTheme()
  const { pageHeaderGradientColor1, pageHeaderGradientColor2 } =
    useThemeColors()
  return MONO_THEME_TYPES.includes(type)
    ? [color.text.default, color.text.default]
    : [pageHeaderGradientColor1, pageHeaderGradientColor2]
}
