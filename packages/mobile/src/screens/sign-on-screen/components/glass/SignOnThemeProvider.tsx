import type { ReactNode } from 'react'
import { createContext, useContext } from 'react'

import type { Theme } from '@emotion/react'
import { ThemeProvider as EmotionThemeProvider } from '@emotion/react'

import {
  ThemeProvider as HarmonyThemeProvider,
  useTheme
} from '@audius/harmony-native'
import { BrandThemeProvider } from 'app/components/brand'

type SignOnThemeProviderProps = {
  children: ReactNode
}

export const SignOnThemeProvider = ({ children }: SignOnThemeProviderProps) => (
  <BrandThemeProvider>{children}</BrandThemeProvider>
)

const SignOnCardThemeContext = createContext<Theme | null>(null)

export const SignOnPhotoThemeProvider = ({
  children
}: SignOnThemeProviderProps) => {
  const cardTheme = useTheme()
  return (
    <SignOnCardThemeContext.Provider value={cardTheme}>
      <HarmonyThemeProvider themeName='default-dark'>
        <BrandThemeProvider>{children}</BrandThemeProvider>
      </HarmonyThemeProvider>
    </SignOnCardThemeContext.Provider>
  )
}

export const SignOnCardThemeProvider = ({
  children
}: SignOnThemeProviderProps) => {
  const cardTheme = useContext(SignOnCardThemeContext)
  if (!cardTheme) return <>{children}</>
  return (
    <EmotionThemeProvider theme={cardTheme}>{children}</EmotionThemeProvider>
  )
}
