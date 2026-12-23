import type { CloudKeychain } from './cloud-keychain'

type AsyncKeyValueStorage = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}

type EntropySyncedStorageConfig = {
  storage: AsyncKeyValueStorage
  cloudKeychain: CloudKeychain | null
  entropyKey: string
  cloudKey: string
  signedOutKey: string
}

const isEntropy = (value: string | null): value is string =>
  !!value && value !== 'undefined'

export const createEntropySyncedStorage = ({
  storage,
  cloudKeychain,
  entropyKey,
  cloudKey,
  signedOutKey
}: EntropySyncedStorageConfig): AsyncKeyValueStorage => {
  if (!cloudKeychain) return storage

  let uploaded: string | null = null

  const upload = async (entropy: string) => {
    if (uploaded === entropy) return
    try {
      await cloudKeychain.setItem(cloudKey, entropy)
      uploaded = entropy
    } catch (e) {
      console.warn('Failed to save sign-in to iCloud Keychain', e)
    }
  }

  const restore = async () => {
    try {
      if (await storage.getItem(signedOutKey)) return null
      const entropy = await cloudKeychain.getItem(cloudKey)
      if (!isEntropy(entropy)) return null
      await storage.setItem(entropyKey, entropy)
      uploaded = entropy
      return entropy
    } catch (e) {
      console.warn('Failed to restore sign-in from iCloud Keychain', e)
      return null
    }
  }

  return {
    getItem: async (key) => {
      const value = await storage.getItem(key)
      if (key !== entropyKey) return value
      if (isEntropy(value)) {
        upload(value)
        return value
      }
      return (await restore()) ?? value
    },
    setItem: async (key, value) => {
      await storage.setItem(key, value)
      if (key !== entropyKey || !isEntropy(value)) return
      await storage.removeItem(signedOutKey)
      await upload(value)
    },
    removeItem: async (key) => {
      if (key === entropyKey) {
        await storage.setItem(signedOutKey, 'true')
      }
      await storage.removeItem(key)
      if (key !== entropyKey) return
      uploaded = null
      try {
        await cloudKeychain.removeItem(cloudKey)
      } catch (e) {
        console.warn('Failed to remove sign-in from iCloud Keychain', e)
      }
    }
  }
}
