import type { ReactNode } from 'react'
import { useCallback, useId, useMemo, useState } from 'react'

import Color from 'color'
import type {
  LayoutChangeEvent,
  StyleProp,
  ViewProps,
  ViewStyle
} from 'react-native'
import { StyleSheet, View } from 'react-native'
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop
} from 'react-native-svg'

export type LinearGradientPoint = { x: number; y: number }

export type LinearGradientProps = Omit<ViewProps, 'children'> & {
  colors: readonly string[]
  start?: LinearGradientPoint
  end?: LinearGradientPoint
  angle?: number
  locations?: readonly number[]
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

/**
 * SVG stops ignore the alpha channel of `stopColor`, so a translucent color
 * like `rgba(255,255,255,0.2)` rendered fully opaque. Split it into an opaque
 * color plus `stopOpacity`.
 */
const toSvgStop = (color: string) => {
  try {
    const parsed = Color(color)
    return { stopColor: parsed.alpha(1).hex(), stopOpacity: parsed.alpha() }
  } catch {
    return { stopColor: color, stopOpacity: 1 }
  }
}

const DEFAULT_START: LinearGradientPoint = { x: 0.5, y: 0 }
const DEFAULT_END: LinearGradientPoint = { x: 0.5, y: 1 }

const BORDER_RADIUS_KEYS = [
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'borderTopStartRadius',
  'borderTopEndRadius',
  'borderBottomStartRadius',
  'borderBottomEndRadius',
  'borderCurve'
] as const

export const getAngleStartEnd = (
  angle: number,
  width: number,
  height: number
): { start: LinearGradientPoint; end: LinearGradientPoint } => {
  const w = width > 0 ? width : 1
  const h = height > 0 ? height : 1
  const radians = (angle * Math.PI) / 180
  const sin = Math.sin(radians)
  const cos = Math.cos(radians)
  const halfLength = (w * Math.abs(sin) + h * Math.abs(cos)) / 2
  const dx = (sin * halfLength) / w
  const dy = (cos * halfLength) / h
  return {
    start: { x: 0.5 - dx, y: 0.5 + dy },
    end: { x: 0.5 + dx, y: 0.5 - dy }
  }
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' }
})

export const LinearGradient = (props: LinearGradientProps) => {
  const {
    colors,
    locations,
    start: startProp = DEFAULT_START,
    end: endProp = DEFAULT_END,
    angle,
    style,
    children,
    onLayout,
    ...other
  } = props

  const [size, setSize] = useState({ width: 0, height: 0 })
  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      if (angle !== undefined) {
        const { width, height } = e.nativeEvent.layout
        setSize((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height }
        )
      }
      onLayout?.(e)
    },
    [angle, onLayout]
  )

  const { start, end } =
    angle === undefined
      ? { start: startProp, end: endProp }
      : getAngleStartEnd(angle, size.width, size.height)

  const gradientId = `linear-gradient-${useId().replace(/[^\w-]/g, '')}`

  const clipStyle = useMemo(() => {
    const flat = StyleSheet.flatten(style) ?? {}
    const radii = Object.fromEntries(
      BORDER_RADIUS_KEYS.filter((key) => flat[key] !== undefined).map((key) => [
        key,
        flat[key]
      ])
    ) as ViewStyle
    return [StyleSheet.absoluteFill, radii, styles.clip]
  }, [style])

  return (
    <View {...other} style={style} onLayout={handleLayout}>
      <View style={clipStyle} pointerEvents='none'>
        <Svg width='100%' height='100%'>
          <Defs>
            <SvgLinearGradient
              id={gradientId}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
            >
              {colors.map((color, index) => {
                const { stopColor, stopOpacity } = toSvgStop(color)
                return (
                  <Stop
                    key={index}
                    offset={
                      locations?.[index] ??
                      (colors.length > 1 ? index / (colors.length - 1) : 0)
                    }
                    stopColor={stopColor}
                    stopOpacity={stopOpacity}
                  />
                )
              })}
            </SvgLinearGradient>
          </Defs>
          <Rect
            x={0}
            y={0}
            width='100%'
            height='100%'
            fill={`url(#${gradientId})`}
          />
        </Svg>
      </View>
      {children}
    </View>
  )
}
