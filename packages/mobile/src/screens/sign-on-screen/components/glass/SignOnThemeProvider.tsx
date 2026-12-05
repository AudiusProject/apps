import type { ReactNode } from 'react'
import { useCallback } from 'react'

import type { Theme } from '@emotion/react'
import { ThemeProvider } from '@emotion/react'

/**
 * Text and icon tints for the sign-up flow. The app's neutral grays read as
 * muddy on the purple aurora, so muted copy and icons here use a violet-tinted
 * slate instead, chosen to stay above WCAG AA (4.5:1) everywhere on the
 * backdrop and glass cards in each theme.
 */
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
