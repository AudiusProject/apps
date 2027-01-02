import { NativeModules, Platform } from 'react-native'

export type CloudKeychain = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}

export const cloudKeychain: CloudKeychain | null =
  Platform.OS === 'ios' ? (NativeModules.CloudKeychain ?? null) : null
