import Color from 'color'

const ON_LIGHT_FILL = '#111111'
const LIGHT_FILL_LUMINANCE = 0.55
const NEAR_BLACK_LUMINANCE = 0.05

export const getOnFillColor = (fill: string, onDarkFill: string) =>
  new Color(fill).luminosity() > LIGHT_FILL_LUMINANCE
    ? ON_LIGHT_FILL
    : onDarkFill

export const getPressFillColor = (fill: string) => {
  const color = new Color(fill)
  return color.luminosity() < NEAR_BLACK_LUMINANCE
    ? color.mix(new Color('#FFFFFF'), 0.2).hex()
    : color.darken(0.2).hex()
}
