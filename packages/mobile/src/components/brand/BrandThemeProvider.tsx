import type { ReactNode } from 'react'
import { useCallback } from 'react'

import type { Theme } from '@emotion/react'
import { ThemeProvider } from '@emotion/react'

import { getBrandPalette } from './brandColors'

const LIGHT_THEME_TYPES: Theme['type'][] = [
  'default-light',
  'classic-light',
  'day'
]

const isDarkThemeType = (type: Theme['type']) =>
  !LIGHT_THEME_TYPES.includes(type)

export const applyBrandTheme = (outer: Theme): Theme => {
  const isDark = isDarkThemeType(outer.type)
  const p = getBrandPalette(isDark)
  const ramp = isDark
    ? {
        p100: '#2A2A2E',
        p200: '#3A3A40',
        p300: p.ink,
        p400: '#E6E6E6',
        p500: '#CCCCCC'
      }
    : {
        p100: '#EDEDF0',
        p200: '#D8D8DE',
        p300: p.ink,
        p400: '#000000',
        p500: '#000000'
      }

  return {
    ...outer,
    color: {
      ...outer.color,
      primary: {
        ...outer.color.primary,
        ...ramp,
        default: p.ink,
        primary: p.ink
      },
      secondary: {
        ...outer.color.secondary,
        s100: ramp.p100,
        s200: ramp.p200,
        s300: p.ink,
        s400: ramp.p400,
        s500: ramp.p500,
        default: p.ink,
        secondary: p.ink
      },
      text: {
        ...outer.color.text,
        default: p.ink,
        subdued: p.subdued,
        link: p.ink,
        accent: p.ink,
        active: p.ink
      },
      icon: {
        ...outer.color.icon,
        default: p.ink,
        subdued: p.subdued,
        link: p.ink,
        accent: p.ink,
        active: p.ink
      },
      background: {
        ...outer.color.background,
        default: p.ground,
        surface1: p.panel,
        surface2: p.raised,
        primary: p.ink,
        accent: p.ink
      },
      border: {
        ...outer.color.border,
        default: p.line,
        accent: p.ink
      },
      focus: {
        ...outer.color.focus,
        default: p.ink
      },
      link: {
        ...outer.color.link,
        visible: p.ink
      }
    }
  }
}

type BrandThemeProviderProps = {
  children: ReactNode
}

export const BrandThemeProvider = ({ children }: BrandThemeProviderProps) => {
  const theme = useCallback(applyBrandTheme, [])
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>
}
