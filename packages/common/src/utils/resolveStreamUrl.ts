import { resolveUrlWithCascadingTimeout } from './resolveUrlWithCascadingTimeout'

type StreamObject = { url?: string; mirrors?: string[] }

export const getStreamUrlCandidates = (
  streamObj: StreamObject | null | undefined
): string[] => {
  if (!streamObj?.url) {
    return []
  }

  const urls: string[] = [streamObj.url]
  if (streamObj.mirrors) {
    for (const mirror of streamObj.mirrors) {
      try {
        const mirrorUrl = new URL(streamObj.url)
        mirrorUrl.hostname = new URL(mirror).hostname
        urls.push(mirrorUrl.toString())
      } catch {
        // no-op
      }
    }
  }
  return urls
}

export const resolveStreamUrl = async (
  streamObj: StreamObject | null | undefined,
  skipCount = 0
): Promise<string | null> => {
  const urlsToTry = getStreamUrlCandidates(streamObj)
  if (urlsToTry.length === 0) {
    return null
  }

  return resolveUrlWithCascadingTimeout(urlsToTry, skipCount, {
    parallel: skipCount > 0
  })
}
