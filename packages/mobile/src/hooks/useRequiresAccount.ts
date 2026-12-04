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
      if (!isAccountLoaded) return undefined
      openSignOnScreen()
      return undefined
    },
    [callback, hasAccount, isAccountLoaded, openSignOnScreen]
  ) as T
}
