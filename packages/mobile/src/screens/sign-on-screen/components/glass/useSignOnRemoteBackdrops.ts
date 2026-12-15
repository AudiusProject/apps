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

const shuffle = (uris: string[]) => {
  const shuffled = [...uris]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = shuffled[i]
    shuffled[i] = shuffled[j]
    shuffled[j] = swap
  }
  return shuffled
}

let backdropOrder: string[] = []
let nextBackdropIndex = 0
const claimedBackdrops = new Map<string, string>()

const prefetch = (uri: string) => {
  Image.prefetch(uri).catch(() => {})
}

const claimBackdrop = (slot: string, uris: string[]) => {
  const claimed = claimedBackdrops.get(slot)
  if (claimed) return claimed
  if (backdropOrder.length === 0) {
    backdropOrder = shuffle(uris)
  }
  const uri = backdropOrder[nextBackdropIndex % backdropOrder.length]
  nextBackdropIndex += 1
  claimedBackdrops.set(slot, uri)
  prefetch(uri)
  prefetch(backdropOrder[nextBackdropIndex % backdropOrder.length])
  return uri
}

const useClaimedBackdrops = (slotKey: string) => {
  const [uris, setUris] = useState<string[]>([])

  useEffect(() => {
    let isCancelled = false
    fetchBackdropUris().then((available) => {
      if (isCancelled || available.length === 0) return
      setUris(slotKey.split('|').map((slot) => claimBackdrop(slot, available)))
    })
    return () => {
      isCancelled = true
    }
  }, [slotKey])

  return uris
}

export const useSignOnRemoteBackdrops = (): SignOnRemoteBackdrops => {
  const [crowd, booth] = useClaimedBackdrops('landing-crowd|landing-booth')
  return { crowd, booth }
}

export const useSignOnRemoteBackdrop = (slot: string): string | undefined =>
  useClaimedBackdrops(slot)[0]
