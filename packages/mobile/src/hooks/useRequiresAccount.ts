import { useCallback } from 'react'

import { useHasAccount, useIsAccountLoaded } from '@audius/common/api'
import { Name } from '@audius/common/models'
import type { CreateAccountOpen } from '@audius/common/models'
import { make } from 'common/store/analytics/actions'
import { openSignOn } from 'common/store/pages/signon/actions'
import { useDispatch } from 'react-redux'

type Source = CreateAccountOpen['source']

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

export const useIsGuest = () => {
  const hasAccount = useHasAccount()
  const isAccountLoaded = useIsAccountLoaded()
  return isAccountLoaded && !hasAccount
}

export const useRequiresAccountHandler = <
  T extends (...args: any[]) => unknown
>(
  handler: T,
  source: Source = 'social action'
) => {
  const hasAccount = useHasAccount()
  const isAccountLoaded = useIsAccountLoaded()
  const openSignOnScreen = useOpenSignOn(source)

  return useCallback(
    (...args: Parameters<T>) => {
      if (hasAccount) return handler(...args)
      if (!isAccountLoaded) return undefined
      openSignOnScreen()
      return undefined
    },
    [handler, hasAccount, isAccountLoaded, openSignOnScreen]
  ) as T
}
