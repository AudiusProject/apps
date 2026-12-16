import {
  markHostFailed,
  markHostHealthy,
  orderUrlsByHostHealth
} from './hostHealth'

export const CASCADING_TIMEOUTS_MS = [2000, 5000, 30000] as const

export type ProbeResult = 'ok' | 'failed' | 'timedOut' | 'cancelled'

export const probeUrl = async (
  url: string,
  timeoutMs: number,
  cancelSignal?: AbortSignal
): Promise<ProbeResult> => {
  const controller = new AbortController()
  let timedOut = false
  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const cancel = () => controller.abort()
  cancelSignal?.addEventListener('abort', cancel)
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal
    })
    if (response.ok) {
      markHostHealthy(url)
      return 'ok'
    }
    if (response.status >= 500) markHostFailed(url)
    return 'failed'
  } catch {
    if (timedOut) return 'timedOut'
    if (cancelSignal?.aborted) return 'cancelled'
    markHostFailed(url)
    return 'failed'
  } finally {
    clearTimeout(timeoutId)
    cancelSignal?.removeEventListener('abort', cancel)
  }
}

const tryUrlsInOrder = async (
  urls: string[],
  timeoutMs: number
): Promise<string | null> => {
  for (const url of urls) {
    if ((await probeUrl(url, timeoutMs)) === 'ok') {
      return url
    }
  }
  return null
}

const tryUrlsInParallel = (
  urls: string[],
  timeoutMs: number
): Promise<string | null> =>
  new Promise((resolve) => {
    const cancel = new AbortController()
    let pending = urls.length
    if (pending === 0) {
      resolve(null)
      return
    }
    for (const url of urls) {
      probeUrl(url, timeoutMs, cancel.signal).then((result) => {
        if (result === 'ok' && !cancel.signal.aborted) {
          cancel.abort()
          resolve(url)
          return
        }
        pending -= 1
        if (pending === 0) resolve(null)
      })
    }
  })

export const resolveUrlWithCascadingTimeout = async (
  urls: string[],
  skipCount = 0,
  { parallel = false }: { parallel?: boolean } = {}
): Promise<string | null> => {
  const urlsToTry = orderUrlsByHostHealth(urls.slice(skipCount))
  if (urlsToTry.length === 0) {
    return null
  }

  const tryUrls = parallel ? tryUrlsInParallel : tryUrlsInOrder

  for (const timeoutMs of CASCADING_TIMEOUTS_MS) {
    const workingUrl = await tryUrls(urlsToTry, timeoutMs)
    if (workingUrl) {
      return workingUrl
    }
  }

  return orderUrlsByHostHealth(urlsToTry)[0] ?? null
}
