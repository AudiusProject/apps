import { createContext, useContext } from 'react'

export type FloatingGlassEffect = 'regular' | 'none'

export const FloatingGlassContext = createContext<FloatingGlassEffect | null>(
  null
)

export const useFloatingGlassEffect = () => useContext(FloatingGlassContext)
