import type { ReactNode } from 'react'
import React, { useMemo } from 'react'

import { useHeaderHeight } from '@react-navigation/elements'
import { useFormikContext } from 'formik'
import type { ScrollViewProps } from 'react-native'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { FlexProps, BoxProps, ButtonProps } from '@audius/harmony-native'
import { Button, Flex, Text, spacing } from '@audius/harmony-native'
import { KeyboardAvoidingView, ScrollView } from 'app/components/core'

import { useFastReferral } from '../hooks/useFastReferral'

import { GlassCard } from './glass/GlassCard'
import { SignOnBackdrop } from './glass/SignOnBackdrop'
import { StepProgress } from './glass/StepProgress'

export { GlassCard } from './glass/GlassCard'
export { SignOnBackdrop } from './glass/SignOnBackdrop'

const messages = {
  continue: 'Continue'
}

export const gutterSize = 'l'

/** Approximate height of the floating glass footer, used to pad scroll content. */
export const FOOTER_CLEARANCE = 48 + spacing.l * 2 + spacing.xl + spacing.l

type PageProps = FlexProps & {
  centered?: boolean
  noGutter?: boolean
}

/**
 * Full-bleed sign-up page: aurora backdrop, content laid out below the
 * transparent navigation header.
 */
export const Page = (props: PageProps) => {
  const { children, style, noGutter, ...other } = props
  const headerHeight = useHeaderHeight()

  return (
    <View style={styles.page}>
      <SignOnBackdrop />
      <Flex
        direction='column'
        flex={1}
        gap='2xl'
        ph={noGutter ? undefined : gutterSize}
        style={[{ paddingTop: headerHeight + spacing.m }, style]}
        {...other}
      >
        {children}
      </Flex>
    </View>
  )
}

/** Scroll container for pages with a floating footer. */
export const PageScrollView = (props: ScrollViewProps) => {
  const { contentContainerStyle, ...other } = props
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps='handled'
      contentContainerStyle={[
        { paddingBottom: FOOTER_CLEARANCE, paddingTop: spacing.xs },
        contentContainerStyle
      ]}
      {...other}
    />
  )
}

type PageFooterProps = {
  prefix?: ReactNode
  postfix?: ReactNode
  buttonProps?: Partial<ButtonProps>
  centered?: boolean
  avoidKeyboard?: boolean
  requireDirty?: boolean
  /** @deprecated retained for API compatibility; the glass footer has no shadow variants */
  shadow?: string
} & Omit<BoxProps, 'prefix'>

/**
 * Floating Liquid Glass panel pinned to the bottom of the screen holding the
 * primary call to action.
 */
export const PageFooter = (props: PageFooterProps) => {
  const {
    prefix,
    postfix,
    buttonProps,
    avoidKeyboard,
    requireDirty = true
  } = props
  const insets = useSafeAreaInsets()
  const { handleSubmit, dirty, isValid } = useFormikContext() ?? {}

  const KeyboardAvoidContainer = useMemo(
    () => (avoidKeyboard ? KeyboardAvoidingView : View),
    [avoidKeyboard]
  )

  return (
    <View
      pointerEvents='box-none'
      style={[
        styles.footer,
        { bottom: Math.max(insets.bottom, spacing.l) - spacing.xs }
      ]}
    >
      <KeyboardAvoidContainer keyboardShowingOffset={spacing.unit5}>
        <GlassCard strong radius={32} contentStyle={styles.footerContent}>
          {prefix}
          <Button
            fullWidth
            rounded
            disabled={requireDirty ? !dirty || !isValid : !isValid}
            onPress={() => handleSubmit?.()}
            {...buttonProps}
          >
            {messages.continue}
          </Button>
          {postfix}
        </GlassCard>
      </KeyboardAvoidContainer>
    </View>
  )
}

type HeadingProps = {
  prefix?: any
  postfix?: any
  heading: any
  description?: any
  centered?: boolean
  /** 1-indexed step within the sign-up flow; renders a progress indicator. */
  step?: number
  totalSteps?: number
} & Omit<FlexProps & BoxProps, 'prefix'>

export const Heading = (props: HeadingProps) => {
  const {
    prefix,
    heading,
    description,
    postfix,
    centered,
    step,
    totalSteps,
    ...other
  } = props
  // Fast-referral sign ups skip genre + artist selection.
  const isFastReferral = useFastReferral()
  const total = totalSteps ?? (isFastReferral ? 3 : 5)

  return (
    <Flex
      gap='m'
      direction='column'
      alignItems={centered ? 'center' : 'stretch'}
      {...other}
    >
      {step ? (
        <Flex pb='s'>
          <StepProgress step={step} total={total} />
        </Flex>
      ) : null}
      {prefix}
      <Text
        variant='heading'
        color='heading'
        size='l'
        textAlign={centered ? 'center' : 'left'}
      >
        {heading}
      </Text>
      {description ? (
        <Text
          size='l'
          variant='body'
          color='subdued'
          textAlign={centered ? 'center' : 'left'}
        >
          {description}
        </Text>
      ) : undefined}
      {postfix}
    </Flex>
  )
}

type ReadOnlyFieldProps = {
  label: string
  value: string | ReactNode
}

export const ReadOnlyField = (props: ReadOnlyFieldProps) => {
  const { label, value } = props

  return (
    <Flex gap='xs'>
      <Text variant='label' size='xs' color='subdued'>
        {label}
      </Text>
      <Text variant='body' size='l' strength='strong'>
        {value}
      </Text>
    </Flex>
  )
}

type FormCardProps = {
  children?: ReactNode
  /** Remove inner padding, e.g. when the card starts with a full-bleed image. */
  flush?: boolean
}

/** Frosted glass card that groups a screen's form fields. */
export const FormCard = (props: FormCardProps) => {
  const { children, flush } = props
  return (
    <GlassCard strong contentStyle={flush ? undefined : styles.formCard}>
      {children}
    </GlassCard>
  )
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    zIndex: 1
  },
  footer: {
    position: 'absolute',
    left: spacing.m,
    right: spacing.m
  },
  footerContent: {
    padding: spacing.m,
    gap: spacing.m,
    alignItems: 'center'
  },
  formCard: {
    padding: spacing.l,
    gap: spacing.l
  }
})
