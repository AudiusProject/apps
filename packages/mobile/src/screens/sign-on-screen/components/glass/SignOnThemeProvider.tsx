import type { ReactNode } from 'react'

import { BrandThemeProvider } from 'app/components/brand'

type SignOnThemeProviderProps = {
  children: ReactNode
}

export const SignOnThemeProvider = ({ children }: SignOnThemeProviderProps) => (
  <BrandThemeProvider>{children}</BrandThemeProvider>
)
