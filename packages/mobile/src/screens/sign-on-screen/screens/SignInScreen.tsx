import type { Ref } from 'react'
import { forwardRef, useCallback, useEffect, useMemo, useRef } from 'react'

import { useQueryContext } from '@audius/common/api'
import { signInPageMessages } from '@audius/common/messages'
import {
  signInSchema,
  signInErrorMessages,
  emailSchemaMessages
} from '@audius/common/schemas'
import {
  getEmailField,
  getPasswordField,
  getRequiresOtp,
  getStatus
} from '@audius/web/src/common/store/pages/signon/selectors'
import { useQueryClient } from '@tanstack/react-query'
import { setValueField, signIn } from 'common/store/pages/signon/actions'
import { Formik, useField } from 'formik'
import { useDispatch, useSelector } from 'react-redux'
import { toFormikValidationSchema } from 'zod-formik-adapter'

import type { TextInputRef } from '@audius/harmony-native'
import { Button, Flex, IconArrowRight, TextLink } from '@audius/harmony-native'
import { PasswordField } from 'app/components/fields'
import { useDrawer } from 'app/hooks/useDrawer'
import { useNavigation } from 'app/hooks/useNavigation'

import { EmailField } from '../components/EmailField'
import { GuestEmailHint } from '../components/GuestEmailHint'
import { Heading } from '../components/layout'
import type { SignOnScreenParamList } from '../types'
import { useTrackScreen } from '../utils/useTrackScreen'

type SignInValues = {
  email: string
  password: string
}

export const SignInScreen = () => {
  const dispatch = useDispatch()
  const { value: existingEmail } = useSelector(getEmailField)
  const { value: existingPassword } = useSelector(getPasswordField)
  const signInStatus = useSelector(getStatus)
  const { onOpen } = useDrawer('ForgotPassword')
  const requiresOtp = useSelector(getRequiresOtp)
  const navigation = useNavigation<SignOnScreenParamList>()
  const queryClient = useQueryClient()
  const passwordRef = useRef<TextInputRef>(null)
  useTrackScreen('SignIn')

  const queryContext = useQueryContext()
  const SignInSchema = useMemo(
    () => toFormikValidationSchema(signInSchema(queryContext, queryClient)),
    [queryContext, queryClient]
  )

  useEffect(() => {
    if (requiresOtp) {
      navigation.navigate('ConfirmEmail')
      dispatch(setValueField('password', existingPassword))
    }
  }, [dispatch, existingPassword, navigation, requiresOtp])

  const initialValues = {
    email: existingEmail ?? '',
    password: existingPassword ?? ''
  }

  const handleSubmit = useCallback(
    async (values: SignInValues) => {
      const { email, password } = values
      dispatch(setValueField('email', email))
      dispatch(setValueField('password', password))
      dispatch(signIn(email, password))
    },
    [dispatch]
  )

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={SignInSchema}
      validateOnChange={false}
      onSubmit={handleSubmit}
    >
      {({ handleSubmit, errors }) => {
        const hideEmailError =
          errors.email === emailSchemaMessages.guestAccountExists
        return (
          <>
            <Heading heading={signInPageMessages.title} centered />
            <Flex gap='l'>
              <EmailField
                name='email'
                label={signInPageMessages.emailLabel}
                textContentType='username'
                autoComplete='username'
                error={hideEmailError ? false : undefined}
                helperText={hideEmailError ? false : undefined}
                returnKeyType='next'
                submitBehavior='submit'
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <SignInPasswordField
                ref={passwordRef}
                onSubmit={() => handleSubmit()}
              />
              <GuestEmailHint />
            </Flex>
            <Flex gap='l'>
              <Button
                size='default'
                fullWidth
                rounded
                iconRight={IconArrowRight}
                isLoading={signInStatus === 'loading'}
                onPress={async () => await handleSubmit()}
              >
                {signInPageMessages.signIn}
              </Button>
              <TextLink variant='visible' textAlign='center' onPress={onOpen}>
                {signInPageMessages.forgotPassword}
              </TextLink>
            </Flex>
          </>
        )
      }}
    </Formik>
  )
}

type SignInPasswordFieldProps = { onSubmit: () => void }

const SignInPasswordField = forwardRef(function SignInPasswordField(
  props: SignInPasswordFieldProps,
  ref: Ref<TextInputRef>
) {
  const { onSubmit } = props
  const signInError = useSelector((state: any) =>
    getPasswordField(state)?.error.includes('400')
  )
  const [, { error }, { setError }] = useField('password')

  useEffect(() => {
    if (signInError) {
      setError(signInErrorMessages.invalidCredentials)
    }
  }, [setError, signInError])

  return (
    <PasswordField
      name='password'
      label={signInPageMessages.passwordLabel}
      autoComplete='current-password'
      textContentType='password'
      helperText={error}
      ref={ref}
      returnKeyType='done'
      onSubmitEditing={onSubmit}
    />
  )
})
