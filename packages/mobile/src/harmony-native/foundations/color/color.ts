import { primitiveTheme as harmonyPrimitiveTheme } from '@audius/harmony/src/foundations/color/primitive'
import { themes as harmonyTheme } from '@audius/harmony/src/foundations/theme/theme'
import { merge } from 'lodash'

import { applyBrandColors } from './brand'

const baseLinearGradient = {
  start: { x: 0, y: 1 },
  end: { x: 1, y: 0 }
}

const primitiveOverrides = {
  defaultLight: {
    special: {
      gradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.defaultLight.special.gradientStop1,
          harmonyPrimitiveTheme.defaultLight.special.gradientStop2
        ]
      },
      coinGradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.defaultLight.special.coinGradientColor1,
          harmonyPrimitiveTheme.defaultLight.special.coinGradientColor2,
          harmonyPrimitiveTheme.defaultLight.special.coinGradientColor3
        ]
      }
    }
  },
  defaultDark: {
    special: {
      gradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.defaultDark.special.gradientStop1,
          harmonyPrimitiveTheme.defaultDark.special.gradientStop2
        ]
      },
      coinGradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.defaultDark.special.coinGradientColor1,
          harmonyPrimitiveTheme.defaultDark.special.coinGradientColor2,
          harmonyPrimitiveTheme.defaultDark.special.coinGradientColor3
        ]
      }
    }
  },
  day: {
    special: {
      gradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.day.special.gradientStop1,
          harmonyPrimitiveTheme.day.special.gradientStop2
        ]
      },
      coinGradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.day.special.coinGradientColor1,
          harmonyPrimitiveTheme.day.special.coinGradientColor2,
          harmonyPrimitiveTheme.day.special.coinGradientColor3
        ]
      }
    }
  },
  dark: {
    special: {
      gradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.dark.special.gradientStop1,
          harmonyPrimitiveTheme.dark.special.gradientStop2
        ]
      },
      coinGradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.dark.special.coinGradientColor1,
          harmonyPrimitiveTheme.dark.special.coinGradientColor2,
          harmonyPrimitiveTheme.dark.special.coinGradientColor3
        ]
      }
    }
  },
  matrix: {
    special: {
      gradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.matrix.special.gradientStop1,
          harmonyPrimitiveTheme.matrix.special.gradientStop2
        ]
      },
      coinGradient: {
        ...baseLinearGradient,
        colors: [
          harmonyPrimitiveTheme.matrix.special.coinGradientColor1,
          harmonyPrimitiveTheme.matrix.special.coinGradientColor2,
          harmonyPrimitiveTheme.matrix.special.coinGradientColor3
        ]
      }
    }
  }
}

const semanticOverrides = {
  defaultLight: {
    text: {
      subdued: harmonyPrimitiveTheme.defaultLight.neutral.n600,
      heading: primitiveOverrides.defaultLight.special.gradient,
      fanClub: primitiveOverrides.defaultLight.special.coinGradient
    },
    icon: {
      heading: primitiveOverrides.defaultLight.special.gradient,
      fanClub: primitiveOverrides.defaultLight.special.coinGradient
    }
  },
  defaultDark: {
    text: {
      subdued: harmonyPrimitiveTheme.defaultDark.neutral.n600,
      heading: primitiveOverrides.defaultDark.special.gradient,
      fanClub: primitiveOverrides.defaultDark.special.coinGradient
    },
    icon: {
      heading: primitiveOverrides.defaultDark.special.gradient,
      fanClub: primitiveOverrides.defaultDark.special.coinGradient
    }
  },
  day: {
    text: {
      heading: primitiveOverrides.day.special.gradient,
      fanClub: primitiveOverrides.day.special.coinGradient
    },
    icon: {
      heading: primitiveOverrides.day.special.gradient,
      fanClub: primitiveOverrides.day.special.coinGradient
    }
  },
  dark: {
    text: {
      heading: primitiveOverrides.dark.special.gradient,
      fanClub: primitiveOverrides.dark.special.coinGradient
    },
    icon: {
      heading: primitiveOverrides.dark.special.gradient,
      fanClub: primitiveOverrides.dark.special.coinGradient
    }
  },
  matrix: {
    text: {
      heading: primitiveOverrides.matrix.special.gradient,
      fanClub: primitiveOverrides.matrix.special.coinGradient
    },
    icon: {
      heading: primitiveOverrides.matrix.special.gradient,
      fanClub: primitiveOverrides.matrix.special.coinGradient
    }
  }
}

export const colorTheme = {
  defaultLight: applyBrandColors(
    {
      ...harmonyTheme['default-light'].color,
      special: {
        ...harmonyTheme['default-light'].color.special,
        ...primitiveOverrides.defaultLight.special
      },
      text: {
        ...harmonyTheme['default-light'].color.text,
        ...semanticOverrides.defaultLight.text
      },
      icon: {
        ...harmonyTheme['default-light'].color.icon,
        ...semanticOverrides.defaultLight.icon
      }
    },
    false,
    { surfaces: false }
  ),
  defaultDark: applyBrandColors(
    {
      ...harmonyTheme['default-dark'].color,
      special: {
        ...harmonyTheme['default-dark'].color.special,
        ...primitiveOverrides.defaultDark.special
      },
      text: {
        ...harmonyTheme['default-dark'].color.text,
        ...semanticOverrides.defaultDark.text
      },
      icon: {
        ...harmonyTheme['default-dark'].color.icon,
        ...semanticOverrides.defaultDark.icon
      }
    },
    true,
    { surfaces: false }
  ),
  day: {
    ...harmonyTheme.day.color,
    special: {
      ...harmonyTheme.day.color.special,
      ...primitiveOverrides.day.special
    },
    text: {
      ...harmonyTheme.day.color.text,
      ...semanticOverrides.day.text
    },
    icon: {
      ...harmonyTheme.day.color.icon,
      ...semanticOverrides.day.icon
    }
  },
  dark: {
    ...harmonyTheme.dark.color,
    special: {
      ...harmonyTheme.dark.color.special,
      ...primitiveOverrides.dark.special
    },
    text: {
      ...harmonyTheme.dark.color.text,
      ...semanticOverrides.dark.text
    },
    icon: {
      ...harmonyTheme.dark.color.icon,
      ...semanticOverrides.dark.icon
    }
  },
  matrix: {
    ...harmonyTheme.matrix.color,
    special: {
      ...harmonyTheme.matrix.color.special,
      ...primitiveOverrides.matrix.special
    },
    text: {
      ...harmonyTheme.matrix.color.text,
      ...semanticOverrides.matrix.text
    },
    icon: {
      ...harmonyTheme.matrix.color.icon,
      ...semanticOverrides.matrix.icon
    }
  }
}

export const primitiveTheme = merge(
  {},
  harmonyPrimitiveTheme,
  primitiveOverrides
)

export type {
  BackgroundColors,
  IconColors,
  SpecialColors,
  TextColors
} from '@audius/harmony/src/foundations/color'
