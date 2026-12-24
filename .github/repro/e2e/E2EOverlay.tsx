import { useEffect } from 'react'

import { playbackActions, signOutActions } from '@audius/common/store'
import { decodeHashId } from '@audius/sdk'
import { Settings } from 'react-native'
import { useStore } from 'react-redux'

import { navigationRef } from 'app/components/navigation-container/NavigationContainer'

const activePath = (state: any): string => {
  if (!state) return ''
  const route = state.routes[state.index ?? state.routes.length - 1]
  const rest = activePath(route.state)
  return rest ? `${route.name}/${rest}` : route.name
}

const g = globalThis as any

export const E2EOverlay = () => {
  const store = useStore<any>()
  useEffect(() => {
    const key = Settings.get('e2eKey') ?? 'none'
    let last = Date.now()
    let lag = 0
    let busy = false
    const run = async (cmd: string) => {
      g.__E2E_PUSH(`cmd ${cmd}`)
      if (cmd === 'sign-out') {
        g.__E2E_SIGNED_IN = false
        store.dispatch(signOutActions.signOut())
      }
      if (cmd === 'play') {
        try {
          const res = await fetch(
            'https://api.audius.co/v1/tracks/trending?app_name=audius-mobile-e2e'
          )
          const { data } = await res.json()
          const tracks = data
            .slice(0, 5)
            .map((t: any) => ({ trackId: decodeHashId(t.id), source: 'e2e' }))
          store.dispatch(
            playbackActions.playFrom({ tracks, startIndex: 0 } as any)
          )
          g.__E2E_PUSH(`play ${tracks[0].trackId}`)
        } catch (e) {
          g.__E2E_PUSH(`play failed ${e}`)
        }
      }
    }
    const id = setInterval(async () => {
      const t = Date.now()
      lag = Math.max(lag * 0.8, t - last - 100)
      last = t
      if (busy) return
      busy = true
      try {
        const root = navigationRef.isReady()
          ? navigationRef.getRootState()
          : null
        const s = store.getState()
        const open = Object.entries(s.drawers)
          .filter(([k, v]) => k !== 'data' && v)
          .map(([k, v]) => `${k}:${v}`)
        const body = [
          `path=${activePath(root)} roots=${root?.routes.map((r) => r.name).join('+')} lag=${Math.round(lag)} drawers=[${open}] playing=${s.playback.playing} track=${s.playback.playingTrackId}`,
          ...g.__E2E_LOG.lines
        ].join('\n')
        const res = await fetch(`http://localhost:8099/${key}`, {
          method: 'POST',
          body
        })
        const cmd = await res.text()
        if (cmd) run(cmd.trim())
      } catch {}
      busy = false
    }, 100)
    return () => clearInterval(id)
  }, [store])
  return null
}
