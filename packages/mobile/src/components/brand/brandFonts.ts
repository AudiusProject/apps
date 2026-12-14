import type { TextStyle } from 'react-native'

import { fontByWeight } from 'app/styles/typography'

export const BRAND_DISPLAY_FONT = fontByWeight.bold

export const brandDisplayStyle = (
  fontSize: number,
  lineHeight = 0
): TextStyle => ({
  fontFamily: BRAND_DISPLAY_FONT,
  fontSize,
  lineHeight: Math.max(lineHeight, fontSize),
  includeFontPadding: false
})
