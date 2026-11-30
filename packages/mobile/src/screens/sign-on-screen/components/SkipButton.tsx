import { useCallback } from 'react'

import { skipButtonMessages } from '@audius/common/messages'

import { Button } from '@audius/harmony-native'
import { useNavigation } from 'app/hooks/useNavigation'

import type { SignOnScreenParamList } from '../types'

// Skipping genres still shows the artists step (its Featured tab needs no
// genres). Following artists is what gives a new account's feed something
// to work with.
export const SkipButton = () => {
  const navigation = useNavigation<SignOnScreenParamList>()

  const handleSkip = useCallback(() => {
    navigation.navigate('SelectArtists')
  }, [navigation])

  return (
    <Button variant='secondary' fullWidth onPress={handleSkip}>
      {skipButtonMessages.skipThisStep}
    </Button>
  )
}
