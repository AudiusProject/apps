import { useCallback } from 'react'

import { skipButtonMessages } from '@audius/common/messages'
import { route } from '@audius/common/utils'
import { Button } from '@audius/harmony'

import { useNavigateToPage } from 'hooks/useNavigateToPage'

const { SIGN_UP_ARTISTS_PAGE } = route

// Skipping genres still shows the artists step (its Featured tab needs no
// genres). Following artists is what gives a new account's feed something
// to work with.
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
