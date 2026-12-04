import { useCallback } from 'react'

import { useHasAccount, useIsAccountLoaded } from '@audius/common/api'
import { Name } from '@audius/common/models'
import type { CreateAccountOpen } from '@audius/common/models'
import { make } from 'common/store/analytics/actions'
import { openSignOn } from 'common/store/pages/signon/actions'
import { useDispatch } from 'react-redux'

type Source = CreateAccountOpen['source']

/**
 * Returns a function that opens sign-up for someone who is listening without
 * an account. Pass `signIn` to open the sign-in screen instead.
 */
export const useOpenSignOn = (source: Source = 'social action') => {
  const dispatch = useDispatch()
  return useCallback(
    (signIn = false) => {
      dispatch(openSignOn(signIn))
      dispatch(make(Name.CREATE_ACCOUNT_OPEN, { source }))
    },
    [dispatch, source]
  )
}

/**
 * Wraps an action that needs an account. Without one, the action is skipped
 * and sign-up opens over the app instead.
 */
export const useRequiresAccountCallback = <
  T extends (...args: any[]) => unknown
>(
  callback: T,
  source: Source = 'social action'
) => {
  const hasAccount = useHasAccount()
  const isAccountLoaded = useIsAccountLoaded()
  const openSignOnScreen = useOpenSignOn(source)

  return useCallback(
    (...args: Parameters<T>) => {
      if (hasAccount) return callback(...args)
      // Still finding out whether someone is signed in: do nothing yet
      if (!isAccountLoaded) return undefined
      openSignOnScreen()
      return undefined
    },
    [callback, hasAccount, isAccountLoaded, openSignOnScreen]
  ) as T
}
