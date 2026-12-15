import type { ReactNode, Ref } from 'react'
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useId,
  useRef
} from 'react'

import { css } from '@emotion/native'
import type {
  NativeSyntheticEvent,
  TextInputChangeEventData,
  TextInputFocusEventData,
  ViewStyle
} from 'react-native'
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput as RNTextInput
} from 'react-native'
import { Gesture, GestureDetector, State } from 'react-native-gesture-handler'
import Animated, {
  FadeIn,
  FadeOut,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import { useTheme } from '@audius/harmony-native'
import type { TextColors } from '@audius/harmony-native'
import {
  isLiquidGlassAvailable,
  LiquidGlassView
} from 'app/components/core/Screen/LiquidGlass'

import { useControlled } from '../../../hooks/useControlled'
import { useFocusState } from '../../../hooks/useFocusState'
import { mergeRefs } from '../../../utils/mergeRefs'
import type { TextSize } from '../../Text/Text'
import { Text } from '../../Text/Text'
import { Flex } from '../../layout'

import { TextInputAccessoryView } from './TextInputAccessoryView'
import { TextInputSize, type TextInputProps } from './types'

const inputAccessoryViewID = 'harmonyInputAccessoryView'

const KEYBOARDS_WITHOUT_RETURN = new Set([
  'number-pad',
  'phone-pad',
  'decimal-pad',
  'numeric'
])
const AnimatedText = Animated.createAnimatedComponent(Text)

const AnimatedFlex = Animated.createAnimatedComponent(Flex)

export type TextInputRef = RNTextInput
export type TextInputChangeEvent =
  NativeSyntheticEvent<TextInputChangeEventData>

const FIELD_RADIUS = 16

export const TextInputGlassContext = createContext(false)

type FieldShellProps = {
  glowColor: string
  glowStyle: ReturnType<typeof useAnimatedStyle>
  containerStyle: ViewStyle
  children: ReactNode
}

const FieldShell = (props: FieldShellProps) => {
  const { glowColor, glowStyle, containerStyle, children } = props
  return (
    <Animated.View
      style={[
        containerStyle,
        {
          shadowColor: glowColor,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 0 }
        },
        glowStyle
      ]}
    >
      {children}
    </Animated.View>
  )
}

type FieldSurfaceProps = {
  glass: boolean
  isDark: boolean
  children: ReactNode
}

const FieldSurface = (props: FieldSurfaceProps) => {
  const { glass, isDark, children } = props
  if (!glass) return <>{children}</>
  return (
    <LiquidGlassView
      effect='clear'
      interactive
      colorScheme={isDark ? 'dark' : 'light'}
      style={styles.glassSurface}
    >
      {children}
    </LiquidGlassView>
  )
}

const styles = StyleSheet.create({
  glassSurface: {
    width: '100%',
    height: '100%',
    borderRadius: FIELD_RADIUS
  }
})

