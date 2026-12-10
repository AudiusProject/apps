export type BrandMode = 'light' | 'dark'

export const brandColors = {
  dark: {
    ground: '#111111',
    panel: '#1B1B1B',
    raised: '#252525',
    ink: '#FFFFFF',
    body: '#EBEBEB',
    subdued: '#A3A3A8',
    muted: '#6E6E73',
    line: 'rgba(255,255,255,0.10)',
    outline: 'rgba(255,255,255,0.50)',
    glassTint: 'rgba(17,17,17,0.55)',
    glassTintStrong: 'rgba(17,17,17,0.72)',
    glassTintSolid: 'rgba(27,27,27,0.94)',
    glassEdge: 'rgba(255,255,255,0.12)',
    shadow: '#000000'
  },
  light: {
    ground: '#FFFFFF',
    panel: '#F6F6F8',
    raised: '#EDEDF0',
    ink: '#111111',
    body: '#2A2A2E',
    subdued: '#5D5D66',
    muted: '#8E8E96',
    line: '#E2E2E7',
    outline: 'rgba(17,17,17,0.50)',
    glassTint: 'rgba(255,255,255,0.55)',
    glassTintStrong: 'rgba(255,255,255,0.75)',
    glassTintSolid: 'rgba(255,255,255,0.94)',
    glassEdge: 'rgba(17,17,17,0.08)',
    shadow: '#000000'
  }
} as const

export type BrandPalette = (typeof brandColors)[BrandMode]

export const getBrandPalette = (isDark: boolean): BrandPalette =>
  isDark ? brandColors.dark : brandColors.light
