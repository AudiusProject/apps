import {
  MobileOS,
  IdentifyTraits,
  getAnalyticsSampleRate
} from '@audius/common/models'

import { env } from 'services/env'
import {
  isElectron as getIsElectron,
  getMobileOS,
  isLikelyBot
} from 'utils/clientUtil'
import { whenBrowserIdle } from 'utils/whenBrowserIdle'

const AMP_API_KEY = env.AMPLITUDE_API_KEY
const AMPLITUDE_PROXY = env.AMPLITUDE_PROXY

const isAmplitudeConfigured =
  !!AMP_API_KEY && !!AMPLITUDE_PROXY && !isLikelyBot()

const CLIENT_KEY = 'amplitude:client'
const IDENTIFY_TRAITS_KEY = 'amplitude:identifiedTraits'
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

const readStorage = (key: string) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const writeStorage = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable (private mode), in which case we just resend
  }
}

let amplitudeInstance: typeof import('@amplitude/analytics-browser') | null =
  null
let sessionReplayPluginInstance:
  | typeof import('@amplitude/plugin-session-replay-browser')
  | null = null
let amplitudeInitPromise: Promise<void> | null = null
let isInitialized = false
let sessionReplayAdded: Promise<void> = Promise.resolve()

export const whenSessionReplayAdded = () => sessionReplayAdded

const getAmplitude = async () => {
  if (amplitudeInstance) {
    return amplitudeInstance
  }

  amplitudeInstance = await import('@amplitude/analytics-browser')
  return amplitudeInstance
}

const getSessionReplayPlugin = async () => {
  if (sessionReplayPluginInstance) {
    return sessionReplayPluginInstance
  }

  sessionReplayPluginInstance = await import(
    '@amplitude/plugin-session-replay-browser'
  )
  return sessionReplayPluginInstance
}

const addSessionReplayOnceIdle = (
  amplitude: typeof import('@amplitude/analytics-browser')
) => {
  sessionReplayAdded = whenBrowserIdle()
    .then(getSessionReplayPlugin)
    .then(({ sessionReplayPlugin }) => {
      amplitude.add(sessionReplayPlugin())
    })
    .catch((err) => {
      console.error('Failed to start Amplitude session replay:', err)
    })
}

export const init = async (isMobile: boolean) => {
  if (amplitudeInitPromise) {
    return amplitudeInitPromise
  }

  if (isInitialized) {
    return
  }

  amplitudeInitPromise = (async () => {
    try {
      if (isAmplitudeConfigured) {
        const amplitude = await getAmplitude()

        await amplitude.init(AMP_API_KEY, {
          serverUrl: AMPLITUDE_PROXY,
          defaultTracking: {
            attribution: true,
            pageViews: false,
            sessions: false,
            formInteractions: false,
            fileDownloads: false
          }
        }).promise

        addSessionReplayOnceIdle(amplitude)

        const client = getSource(isMobile) ?? 'Desktop Web'
        if (readStorage(CLIENT_KEY) !== client) {
          const identifyObj = new amplitude.Identify()
          identifyObj.set('client', client)
          amplitude.identify(identifyObj)
          writeStorage(CLIENT_KEY, client)
        }

        isInitialized = true
      }
    } catch (err) {
      console.error(err)
      amplitudeInitPromise = null
      throw err
    }
  })()

  return amplitudeInitPromise
}

export const identify = async (
  traits?: IdentifyTraits,
  callback?: () => void
) => {
  if (!isAmplitudeConfigured) {
    if (callback) callback()
    return
  }

  try {
    const amplitude = await getAmplitude()

    if (traits?.handle) {
      amplitude.setUserId(traits.handle)
    }
    if (traits && Object.keys(traits).length > 0) {
      const serializedTraits = JSON.stringify([
        Math.floor(Date.now() / WEEK_MS),
        Object.keys(traits)
          .sort()
          .map((k) => [k, traits[k as keyof IdentifyTraits]])
      ])
      if (readStorage(IDENTIFY_TRAITS_KEY) !== serializedTraits) {
        const identifyObj = new amplitude.Identify()
        Object.entries(traits).map(([k, v]) => identifyObj.set(k, v))
        amplitude.identify(identifyObj)
        writeStorage(IDENTIFY_TRAITS_KEY, serializedTraits)
      }
    }
    if (callback) callback()
  } catch (err) {
    console.error('Failed to identify user in Amplitude:', err)
    if (callback) callback()
  }
}

export const track = async (
  event: string,
  properties?: Record<string, any>,
  callback?: () => void
) => {
  if (!isAmplitudeConfigured) {
    if (callback) callback()
    return
  }

  try {
    const amplitude = await getAmplitude()
    const sampleRate = getAnalyticsSampleRate(event, amplitude.getDeviceId())
    if (sampleRate !== null) {
      amplitude.track(
        event,
        sampleRate < 1 ? { ...properties, sampleRate } : properties
      )
    }
    if (callback) {
      callback()
    }
  } catch (err) {
    console.error('Failed to track event in Amplitude:', err)
    if (callback) {
      callback()
    }
  }
}

export const getSource = (isMobile: boolean) => {
  const mobileOS = getMobileOS()
  const isElectron = getIsElectron()
  if (isMobile) {
    if (mobileOS === MobileOS.ANDROID) {
      return 'Android Web'
    } else if (mobileOS === MobileOS.IOS) {
      return 'iOS Web'
    } else if (mobileOS === MobileOS.WINDOWS_PHONE) {
      return 'iOS Web'
    }
    return 'Unknown Mobile Web'
  } else if (isElectron) {
    const platform = window.navigator.platform
    const macosPlatforms = ['Macintosh', 'MacIntel', 'MacPPC', 'Mac68K']
    const windowsPlatforms = ['Win32', 'Win64', 'Windows', 'WinCE']
    if (macosPlatforms.indexOf(platform) !== -1) {
      return 'MacOS'
    } else if (windowsPlatforms.indexOf(platform) !== -1) {
      return 'Windows'
    } else if (/Linux/.test(platform)) {
      return 'Linux'
    }
    return 'Unknown Desktop'
  }
}
