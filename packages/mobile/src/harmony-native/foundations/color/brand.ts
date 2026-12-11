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

const brandRamp = (isDark: boolean) => {
  const p = getBrandPalette(isDark)
  return isDark
    ? {
        r100: '#2A2A2E',
        r200: '#3A3A40',
        r300: p.ink,
        r400: '#E6E6E6',
        r500: '#CCCCCC'
      }
    : {
        r100: '#EDEDF0',
        r200: '#D8D8DE',
        r300: p.ink,
        r400: '#000000',
        r500: '#000000'
      }
}

type BrandableColor = {
  primary: Record<string, string>
  secondary: Record<string, string>
  text: Record<string, unknown>
  icon: Record<string, unknown>
  background: Record<string, unknown>
  border: Record<string, unknown>
  focus: Record<string, unknown>
  link: Record<string, unknown>
  special: Record<string, unknown>
}

type BrandColorOptions = {
  surfaces?: boolean
}

export const applyBrandColors = <C extends BrandableColor>(
  color: C,
  isDark: boolean,
  { surfaces = true }: BrandColorOptions = {}
): C => {
  const p = getBrandPalette(isDark)
  const ramp = brandRamp(isDark)
  return {
    ...color,
    primary: {
      ...color.primary,
      p100: ramp.r100,
      p200: ramp.r200,
      p300: ramp.r300,
      p400: ramp.r400,
      p500: ramp.r500,
      default: p.ink,
      primary: p.ink
    },
    secondary: {
      ...color.secondary,
      s100: ramp.r100,
      s200: ramp.r200,
      s300: ramp.r300,
      s400: ramp.r400,
      s500: ramp.r500,
      default: p.ink,
      secondary: p.ink
    },
    text: {
      ...color.text,
      ...(surfaces ? { default: p.ink, subdued: p.subdued } : {}),
      link: p.ink,
      accent: p.ink,
      active: p.ink,
      premium: p.ink,
      special: p.ink
    },
    icon: {
      ...color.icon,
      ...(surfaces ? { default: p.ink, subdued: p.subdued } : {}),
      link: p.ink,
      accent: p.ink,
      active: p.ink,
      premium: p.ink,
      special: p.ink
    },
    background: {
      ...color.background,
      ...(surfaces
        ? { default: p.ground, surface1: p.panel, surface2: p.raised }
        : {}),
      primary: p.ink,
      accent: p.ink
    },
    border: {
      ...color.border,
      ...(surfaces ? { default: p.line } : {}),
      accent: p.ink
    },
    focus: {
      ...color.focus,
      default: p.ink
    },
    link: {
      ...color.link,
      visible: p.ink
    },
    // Default's "lightGreen" is its premium purple (Extras, Premium, the
    // dog-ear ribbon and buy buttons), so it goes to ink with the rest.
    // The coin gradient stays: it is the Fan Club / artist coin mark.
    special: {
      ...color.special,
      blue: p.ink,
      lightGreen: p.ink,
      default: p.ink,
      special: p.ink
    }
  }
}
