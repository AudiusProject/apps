import { useMemo } from 'react'

import type { Theme } from '@emotion/react'
import type { TextStyle } from 'react-native'

import { useTheme } from '@audius/harmony-native'
import { brandDisplayStyle } from 'app/components/brand/brandFonts'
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

export const usePageTitleFont = (
  baseStyle: TextStyle
): TextStyle | undefined => {
  const { type } = useTheme()
  const isMono = MONO_THEME_TYPES.includes(type)
  const { fontSize = 20, lineHeight } = baseStyle
  return useMemo(
    () => (isMono ? brandDisplayStyle(fontSize, lineHeight) : undefined),
    [isMono, fontSize, lineHeight]
  )
}
