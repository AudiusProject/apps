import { LocalStorage } from '@audius/common/services'

import { entropySyncedStorage } from './entropy-storage'

export const localStorage = new LocalStorage({
  localStorage: entropySyncedStorage
})

export const localStoragePreloadPromise = localStorage.preloadAccountSyncCache()
