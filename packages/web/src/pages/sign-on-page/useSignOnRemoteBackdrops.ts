import { useEffect, useState } from 'react'

type BackdropManifest = {
  photos?: { file?: unknown }[]
}

export type SignOnRemoteBackdrops = {
  crowd?: string
  booth?: string
}

const BACKDROP_BASE_PATH = '/signup-backdrops/'

let backdropUrlsRequest: Promise<string[]> | null = null

const fetchBackdropUrls = () => {
  if (!backdropUrlsRequest) {
    backdropUrlsRequest = fetch(`${BACKDROP_BASE_PATH}manifest.json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((manifest: BackdropManifest | null) =>
        (manifest?.photos ?? [])
          .map((photo) => photo?.file)
          .filter((file): file is string => typeof file === 'string')
          .map((file) => `${BACKDROP_BASE_PATH}${file}`)
      )
      .catch(() => [] as string[])
      .then((urls) => {
        if (urls.length === 0) {
          backdropUrlsRequest = null
        }
        return urls
      })
  }
  return backdropUrlsRequest
}

const pickTwo = (urls: string[]) => {
  const first = Math.floor(Math.random() * urls.length)
  if (urls.length < 2) return [urls[first], urls[first]]
  const offset = 1 + Math.floor(Math.random() * (urls.length - 1))
  return [urls[first], urls[(first + offset) % urls.length]]
}

const preloadImage = (src: string) =>
  new Promise<void>((resolve, reject) => {
    const image = new window.Image()
    image.onload = () => resolve()
    image.onerror = () => reject(new Error(`Failed to load ${src}`))
    image.src = src
  })

export const useSignOnRemoteBackdrops = () => {
  const [backdrops, setBackdrops] = useState<SignOnRemoteBackdrops>({})

  useEffect(() => {
    let isCancelled = false
    fetchBackdropUrls().then((urls) => {
      if (isCancelled || urls.length === 0) return
      const [crowd, booth] = pickTwo(urls)
      const slots: [keyof SignOnRemoteBackdrops, string][] = [
        ['crowd', crowd],
        ['booth', booth]
      ]
      slots.forEach(([slot, src]) => {
        preloadImage(src)
          .then(() => {
            if (!isCancelled) {
              setBackdrops((current) => ({ ...current, [slot]: src }))
            }
          })
          .catch(() => {})
      })
    })
    return () => {
      isCancelled = true
    }
  }, [])

  return backdrops
}
