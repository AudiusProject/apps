import { useEffect, useState } from 'react'

import { Image } from 'react-native'

import { env } from 'app/services/env'

type BackdropManifest = {
  photos?: { file?: unknown }[]
}

export type SignOnRemoteBackdrops = {
  crowd?: string
  booth?: string
}

const BACKDROP_BASE_URL = `${env.AUDIUS_URL}/signup-backdrops/`

let backdropUrisRequest: Promise<string[]> | null = null

const fetchBackdropUris = () => {
  if (!backdropUrisRequest) {
    backdropUrisRequest = fetch(`${BACKDROP_BASE_URL}manifest.json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((manifest: BackdropManifest | null) =>
        (manifest?.photos ?? [])
          .map((photo) => photo?.file)
          .filter((file): file is string => typeof file === 'string')
          .map((file) => `${BACKDROP_BASE_URL}${file}`)
      )
      .catch(() => [] as string[])
      .then((uris) => {
        if (uris.length === 0) {
          backdropUrisRequest = null
        }
        return uris
      })
  }
  return backdropUrisRequest
}

const pickTwo = (uris: string[]) => {
  const first = Math.floor(Math.random() * uris.length)
  if (uris.length < 2) return [uris[first], uris[first]]
  const offset = 1 + Math.floor(Math.random() * (uris.length - 1))
  return [uris[first], uris[(first + offset) % uris.length]]
}

export const useSignOnRemoteBackdrops = () => {
  const [backdrops, setBackdrops] = useState<SignOnRemoteBackdrops>({})

  useEffect(() => {
    let isCancelled = false
    fetchBackdropUris().then((uris) => {
      if (isCancelled || uris.length === 0) return
      const [crowd, booth] = pickTwo(uris)
      Image.prefetch(crowd).catch(() => {})
      Image.prefetch(booth).catch(() => {})
      setBackdrops({ crowd, booth })
    })
    return () => {
      isCancelled = true
    }
  }, [])

  return backdrops
}
