import { useEffect } from 'react'

import { playbackActions } from '@audius/common/store'
import { useDispatch } from 'react-redux'

/**
 * Cross-device playback sync: when the tab/window comes back into view, ask
 * the sync saga to check whether another device has played something since.
 * (Startup is handled by the saga itself; it also rate-limits these.)
 */
export const usePlaybackStateSync = () => {
  const dispatch = useDispatch()

  useEffect(() => {
    const requestSync = () => {
      if (document.visibilityState === 'visible') {
        dispatch(playbackActions.requestSync())
      }
    }
    document.addEventListener('visibilitychange', requestSync)
    window.addEventListener('focus', requestSync)
    return () => {
      document.removeEventListener('visibilitychange', requestSync)
      window.removeEventListener('focus', requestSync)
    }
  }, [dispatch])
}
