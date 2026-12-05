import type { ReactNode } from 'react'
import { useCallback } from 'react'

import type { Theme } from '@emotion/react'
import { ThemeProvider } from '@emotion/react'

const SIGN_ON_SUBDUED = {
  light: '#524B69',
  dark: '#C6BFDA'
}

type SignOnThemeProviderProps = {
  children: ReactNode
}

export const SignOnThemeProvider = ({ children }: SignOnThemeProviderProps) => {
  const theme = useCallback((outer: Theme): Theme => {
    const isDark =
      outer.type !== 'default-light' && outer.type !== 'classic-light'
    const subdued = isDark ? SIGN_ON_SUBDUED.dark : SIGN_ON_SUBDUED.light
    return {
      ...outer,
      color: {
        ...outer.color,
        text: { ...outer.color.text, subdued },
        icon: { ...outer.color.icon, subdued }
      }
    }
  }, [])

  return <ThemeProvider theme={theme}>{children}</ThemeProvider>
}
