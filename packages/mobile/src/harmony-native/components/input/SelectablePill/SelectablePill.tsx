import React, { useCallback, useEffect, useState } from 'react'

import { useControlled } from '@audius/harmony/src/hooks/useControlled'
import { css } from '@emotion/native'
import { BlurView } from '@react-native-community/blur'
import Color from 'color'
import { Platform, Pressable, StyleSheet } from 'react-native'
import type { GestureResponderEvent } from 'react-native'
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import { DEFAULT_HIT_SLOP, IconCheck } from '@audius/harmony-native'
import { useFloatingGlassEffect } from 'app/components/core/Screen/FloatingGlass'
import {
  isLiquidGlassAvailable,
  LiquidGlassView
} from 'app/components/core/Screen/LiquidGlass'

import { getOnFillColor } from '../../../foundations/color/onFill'
import { useTheme } from '../../../foundations/theme'
import { Text } from '../../Text/Text'
import { Flex } from '../../layout'

import type { SelectablePillProps } from './types'

const AnimatedFlex = Animated.createAnimatedComponent(Flex)
const AnimatedText = Animated.createAnimatedComponent(Text)

const PILL_HEIGHT = { small: 32, large: 40 }

export const SelectablePill = (props: SelectablePillProps) => {
  const {
    type,
    icon: Icon,
    endAdornment,
    size = 'small',
    isSelected: isSelectedProp,
    isControlled,
    disabled,
    onPress,
    onChange,
    value,
    style: styleProp,
    fullWidth,
    disableUnselectAnimation,
    glass = false,
    'aria-label': ariaLabel,
    accessibilityLabel: accessibilityLabelProp,
    ...other
  } = props

  const label = 'label' in props ? props.label : undefined
  const isIconOnly = !('label' in props) && !!Icon
  const displayLabel = label
  const a11yLabel = ariaLabel ?? accessibilityLabelProp
  const {
    color,
    motion,
    cornerRadius,
    typography,
    type: themeType
  } = useTheme()
  const isDarkTheme =
    themeType !== 'default-light' && themeType !== 'classic-light'
  const isIos = Platform.OS === 'ios'
  const floatingGlassEffect = useFloatingGlassEffect()
  const isFloating = floatingGlassEffect != null
  const hasOwnGlass = isFloating && isLiquidGlassAvailable
  const hasBlur = (glass || isFloating) && isIos && !isLiquidGlassAvailable
  const restFillAlpha = !isIos ? 0.6 : hasBlur ? 0.18 : 0.1
  const glassRestFill = isDarkTheme
    ? `rgba(255,255,255,${isIos ? 0.06 : 0.12})`
    : `rgba(255,255,255,${restFillAlpha})`
  const plainRestFill = isDarkTheme
    ? 'rgba(255,255,255,0.06)'
    : 'rgba(255,255,255,0.72)'
  const floatingRestFill = isIos
    ? new Color(color.background.white).alpha(0.94).rgb().string()
    : color.background.surface1
  const restFill = isFloating
    ? floatingRestFill
    : glass
      ? glassRestFill
      : plainRestFill
  const restEdge =
    glass || isFloating
      ? isDarkTheme
        ? 'rgba(255,255,255,0.22)'
        : 'rgba(17,17,17,0.14)'
      : isDarkTheme
        ? 'rgba(255,255,255,0.14)'
        : 'rgba(17,17,17,0.10)'
  const selectedFill =
    glass && !isFloating
      ? new Color(color.primary.primary).alpha(0.9).rgb().string()
      : color.primary.primary
  const onSelectedFill = getOnFillColor(
    color.primary.primary,
    color.text.staticWhite
  )
  const pillRadius = PILL_HEIGHT[size] / 2
  const [isPressing, setIsPressing] = useState(false)
  const [isSelected, setIsSelected] = useControlled({
    controlledProp: isSelectedProp,
    defaultValue: false,
    componentName: 'SelectablePill'
  })

  const showCheck = type === 'checkbox' && isSelected && !Icon

  const pressed = useSharedValue(0)
  const selected = useSharedValue(isSelected ? 1 : 0)
  const themeNudge = useSharedValue(0)

  const handlePressIn = useCallback(() => {
    pressed.value = withTiming(1, motion.press)
    setIsPressing(true)
  }, [pressed, motion.press, setIsPressing])

  const handlePressOut = useCallback(() => {
    pressed.value = withTiming(0, motion.press)
    setIsPressing(false)
  }, [pressed, motion.press, setIsPressing])

  const handleTouchCancel = useCallback(() => {
    pressed.value = withTiming(0, motion.press)
    setIsPressing(false)
  }, [pressed, motion.press, setIsPressing])

  const handlePress = useCallback(
    (e: GestureResponderEvent) => {
      onPress?.(e)
      if (value) {
        onChange?.(value, !isSelected)
      }
      if (!isControlled) {
        setIsSelected(!isSelected)
        if (isSelected) {
          selected.value = disableUnselectAnimation
            ? 0
            : withTiming(0, motion.press)
        }
      }
    },
    [
      onPress,
      value,
      setIsSelected,
      isSelected,
      onChange,
      selected,
      disableUnselectAnimation,
      motion.press,
      isControlled
    ]
  )

  useEffect(() => {
    setIsSelected(isSelectedProp)
    if (isSelectedProp) {
      selected.value = withTiming(1, motion.press)
    } else {
      selected.value = disableUnselectAnimation
        ? 0
        : withTiming(0, motion.press)
    }
  }, [
    isSelectedProp,
    motion.press,
    selected,
    setIsSelected,
    disableUnselectAnimation
  ])

  useEffect(() => {
    themeNudge.value = themeNudge.value + 1
  }, [
    themeNudge,
    restFill,
    restEdge,
    selectedFill,
    color.text.default,
    onSelectedFill
  ])

  const animatedRootStyles = useAnimatedStyle(() => {
    // eslint-disable-next-line no-unused-expressions
    themeNudge.value
    return {
      opacity: withTiming(disabled ? 0.45 : 1, motion.press),
      backgroundColor: interpolateColor(
        selected.value,
        [0, 1],
        [restFill, selectedFill]
      ),
      borderColor: interpolateColor(
        selected.value,
        [0, 1],
        [restEdge, selectedFill]
      ),
      transform: [{ scale: interpolate(pressed.value, [0, 1], [1, 0.95]) }]
    }
  }, [disabled, restFill, restEdge, selectedFill])

  const animatedBlurStyles = useAnimatedStyle(() => ({
    opacity: 1 - selected.value
  }))

  const animatedTextStyles = useAnimatedStyle(() => {
    // eslint-disable-next-line no-unused-expressions
    themeNudge.value
    return {
      color: interpolateColor(
        selected.value,
        [0, 1],
        [color.text.default, onSelectedFill]
      )
    }
  }, [color.text.default, onSelectedFill])

  const pill = (
    <AnimatedFlex
      accessibilityRole={type}
      accessibilityState={{
        checked: type === 'checkbox' ? isSelected : undefined,
        selected: type === 'radio' ? isSelected : undefined,
        disabled: !!disabled
      }}
      direction='row'
      alignItems='center'
      justifyContent='center'
      alignSelf='flex-start'
      h={PILL_HEIGHT[size]}
      ph={size === 'small' ? 'l' : 'xl'}
      gap='xs'
      style={[
        styles.root,
        { borderRadius: pillRadius },
        hasBlur ? styles.clip : undefined,
        animatedRootStyles,
        fullWidth ? { width: '100%' } : undefined
      ]}
      {...other}
    >
      {hasBlur ? (
        <Animated.View
          pointerEvents='none'
          style={[StyleSheet.absoluteFill, animatedBlurStyles]}
        >
          <BlurView
            blurType={
              isDarkTheme ? 'ultraThinMaterialDark' : 'ultraThinMaterialLight'
            }
            blurAmount={8}
            reducedTransparencyFallbackColor={color.background.surface2}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
      {showCheck ? <IconCheck size='xs' fill={onSelectedFill} /> : null}
      {(isIconOnly || (size !== 'small' && Icon)) && Icon ? (
        <Icon
          size='s'
          fill={isSelected || isPressing ? onSelectedFill : color.icon.default}
        />
      ) : null}
      {displayLabel != null ? (
        <AnimatedText
          numberOfLines={1}
          variant='body'
          style={[animatedTextStyles, { lineHeight: typography.lineHeight.m }]}
        >
          {displayLabel}
        </AnimatedText>
      ) : null}
      {endAdornment}
    </AnimatedFlex>
  )

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onTouchCancel={handleTouchCancel}
      onPress={handlePress}
      hitSlop={DEFAULT_HIT_SLOP}
      accessibilityLabel={isIconOnly ? a11yLabel : undefined}
      style={[
        css({ alignSelf: 'flex-start', borderRadius: cornerRadius['2xl'] }),
        styleProp
      ]}
    >
      {hasOwnGlass ? (
        <LiquidGlassView
          effect={floatingGlassEffect ?? 'none'}
          colorScheme={isDarkTheme ? 'dark' : 'light'}
          style={[styles.clip, { borderRadius: pillRadius }]}
        >
          {pill}
        </LiquidGlassView>
      ) : (
        pill
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  root: {
    borderWidth: StyleSheet.hairlineWidth * 2
  },
  clip: {
    overflow: 'hidden'
  }
})
