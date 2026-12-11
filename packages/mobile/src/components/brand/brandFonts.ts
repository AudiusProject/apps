import type { TextStyle } from 'react-native'

export const BRAND_DISPLAY_FONT = 'Urbanist-ExtraBold'

export const brandDisplayStyle = (
  fontSize: number,
  lineHeight = 0
): TextStyle => ({
  fontFamily: BRAND_DISPLAY_FONT,
  fontSize,
  lineHeight: Math.max(lineHeight, fontSize),
  includeFontPadding: false
})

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
