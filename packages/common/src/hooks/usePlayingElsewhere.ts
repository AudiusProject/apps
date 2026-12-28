import { useEffect, useState } from 'react'

import { useSelector, useDispatch } from 'react-redux'

import { useCurrentAccountUser, selectIsGuestAccount } from '../api'
import type { CommonState } from '../store'
import {
  getResumeSeconds,
  playbackActions,
  getResumePlayingOn,
  playbackSelectors
} from '../store/playback'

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

export const useResumePosition = () => {
  const resume = useSelector(playbackSelectors.getResume)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!resume?.playingOn) return
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(interval)
  }, [resume])
  return resume ? getResumeSeconds(resume, now) : null
}

export const usePlaybackDevices = () => {
  const { data: user } = useCurrentAccountUser()
  const dispatch = useDispatch()
  const control = useSelector((s: CommonState) => s.playback.control)
  const resume = useSelector(playbackSelectors.getResume)
  if (
    !control ||
    !user ||
    user.user_id !== control.userId ||
    selectIsGuestAccount(user)
  )
    return null
  const { devices, owner, self, command } = control
  if (!devices[owner]) return null
  const message =
    control.message ??
    (command?.status === 'starting'
      ? 'Starting playback…'
      : command?.status === 'blocked' && command.destination === owner
        ? 'Tap Play on ' +
          (owner === self ? 'this device' : devices[owner].name)
        : command?.status === 'blocked'
          ? 'Unavailable. Open the player on that device.'
          : command?.status === 'stale'
            ? 'Playback changed. Try again.'
            : command?.status === 'pending'
              ? 'Waiting for the current device…'
              : resume?.device === self
                ? 'Ready here. Tap Play to start.'
                : 'Choose a device. If playback stays paused, tap Play there.')
  return {
    message,
    remotePlaying:
      owner !== self && resume?.device === owner && !!resume.playingOn,
    current: owner === self ? 'This device' : devices[owner].name,
    options: Object.entries(devices).map(([id, d]) => ({
      id,
      name: id === self ? 'This device' : d.name + ' · ' + id.slice(-4),
      current: id === owner
    })),
    transfer: (destination: string) =>
      dispatch(
        playbackActions.requestControl({
          action: 'transfer',
          destination,
          userId: control.userId,
          target: owner,
          version: resume?.version ?? control.version
        })
      )
  }
}
