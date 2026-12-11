import type { TextStyle } from 'react-native'

export const BRAND_DISPLAY_FONT = 'DustBucer'

const BRAND_DISPLAY_CAP_HEIGHT_SCALE = 1.45

export const brandDisplayStyle = (
  fontSize: number,
  lineHeight = 0
): TextStyle => {
  const size = Math.round(fontSize * BRAND_DISPLAY_CAP_HEIGHT_SCALE)
  return {
    fontFamily: BRAND_DISPLAY_FONT,
    fontSize: size,
    lineHeight: Math.max(lineHeight, size),
    includeFontPadding: false
  }
}

export const brandFontByWeight = {
  ultraLight: 'Urbanist-ExtraLight',
  thin: 'Urbanist-Thin',
  light: 'Urbanist-Light',
  regular: 'Urbanist-Regular',
  medium: 'Urbanist-Medium',
  demiBold: 'Urbanist-SemiBold',
  bold: 'Urbanist-Bold',
  heavy: 'Urbanist-ExtraBold'
}
