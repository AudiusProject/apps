export const FAILED_HOST_TTL_MS = 10 * 60 * 1000

const failedHosts = new Map<string, number>()

const getHost = (url: string) => {
  try {
    return new URL(url).host
  } catch {
    return null
  }
}

export const markHostFailed = (url: string, now = Date.now()) => {
  const host = getHost(url)
  if (host) failedHosts.set(host, now + FAILED_HOST_TTL_MS)
}

export const markHostHealthy = (url: string) => {
  const host = getHost(url)
  if (host) failedHosts.delete(host)
}

export const isHostFailed = (url: string, now = Date.now()) => {
  const host = getHost(url)
  if (!host) return false
  const until = failedHosts.get(host)
  if (until === undefined) return false
  if (until <= now) {
    failedHosts.delete(host)
    return false
  }
  return true
}

export const orderUrlsByHostHealth = (urls: string[], now = Date.now()) => {
  const healthy = urls.filter((url) => !isHostFailed(url, now))
  const failed = urls.filter((url) => isHostFailed(url, now))
  return [...healthy, ...failed]
}

export const resetHostHealth = () => {
  failedHosts.clear()
}
