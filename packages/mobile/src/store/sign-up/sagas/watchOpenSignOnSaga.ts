import { OPEN_SIGN_ON } from 'common/store/pages/signon/actions'
import type { openSignOn } from 'common/store/pages/signon/actions'
import { takeLatest } from 'typed-redux-saga'

import { navigationRef } from 'app/components/navigation-container/NavigationContainer'

/**
 * When someone is listening before signing up, the app and sign-on are both
 * mounted (see RootScreen). The shared sagas dispatch openSignOn when an
 * action needs an account; on web that pushes a route, so on mobile we open
 * the sign-on stack over the app instead.
 *
 * To prompt after a number of plays later, dispatch openSignOn(false) from
 * wherever plays are counted; this saga does the rest.
 */
export function* watchOpenSignOn() {
  yield* takeLatest(OPEN_SIGN_ON, handleOpenSignOn)
}

function handleOpenSignOn(action: ReturnType<typeof openSignOn>) {
  if (!navigationRef.isReady()) return
  const rootState = navigationRef.getRootState()
  const routeNames: string[] = rootState?.routeNames ?? []
  const isListeningFirst =
    routeNames.includes('HomeStack') && routeNames.includes('SignOnStack')
  if (!isListeningFirst) return

  const currentRoute = rootState.routes[rootState.index]?.name
  if (currentRoute === 'SignOnStack') return

  if (action.page) {
    // Resuming an incomplete account: SignOnStack picks the screen from state
    navigationRef.navigate('SignOnStack')
    return
  }

  navigationRef.navigate('SignOnStack', {
    screen: 'SignOn',
    params: { screen: action.signIn ? 'sign-in' : 'sign-up' }
  })
}
