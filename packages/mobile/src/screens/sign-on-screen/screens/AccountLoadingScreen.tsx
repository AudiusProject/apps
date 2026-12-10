import { useCallback, useEffect } from 'react'

import {
  finishSignUp,
  signUp
} from '@audius/web/src/common/store/pages/signon/actions'
import {
  getAccountReady,
  getStatus
} from '@audius/web/src/common/store/pages/signon/selectors'
import { EditingStatus } from '@audius/web/src/common/store/pages/signon/types'
import { useDispatch, useSelector } from 'react-redux'

import { Button, Flex } from '@audius/harmony-native'
import LoadingSpinner from 'app/components/loading-spinner'
import { useNavigation } from 'app/hooks/useNavigation'

import { GlassCard, Heading, Page } from '../components/layout'
import { useFastReferral } from '../hooks/useFastReferral'
import type { SignOnScreenParamList } from '../types'

const messages = {
  heading: 'Your Account is Almost Ready to Rock 🤘',
  description: "We're just finishing up a few things...",
  failureHeading: "We Couldn't Finish Creating Your Account",
  failureDescription:
    'Your login is saved. Try again to finish creating your account.',
  retry: 'Try Again'
}

export const AccountLoadingScreen = () => {
  const dispatch = useDispatch()
  const navigation = useNavigation<SignOnScreenParamList>()
  const isFastReferral = useFastReferral()
  const accountReady = useSelector(getAccountReady)
  const accountCreationStatus = useSelector(getStatus)

  const isAccountReady = isFastReferral
    ? accountReady
    : accountReady || accountCreationStatus === EditingStatus.SUCCESS
  const didAccountCreationFail = accountCreationStatus === EditingStatus.FAILURE

  const handleRetry = useCallback(() => {
    dispatch(signUp())
  }, [dispatch])

  useEffect(() => {
    if (isAccountReady) {
      dispatch(finishSignUp())
      navigation.navigate('HomeStack', { screen: 'Trending' }, { pop: true })
    }
  }, [isAccountReady, dispatch, navigation])

  return (
    <Page justifyContent='center' pb='3xl'>
      <GlassCard
        strong
        contentStyle={{
          padding: 32,
          gap: 24,
          alignItems: 'center'
        }}
      >
        {didAccountCreationFail ? null : (
          <LoadingSpinner style={{ height: 40, width: 40 }} />
        )}
        <Flex justifyContent='center'>
          <Heading
            heading={
              didAccountCreationFail
                ? messages.failureHeading
                : messages.heading
            }
            description={
              didAccountCreationFail
                ? messages.failureDescription
                : messages.description
            }
            centered
          />
        </Flex>
        {didAccountCreationFail ? (
          <Button variant='primary' rounded fullWidth onPress={handleRetry}>
            {messages.retry}
          </Button>
        ) : null}
      </GlassCard>
    </Page>
  )
}
