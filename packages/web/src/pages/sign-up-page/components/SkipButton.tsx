import { useCallback } from 'react'

import { skipButtonMessages } from '@audius/common/messages'
import { route } from '@audius/common/utils'
import { Button } from '@audius/harmony'

import { useNavigateToPage } from 'hooks/useNavigateToPage'

const { SIGN_UP_ARTISTS_PAGE } = route

export const SkipButton = () => {
  const navigate = useNavigateToPage()

  const handleSkip = useCallback(() => {
    navigate(SIGN_UP_ARTISTS_PAGE)
  }, [navigate])

  return (
    <Button variant='secondary' fullWidth onClick={handleSkip}>
      {skipButtonMessages.skipThisStep}
    </Button>
  )
}