export const TextInput = forwardRef(
  (props: TextInputProps, ref: Ref<TextInputRef>) => {
    const {
      'aria-label': ariaLabel,
      required,
      maxLength,
      showMaxLengthThreshold = 0.7,
      maxLengthWarningThreshold = 0.9,
      size = TextInputSize.DEFAULT,
      hideLabel,
      label: labelProp,
      value: valueProp,
      id: idProp,
      warning,
      error,
      disabled,
      onChange,
      onFocus: onFocusProp,
      onBlur: onBlurProp,
      placeholder,
      helperText,
      helperTextColor = 'subdued',
      startAdornmentText,
      endAdornmentText,
      startIcon: StartIcon,
      endIcon: EndIcon,
      IconProps,
      endAdornment: endAdornmentProp,
      _incorrectError,
      _isFocused,
      _disablePointerEvents,
      style,
      innerContainerStyle,
      inputStyle,
      TextInputComponent = RNTextInput,
      ...other
    } = props
    const needsAccessoryBar =
      Boolean(other.multiline) ||
      KEYBOARDS_WITHOUT_RETURN.has(other.keyboardType ?? '')

    const [value, setValueState] = useControlled({
      componentName: 'TextInput',
      controlledProp: valueProp,
      defaultValue: undefined,
      stateName: 'value'
    })

    const innerInputRef = useRef<RNTextInput>(null)

    const { typography, color, motion, type, spacing } = useTheme()
    const isDarkTheme = type !== 'default-light' && type !== 'classic-light'
    const isGlass = useContext(TextInputGlassContext)
    const isLiquidGlass = isGlass && isLiquidGlassAvailable
    const glowOpacity = isGlass ? 0 : 0.45
    const restingBorderColor = isDarkTheme
      ? 'rgba(255,255,255,0.16)'
      : 'rgba(17,17,17,0.14)'
    const fieldFill = isLiquidGlass
      ? 'transparent'
      : isDarkTheme
        ? 'rgba(255,255,255,0.07)'
        : 'rgba(255,255,255,0.62)'

    let endAdornment: null | ReactNode
    if (EndIcon != null) {
      endAdornment = <EndIcon size='m' color='subdued' {...IconProps} />
    } else if (endAdornmentProp != null) {
      endAdornment = endAdornmentProp
    } else {
      endAdornment = null
    }

    const focused = useSharedValue(_isFocused ? 1 : 0)
    const focusedLabel = useSharedValue(_isFocused ? 1 : 0)

    const handleFocus = useCallback(
      (e: TextInputChangeEvent) => {
        focused.value = withTiming(1, motion.press)
        focusedLabel.value = withTiming(1, motion.expressive)
        onFocusProp?.(e)
      },
      [focused, focusedLabel, motion.expressive, motion.press, onFocusProp]
    )

    const handleBlur = useCallback(
      (e: NativeSyntheticEvent<TextInputFocusEventData>) => {
        focused.value = withTiming(0, motion.press)
        focusedLabel.value = withTiming(0, motion.expressive)
        onBlurProp?.(e)
      },
      [focused, focusedLabel, motion.expressive, motion.press, onBlurProp]
    )

    const [isFocusedState, onFocus, onBlur] = useFocusState(
      handleFocus,
      handleBlur
    )

    const isFocused = _isFocused ?? isFocusedState

    const backupId = useId()
    const id = idProp ?? backupId

    const characterCount = value !== undefined ? `${value}`.length : 0
    const hasValue = characterCount > 0

    const shouldShowLabel =
      !hideLabel &&
      size !== TextInputSize.SMALL &&
      size !== TextInputSize.EXTRA_SMALL
    const labelText = required ? `${labelProp} *` : labelProp
    const placeholderText =
      required && hideLabel ? `${placeholder} *` : placeholder
    const helperTextSize: TextSize =
      size === TextInputSize.EXTRA_SMALL
        ? 'xs'
        : size === TextInputSize.SMALL
          ? 'xs'
          : 's'

    const shouldShowPlaceholder = isFocused || !shouldShowLabel
    const shouldShowAdornments = isFocused || hasValue || !shouldShowLabel
    const shouldShowMaxLengthText =
      isFocused &&
      maxLength &&
      characterCount >= showMaxLengthThreshold * maxLength
    let maxLengthTextColor: TextColors = 'default'
    if (maxLength && characterCount > maxLength) {
      maxLengthTextColor = 'danger'
    } else if (
      maxLength &&
      characterCount >= maxLengthWarningThreshold * maxLength
    ) {
      maxLengthTextColor = 'warning'
    }

    const isSmall =
      size === TextInputSize.SMALL || size === TextInputSize.EXTRA_SMALL
    const isExtraSmall = size === TextInputSize.EXTRA_SMALL
    const statusColor = disabled
      ? 'subdued'
      : error
        ? 'danger'
        : warning || _incorrectError
          ? 'warning'
          : undefined

    const handlePressRoot = useCallback(() => {
      if (!isFocused) {
        innerInputRef.current?.focus()
      }
    }, [isFocused])

    const handleChange = useCallback(
      (e: NativeSyntheticEvent<TextInputChangeEventData>) => {
        onChange?.(e)
        setValueState(e.nativeEvent.text)
      },
      [onChange, setValueState]
    )

    const tap = Gesture.Tap()
      .onBegin(() => {
        if (!isFocused) {
          focused.value = withTiming(1, motion.press)
        }
      })
      .onFinalize((event) => {
        if (event.state !== State.END && !isFocused) {
          focused.value = withTiming(0, motion.press)
        }
      })

    const animatedRootStyles = useAnimatedStyle(() => {
      const staticBorderColor = _isFocused
        ? color.primary.primary
        : statusColor
          ? color.text[statusColor]
          : undefined

      return {
        borderColor:
          staticBorderColor ??
          interpolateColor(
            focused.value,
            [0, 1],
            [restingBorderColor, color.primary.primary]
          )
      }
    }, [statusColor, _isFocused, type, restingBorderColor])

    const animatedGlowStyle = useAnimatedStyle(
      () => ({
        shadowOpacity: interpolate(focused.value, [0, 1], [0, glowOpacity])
      }),
      [glowOpacity]
    )

    const animatedLabelStyle = useAnimatedStyle(() => ({
      fontSize: hasValue
        ? typography.size.s
        : interpolate(
            focusedLabel.value,
            [0, 1],
            [typography.size.m, typography.size.s]
          ),
      transform: [
        {
          translateY: hasValue
            ? 0
            : interpolate(focusedLabel.value, [0, 1], [13, 0])
        }
      ]
    }))

    return (
      <Flex
        direction='column'
        gap='xs'
        alignItems='flex-start'
        w='100%'
        style={[style, inputStyle]}
      >
        <Pressable
          onPress={handlePressRoot}
          pointerEvents={disabled || _disablePointerEvents ? 'none' : undefined}
        >
          <GestureDetector gesture={tap}>
            <FieldShell
              glowColor={color.primary.primary}
              glowStyle={animatedGlowStyle}
              containerStyle={StyleSheet.flatten([
                css({
                  width: '100%',
                  height: isExtraSmall
                    ? spacing['2xl']
                    : isSmall
                      ? spacing['3xl']
                      : spacing['4xl'],
                  borderRadius: FIELD_RADIUS
                }),
                inputStyle
              ])}
            >
              <FieldSurface glass={isLiquidGlass} isDark={isDarkTheme}>
                <AnimatedFlex
                  h='100%'
                  w='100%'
                  direction='row'
                  alignItems='center'
                  border={disabled ? 'default' : 'strong'}
                  borderRadius='s'
                  backgroundColor='surface1'
                  ph={isExtraSmall ? 's' : isSmall ? 'm' : 'l'}
                  gap={isExtraSmall || isSmall ? 's' : 'm'}
                  style={[
                    { borderRadius: FIELD_RADIUS, backgroundColor: fieldFill },
                    animatedRootStyles,
                    innerContainerStyle,
                    inputStyle
                  ]}
                >
                  {StartIcon ? (
                    <StartIcon
                      size={isExtraSmall ? 's' : isSmall ? 'l' : 'm'}
                      color='subdued'
                      {...IconProps}
                    />
                  ) : null}
                  <Flex
                    direction='column'
                    gap='xs'
                    justifyContent='center'
                    flex={1}
                  >
                    {shouldShowLabel ? (
                      <Flex
                        direction='row'
                        alignItems='center'
                        justifyContent='space-between'
                        gap='s'
                      >
                        <AnimatedText
                          nativeID={id}
                          variant='body'
                          color='subdued'
                          style={[
                            css({ overflow: 'hidden', zIndex: 2 }),
                            animatedLabelStyle
                          ]}
                          ellipsizeMode='tail'
                        >
                          {labelText}
                        </AnimatedText>
                        {shouldShowMaxLengthText ? (
                          <Text
                            variant='body'
                            size='xs'
                            color={maxLengthTextColor}
                          >
                            {characterCount}/{maxLength}
                          </Text>
                        ) : null}
                      </Flex>
                    ) : null}

                    <Flex
                      direction='row'
                      alignItems='center'
                      justifyContent='space-between'
                      style={inputStyle}
                    >
                      {startAdornmentText && shouldShowAdornments ? (
                        <Text variant='title' size='l' color='subdued'>
                          {startAdornmentText}
                        </Text>
                      ) : null}
                      <TextInputComponent
                        ref={mergeRefs([innerInputRef, ref])}
                        value={value}
                        accessibilityLabel={
                          Platform.OS === 'ios' ? labelProp : undefined
                        }
                        accessibilityLabelledBy={
                          Platform.OS === 'android' ? id : undefined
                        }
                        maxLength={maxLength}
                        placeholder={
                          shouldShowPlaceholder ? placeholderText : undefined
                        }
                        placeholderTextColor={color.text.subdued}
                        underlineColorAndroid='transparent'
                        aria-label={ariaLabel ?? labelText}
                        style={[
                          css({
                            flex: 1,
                            height: isExtraSmall
                              ? 18
                              : !isSmall
                                ? 23
                                : undefined,
                            padding: 0,
                            fontSize:
                              typography.size[
                                isExtraSmall ? 's' : isSmall ? 'm' : 'l'
                              ],
                            fontFamily: typography.fontByWeight.medium,
                            color: color.text[disabled ? 'subdued' : 'default']
                          })
                          // inputStyle
                        ]}
                        onChange={handleChange}
                        onFocus={onFocus}
                        onBlur={onBlur}
                        selectionColor={color.primary.primary}
                        inputAccessoryViewID={
                          needsAccessoryBar ? inputAccessoryViewID : undefined
                        }
                        {...other}
                      />
                      {endAdornmentText && shouldShowAdornments ? (
                        <Text variant='label' size='l' color='subdued'>
                          {endAdornmentText}
                        </Text>
                      ) : null}
                    </Flex>
                  </Flex>
                  {endAdornment}
                </AnimatedFlex>
              </FieldSurface>
            </FieldShell>
          </GestureDetector>
        </Pressable>
        {helperText ? (
          <AnimatedText
            entering={FadeIn}
            exiting={FadeOut}
            variant='body'
            size={helperTextSize}
            color={statusColor ?? helperTextColor}
            style={{
              paddingHorizontal: isExtraSmall
                ? spacing.s
                : isSmall
                  ? spacing.m
                  : spacing.l
            }}
          >
            {helperText}
          </AnimatedText>
        ) : null}
        {needsAccessoryBar ? (
          <TextInputAccessoryView nativeID={inputAccessoryViewID} />
        ) : null}
      </Flex>
    )
  }
)
