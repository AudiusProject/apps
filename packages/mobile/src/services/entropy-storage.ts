import AsyncStorage from '@react-native-async-storage/async-storage'

import { ENTROPY_KEY, ENTROPY_SIGNED_OUT_KEY } from 'app/constants/storage-keys'

import { cloudKeychain } from './cloud-keychain'
import { createEntropySyncedStorage } from './entropy-synced-storage'
import { env } from './env'

export const entropySyncedStorage = createEntropySyncedStorage({
  storage: AsyncStorage,
  cloudKeychain,
  entropyKey: ENTROPY_KEY,
  cloudKey: `${ENTROPY_KEY}:${env.ENVIRONMENT}`,
  signedOutKey: ENTROPY_SIGNED_OUT_KEY
})
