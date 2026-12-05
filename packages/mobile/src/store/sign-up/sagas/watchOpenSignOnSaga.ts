import { OPEN_SIGN_ON } from 'common/store/pages/signon/actions'
import type { openSignOn } from 'common/store/pages/signon/actions'
import { takeLatest } from 'typed-redux-saga'

import { navigationRef } from 'app/components/navigation-container/NavigationContainer'

export function* watchOpenSignOn() {
  yield* takeLatest(OPEN_SIGN_ON, handleOpenSignOn)
}

function handleOpenSignOn(action: ReturnType<typeof openSignOn>) {
  if (!navigationRef.isReady()) return
  const rootState = navigationRef.getRootState()
  if (!rootState) return
  const routeNames: string[] = rootState.routeNames ?? []
  const isListeningFirst =
    routeNames.includes('HomeStack') && routeNames.includes('SignOnStack')
  if (!isListeningFirst) return

  const currentRoute = rootState.routes[rootState.index]?.name
  if (currentRoute === 'SignOnStack') return

  if (action.page) {
    navigationRef.navigate('SignOnStack')
    return
  }

  navigationRef.navigate('SignOnStack', {
    screen: 'SignOn',
    params: { screen: action.signIn ? 'sign-in' : 'sign-up' }
  })
}
