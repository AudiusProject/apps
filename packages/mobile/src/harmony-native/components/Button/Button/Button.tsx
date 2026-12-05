import type { ReactNativeStyle } from '@emotion/native'
import Color from 'color'
import type { TextStyle, ViewStyle } from 'react-native'
import { Platform } from 'react-native'
import {
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue
} from 'react-native-reanimated'

import type { IconProps } from 'app/harmony-native/icons'

import { useTheme } from '../../../foundations/theme'
import { BaseButton } from '../BaseButton/BaseButton'

import type { ButtonProps } from './types'

export const Button = (props: ButtonProps) => {
  const {
    color,
    hexColor,
    variant = 'primary',
    size = 'default',
    rounded: _roundedIgnored,
    disabled,
    style,
    gradient,
    ...baseProps
  } = props
  const { isLoading, children } = baseProps
  const pressed = useSharedValue(0)

  const isDisabled = disabled || isLoading
  const { type, color: themeColors, spacing, typography } = useTheme()

  const isSmallOrXs = size === 'small' || size === 'xs'
  const isDarkTheme = type !== 'default-light' && type !== 'classic-light'

  const smallHeight = size === 'xs' ? spacing.unit7 : spacing.unit8
  const smallStyles: ReactNativeStyle = {
    gap: spacing.xs,
    height: smallHeight,
    paddingHorizontal: spacing.m
  }

  if (!children) {
    smallStyles.width = smallHeight
  }

  const smallTextStyles: TextStyle = {
    fontFamily: typography.fontByWeight.bold,
    fontSize: typography.size.s,
    lineHeight: typography.lineHeight.s
  }

  const defaultStyles: ReactNativeStyle = {
    gap: spacing.s,
    height: spacing.unit12,
    paddingHorizontal: spacing.xl
  }

  if (!children) {
    defaultStyles.width = spacing.unit12
  }

  const defaultTextStyles: TextStyle = {
    fontFamily: typography.fontByWeight.bold,
    fontSize: typography.size.l,
    lineHeight: typography.lineHeight.l
  }

  const primaryOverrideColor =
    hexColor ??
    (color && color !== 'coinGradient' ? themeColors.special[color] : null)

  // Disabled primary buttons get a faint fill and dimmed content rather than a
  // solid gray slab: in dark themes gray with white bold text still reads as
  // tappable, and in light themes it looks muddy on tinted surfaces. Light
  // themes use a pale wash of the brand color so it stays in palette.
  const isDimmedDisabled = isDisabled && variant === 'primary'
  const dimmedContentColor = isDarkTheme
    ? themeColors.neutral.n400
    : new Color(themeColors.primary.primary).alpha(0.55).rgb().string()

  const primaryStyles: ReactNativeStyle = {
    backgroundColor: isDisabled
      ? isDarkTheme
        ? 'rgba(255,255,255,0.08)'
        : new Color(themeColors.primary.primary).alpha(0.16).rgb().string()
      : themeColors.primary.primary
  }

  const primaryDynamicStyles = {
    // Static white: the theme's `white` token is near-black in dark themes,
    // which rendered dark text on the purple fill.
    default: {
      background: primaryOverrideColor ?? themeColors.primary.primary,
      text: themeColors.text.staticWhite,
      icon: themeColors.icon.staticWhite,
      border: primaryOverrideColor ?? themeColors.primary.primary
    },
    press: {
      background: new Color(primaryOverrideColor ?? themeColors.primary.primary)
        .darken(0.2)
        .hex(),
      text: themeColors.text.staticWhite,
      icon: themeColors.icon.staticWhite,
      border: new Color(primaryOverrideColor ?? themeColors.primary.primary)
        .darken(0.2)
        .hex()
    }
  }

  const secondaryStyles: ReactNativeStyle = {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: themeColors.border.strong,

    ...(isDisabled && {
      backgroundColor: themeColors.neutral.n150
    })
  }
  const secondaryDynamicStyles = {
    default: {
      background: 'transparent',
      text: themeColors.text.default,
      icon: themeColors.icon.default,
      border: themeColors.border.strong
    },
    press: {
      background: new Color(primaryOverrideColor ?? themeColors.primary.primary)
        .darken(0.2)
        .hex(),
      text: themeColors.text.staticWhite,
      icon: themeColors.icon.staticWhite,
      border: new Color(primaryOverrideColor ?? themeColors.primary.primary)
        .darken(0.2)
        .hex()
    }
  }

  const tertiaryStyles: ReactNativeStyle = {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: themeColors.border.default,

    ...(isDisabled && {
      opacity: 0.45
    })
  }
  const tertiaryDynamicStyles = {
    default: {
      // Frosted fill that lets glass/gradient surfaces show through.
      background: isDarkTheme
        ? 'rgba(255,255,255,0.08)'
        : 'rgba(255,255,255,0.7)',
      text: themeColors.text.default,
      icon: themeColors.icon.default,
      border: themeColors.border.default
    },
    press: {
      background: themeColors.background.surface2,
      text: themeColors.text.default,
      icon: themeColors.icon.default,
      border: themeColors.border.strong
    }
  }

  const destructiveStyles: ReactNativeStyle = {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: themeColors.special.red,

    ...(isDisabled && {
      opacity: 0.45
    })
  }
  const destructiveDynamicStyles = {
    default: {
      background: 'transparent',
      text: themeColors.text.danger,
      icon: themeColors.icon.danger,
      border: themeColors.special.red
    },
    press: {
      background: themeColors.special.red,
      text: themeColors.text.staticWhite,
      icon: themeColors.icon.staticWhite,
      border: themeColors.special.red
    }
  }

  const dynamicStyles =
    variant === 'secondary'
      ? secondaryDynamicStyles
      : variant === 'tertiary'
        ? tertiaryDynamicStyles
        : variant === 'destructive'
          ? destructiveDynamicStyles
          : primaryDynamicStyles

  // Every button is a capsule. `rounded` is kept for API compatibility.
  const height = isSmallOrXs ? smallHeight : spacing.unit12
  const buttonStyles: ViewStyle = {
    borderWidth: 0,
    borderRadius: height / 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...(variant === 'secondary'
      ? secondaryStyles
      : variant === 'tertiary'
        ? tertiaryStyles
        : variant === 'destructive'
          ? destructiveStyles
          : primaryStyles),

    ...(isSmallOrXs ? smallStyles : defaultStyles),

    ...(isDisabled && { shadowColor: 'transparent' })
  }

  const animatedButtonStyles = useAnimatedStyle(() => {
    return {
      borderColor: isDisabled
        ? buttonStyles.borderColor
        : interpolateColor(
            pressed.value,
            [0, 1],
            [dynamicStyles.default.border, dynamicStyles.press.border]
          ),
      backgroundColor: isDisabled
        ? buttonStyles.backgroundColor
        : interpolateColor(
            pressed.value,
            [0, 1],
            [dynamicStyles.default.background, dynamicStyles.press.background]
          )
    }
  }, [isDisabled, variant, color, type])

  const textStyles = isSmallOrXs ? smallTextStyles : defaultTextStyles

  const animatedTextStyles = useAnimatedStyle(() => {
    return {
      color: isDimmedDisabled
        ? dimmedContentColor
        : interpolateColor(
            pressed.value,
            [0, 1],
            [dynamicStyles.default.text, dynamicStyles.press.text]
          )
    }
  }, [variant, type, isDimmedDisabled])

  const animatedIconProps = useAnimatedProps(
    () => ({
      fill: isDimmedDisabled
        ? dimmedContentColor
        : isDisabled && variant === 'secondary'
          ? themeColors.icon.staticWhite
          : interpolateColor(
              pressed.value,
              [0, 1],
              [dynamicStyles.default.icon, dynamicStyles.press.icon]
            )
    }),
    [variant, isDisabled, type]
  )

  const staticIconProps = {
    fill: isDimmedDisabled
      ? dimmedContentColor
      : isDisabled && variant === 'secondary'
        ? themeColors.icon.staticWhite
        : dynamicStyles.default.icon
  }

  const textColor =
    (variant === 'secondary' && !isDisabled) || variant === 'tertiary'
      ? 'default'
      : variant === 'destructive'
        ? 'danger'
        : 'staticWhite'

  const iconSize: IconProps['size'] = isSmallOrXs ? 's' : 'm'

  const loaderSize = isSmallOrXs ? 16 : 20

  return (
    <BaseButton
      disabled={isDisabled}
      style={[buttonStyles, animatedButtonStyles, style]}
      gradient={variant === 'primary' ? gradient : undefined}
      sharedValue={pressed}
      styles={{
        text: [textStyles, animatedTextStyles]
      }}
      innerProps={{
        text: {
          color: textColor
        },
        icon:
          Platform.OS === 'android'
            ? {
                ...staticIconProps,
                size: iconSize
              }
            : {
                animatedProps: animatedIconProps,
                size: iconSize
              },
        loader: {
          style: {
            height: loaderSize,
            width: loaderSize
          },
          fill: isDimmedDisabled
            ? dimmedContentColor
            : themeColors.text[textColor]
        }
      }}
      {...baseProps}
    />
  )
}
