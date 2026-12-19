import { useEffect, useState } from 'react'

import { useSelector } from 'react-redux'

import { getResumePlayingOn, playbackSelectors } from '../store/playback'

const RECHECK_MS = 1000

export const usePlayingElsewhere = () => {
  const resume = useSelector(playbackSelectors.getResume)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!resume?.playingOn) return
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), RECHECK_MS)
    return () => clearInterval(interval)
  }, [resume])

  return getResumePlayingOn(resume, now)
}
