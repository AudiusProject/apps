import type { ReactNode } from 'react'
import { useCallback } from 'react'

import type { Theme } from '@emotion/react'
import { ThemeProvider } from '@emotion/react'

import { applyBrandColors } from 'app/harmony-native/foundations/color/brand'

const LIGHT_THEME_TYPES: Theme['type'][] = [
  'default-light',
  'classic-light',
  'day'
]

const isDarkThemeType = (type: Theme['type']) =>
  !LIGHT_THEME_TYPES.includes(type)

export const applyBrandTheme = (outer: Theme): Theme => ({
  ...outer,
  color: applyBrandColors(outer.color, isDarkThemeType(outer.type))
})

type BrandThemeProviderProps = {
  children: ReactNode
}

export const BrandThemeProvider = ({ children }: BrandThemeProviderProps) => {
  const theme = useCallback(applyBrandTheme, [])
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>
}
