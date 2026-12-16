import { brandColors } from './brand'
import { colorTheme } from './color'

describe('Default theme mono brand colors', () => {
  it.each([
    ['defaultLight', brandColors.light.ink],
    ['defaultDark', brandColors.dark.ink]
  ] as const)('maps the premium purple to ink in %s', (theme, ink) => {
    const color = colorTheme[theme]
    expect(color.special.lightGreen).toBe(ink)
    expect(color.special.blue).toBe(ink)
    expect(color.text.premium).toBe(ink)
    expect(color.icon.premium).toBe(ink)
    expect(color.text.special).toBe(ink)
    expect(color.icon.special).toBe(ink)
  })

  it('keeps the Classic premium color', () => {
    expect(colorTheme.day.special.lightGreen).not.toBe(brandColors.light.ink)
    expect(colorTheme.day.text.premium).toBe(colorTheme.day.special.lightGreen)
  })
})
