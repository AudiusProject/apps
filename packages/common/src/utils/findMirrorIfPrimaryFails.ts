import { probeUrl } from './resolveUrlWithCascadingTimeout'

export const findMirrorIfPrimaryFails = (
  [primary, ...mirrors]: string[],
  {
    primaryTimeoutMs,
    mirrorTimeoutMs,
    signal
  }: {
    primaryTimeoutMs: number
    mirrorTimeoutMs: number
    signal?: AbortSignal
  }
): Promise<string | null> =>
  new Promise((resolve) => {
    if (!primary || mirrors.length === 0 || signal?.aborted) {
      resolve(null)
      return
    }

    const probes = new AbortController()
    const cancel = () => probes.abort()
    signal?.addEventListener('abort', cancel)

    let settled = false
    const finish = (url: string | null) => {
      if (settled) return
      settled = true
      probes.abort()
      signal?.removeEventListener('abort', cancel)
      resolve(url)
    }

    let primaryFailed = false
    let healthyMirror: string | null = null
    let mirrorsPending = mirrors.length
    const finishIfDecided = () => {
      if (primaryFailed && (healthyMirror || mirrorsPending === 0)) {
        finish(healthyMirror)
      }
    }

    probeUrl(primary, primaryTimeoutMs, probes.signal).then((result) => {
      if (result === 'ok' || result === 'cancelled') {
        finish(null)
        return
      }
      primaryFailed = true
      finishIfDecided()
    })

    for (const mirror of mirrors) {
      probeUrl(mirror, mirrorTimeoutMs, probes.signal).then((result) => {
        mirrorsPending -= 1
        if (result === 'ok' && !healthyMirror) healthyMirror = mirror
        finishIfDecided()
      })
    }
  })
