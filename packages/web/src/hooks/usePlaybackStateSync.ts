import { useEffect } from 'react'

import { playbackActions } from '@audius/common/store'
import { useDispatch } from 'react-redux'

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
