import { useCallback } from 'react'

import { skipButtonMessages } from '@audius/common/messages'

import { Button } from '@audius/harmony-native'
import { useNavigation } from 'app/hooks/useNavigation'

import type { SignOnScreenParamList } from '../types'

export const SkipButton = () => {
  const navigation = useNavigation<SignOnScreenParamList>()

  const handleSkip = useCallback(() => {
    navigation.navigate('SelectArtists')
  }, [navigation])

  return (
    <Button variant='tertiary' rounded fullWidth onPress={handleSkip}>
      {skipButtonMessages.skipThisStep}
    </Button>
  )
}
