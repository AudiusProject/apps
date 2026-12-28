import type { Middleware } from 'redux'

import { actions } from './slice'
import type { PlaybackState } from './types'

export type DeviceCommand = {
  id: string
  from: string
  target: string
  version: number
  action: string
  destination?: string
  payload?: unknown
  expires: number
  status: string
}
export type PlaybackRoom = {
  owner: string
  version: number
  now: number
  devices: Record<string, { name: string; expires: number }>
  command: DeviceCommand | null
}
export type DeviceControl = PlaybackRoom & {
  self: string
  userId: number
  received: number
  message?: string
}

const remoteActions = [
  'play',
  'pause',
  'next',
  'previous',
  'seekTo',
  'removeFromQueue',
  'addToQueue',
  'playNext',
  'reorder',
  'clearUpcoming'
] as const

export const controlMiddleware: Middleware<{}, { playback: PlaybackState }> =
  (store) => (next) => (action) => {
    const { control, resume, index } = store.getState().playback
    if (
      !control ||
      !resume ||
      control.owner === control.self ||
      resume.device !== control.owner ||
      !control.devices[control.owner]
    )
      return next(action)
    let name = remoteActions.find((key) => actions[key].type === action.type)
    if (action.type === actions.togglePlay.type)
      name = resume.playingOn ? 'pause' : 'play'
    if (
      !name ||
      (name === 'play' && action.payload?.trackId) ||
      (name === 'pause' && action.payload?.onlySetState)
    )
      return next(action)
    return store.dispatch(
      actions.requestControl({
        action: name,
        payload: { ...action.payload, visibleIndex: index },
        userId: control.userId,
        target: control.owner,
        version: resume.version ?? control.version
      })
    )
  }

// Only reconstruct known player operations, never dispatch a wire action directly.
export function decodeCommand(c: DeviceCommand, state: PlaybackState) {
  const p = c.payload as any
  // The normal snapshot is a window around the playing item. Translate
  // indices back into the full queue before applying controller edits.
  const offset = Number.isInteger(p?.visibleIndex)
    ? state.index - p.visibleIndex
    : 0
  if (offset < 0) return null
  const index = Number.isInteger(p?.index) ? p.index + offset : NaN
  const validIndex = (i: number) =>
    Number.isInteger(i) && i >= 0 && i < state.queue.length
  const validTrack = (t: any) =>
    Number.isSafeInteger(t?.trackId) &&
    t.trackId > 0 &&
    typeof t.source === 'string'
  switch (c.action) {
    case 'play':
      return actions.play({})
    case 'pause':
      return actions.pause({})
    case 'next':
      return actions.next({ skip: true })
    case 'previous':
      return actions.previous()
    case 'seekTo':
      if (Number.isFinite(p?.seconds) && p.seconds >= 0 && p.seconds <= 864000)
        return actions.seekTo({ seconds: p.seconds })
      break
    case 'removeFromQueue':
      if (validIndex(index) && index !== state.index)
        return actions.removeFromQueue({ index })
      break
    case 'addToQueue':
      if (
        Array.isArray(p?.tracks) &&
        p.tracks.every(validTrack) &&
        (p.index === undefined ||
          validIndex(index) ||
          index === state.queue.length)
      )
        return actions.addToQueue({
          tracks: p.tracks,
          index: p.index === undefined ? undefined : index
        })
      break
    case 'playNext':
      if (validTrack(p?.track)) return actions.playNext({ track: p.track })
      break
    case 'clearUpcoming':
      return actions.clearUpcoming()
    case 'reorder':
      if (
        Array.isArray(p?.orderedIndices) &&
        p.orderedIndices.length + offset <= state.queue.length &&
        p.orderedIndices.every(
          (i: number) => validIndex(i) && i < p.orderedIndices.length
        ) &&
        new Set(p.orderedIndices).size === p.orderedIndices.length
      ) {
        const order = state.queue.map((_, i) => i)
        order.splice(
          offset,
          p.orderedIndices.length,
          ...p.orderedIndices.map((i: number) => i + offset)
        )
        return actions.reorder({ orderedIndices: order })
      }
  }
  return null
}
