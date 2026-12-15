import type { CloudKeychain } from './cloud-keychain'
import { createEntropySyncedStorage } from './entropy-synced-storage'

const ENTROPY_KEY = 'hedgehog-entropy-key'
const CLOUD_KEY = 'hedgehog-entropy-key:production'
const SIGNED_OUT_KEY = '@entropy-signed-out'

const createMemoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: jest.fn(async (key: string) => data.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      data.set(key, value)
    }),
    removeItem: jest.fn(async (key: string) => {
      data.delete(key)
    })
  }
}

const setup = ({
  local = {},
  cloud = {}
}: {
  local?: Record<string, string>
  cloud?: Record<string, string>
} = {}) => {
  const storage = createMemoryStorage(local)
  const cloudKeychain = createMemoryStorage(cloud)
  const synced = createEntropySyncedStorage({
    storage,
    cloudKeychain: cloudKeychain as CloudKeychain,
    entropyKey: ENTROPY_KEY,
    cloudKey: CLOUD_KEY,
    signedOutKey: SIGNED_OUT_KEY
  })
  return { storage, cloudKeychain, synced }
}

const flush = () => new Promise((resolve) => setImmediate(resolve))

describe('createEntropySyncedStorage', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('returns the base storage when there is no cloud keychain', () => {
    const storage = createMemoryStorage()
    const synced = createEntropySyncedStorage({
      storage,
      cloudKeychain: null,
      entropyKey: ENTROPY_KEY,
      cloudKey: CLOUD_KEY,
      signedOutKey: SIGNED_OUT_KEY
    })
    expect(synced).toBe(storage)
  })

  it('uploads entropy on sign in', async () => {
    const { synced, storage, cloudKeychain } = setup()
    await synced.setItem(ENTROPY_KEY, 'abc')
    expect(storage.data.get(ENTROPY_KEY)).toBe('abc')
    expect(cloudKeychain.data.get(CLOUD_KEY)).toBe('abc')
  })

  it('restores entropy on a new device', async () => {
    const { synced, storage } = setup({ cloud: { [CLOUD_KEY]: 'abc' } })
    expect(await synced.getItem(ENTROPY_KEY)).toBe('abc')
    expect(storage.data.get(ENTROPY_KEY)).toBe('abc')
  })

  it('backfills the cloud once for an already signed-in device', async () => {
    const { synced, cloudKeychain } = setup({ local: { [ENTROPY_KEY]: 'abc' } })
    expect(await synced.getItem(ENTROPY_KEY)).toBe('abc')
    await flush()
    expect(await synced.getItem(ENTROPY_KEY)).toBe('abc')
    await flush()
    expect(cloudKeychain.data.get(CLOUD_KEY)).toBe('abc')
    expect(cloudKeychain.setItem).toHaveBeenCalledTimes(1)
  })

  it('prefers local entropy over the cloud copy', async () => {
    const { synced, cloudKeychain } = setup({
      local: { [ENTROPY_KEY]: 'local' },
      cloud: { [CLOUD_KEY]: 'cloud' }
    })
    expect(await synced.getItem(ENTROPY_KEY)).toBe('local')
    await flush()
    expect(cloudKeychain.data.get(CLOUD_KEY)).toBe('local')
  })

  it('removes both copies on sign out and does not restore afterwards', async () => {
    const { synced, storage, cloudKeychain } = setup()
    await synced.setItem(ENTROPY_KEY, 'abc')
    await synced.removeItem(ENTROPY_KEY)
    expect(storage.data.has(ENTROPY_KEY)).toBe(false)
    expect(cloudKeychain.data.has(CLOUD_KEY)).toBe(false)

    cloudKeychain.data.set(CLOUD_KEY, 'from-another-device')
    expect(await synced.getItem(ENTROPY_KEY)).toBeNull()
  })

  it('restores again after signing back in', async () => {
    const { synced, storage, cloudKeychain } = setup()
    await synced.removeItem(ENTROPY_KEY)
    await synced.setItem(ENTROPY_KEY, 'abc')
    expect(storage.data.has(SIGNED_OUT_KEY)).toBe(false)
    expect(cloudKeychain.data.get(CLOUD_KEY)).toBe('abc')
  })

  it('ignores cloud failures', async () => {
    const { synced, storage, cloudKeychain } = setup()
    cloudKeychain.getItem.mockRejectedValue(new Error('locked'))
    cloudKeychain.setItem.mockRejectedValue(new Error('locked'))
    cloudKeychain.removeItem.mockRejectedValue(new Error('locked'))

    expect(await synced.getItem(ENTROPY_KEY)).toBeNull()
    await synced.setItem(ENTROPY_KEY, 'abc')
    expect(storage.data.get(ENTROPY_KEY)).toBe('abc')
    await synced.removeItem(ENTROPY_KEY)
    expect(storage.data.has(ENTROPY_KEY)).toBe(false)
  })

  it('passes other keys straight through', async () => {
    const { synced, storage, cloudKeychain } = setup()
    await synced.setItem('theme', 'dark')
    expect(await synced.getItem('theme')).toBe('dark')
    await synced.removeItem('theme')
    expect(storage.data.has('theme')).toBe(false)
    expect(storage.data.has(SIGNED_OUT_KEY)).toBe(false)
    expect(cloudKeychain.getItem).not.toHaveBeenCalled()
    expect(cloudKeychain.setItem).not.toHaveBeenCalled()
    expect(cloudKeychain.removeItem).not.toHaveBeenCalled()
  })
})
