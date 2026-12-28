import { createSlice, PayloadAction } from '@reduxjs/toolkit'

import { ID } from '../../models'
import { Maybe, Nullable } from '../../utils'

import { findStationQueueSource } from './station'
import {
  PlaybackQuerySource,
  PlaybackRate,
  PlaybackResumeDevice,
  PlaybackState,
  PlaybackTrack,
  PlayerBehavior,
  RepeatMode
} from './types'

export const initialState: PlaybackState = {
  queue: [],
  index: -1,
  playingIndex: -1,
  playingTrackId: null,
  playing: false,
  buffering: false,
  previewing: false,
  seek: null,
  seekCounter: 0,
  counter: 0,
  playbackRate: '1x',
  repeat: RepeatMode.OFF,
  shuffle: false,
  shuffleOriginalQueue: [],
  shuffleOriginalIndices: [],
  querySource: null,
  retries: 0,
  overshot: false,
  undershot: false,
  resume: null
}

const buildShufflePermutation = (length: number, currentIndex: number) => {
  const indices = Array.from({ length }, (_, i) => i).filter(
    (i) => i !== currentIndex
  )
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[indices[i], indices[j]] = [indices[j], indices[i]]
  }
  return currentIndex >= 0 && currentIndex < length
    ? [currentIndex, ...indices]
    : indices
}

const applyPermutation = <T>(source: T[], permutation: number[]): T[] =>
  permutation.map((i) => source[i])

const removeFromOriginalIndices = (
  originalIndices: number[],
  visibleIndex: number
) => {
  const removedOriginalIndex = originalIndices[visibleIndex]
  const next = originalIndices.filter((_, i) => i !== visibleIndex)
  for (let i = 0; i < next.length; i++) {
    if (next[i] > removedOriginalIndex) next[i] -= 1
  }
  return next
}

type PlayFromPayload = {
  tracks: PlaybackTrack[]
  startIndex: number
  querySource?: PlaybackQuerySource | null
}

type PlayTrackAtPayload = {
  index: number
}

type PlayPayload = Maybe<{
  trackId?: ID
  startTime?: number
  playerBehavior?: PlayerBehavior
  retries?: number
  onEnd?: (...args: any) => any
}>

type PausePayload = Maybe<{
  onlySetState?: boolean
}>

type StopPayload = Maybe<{}>

type AddToQueuePayload = {
  tracks: PlaybackTrack[]
  index?: number
}

type PlayNextPayload = {
  track: PlaybackTrack
}

type RemoveFromQueuePayload = {
  index: number
}

type AppendPagePayload = {
  tracks: PlaybackTrack[]
}

type ReorderPayload = {
  orderedIndices: number[]
}

type SetIndexPayload = {
  index: number
}

type NextPayload = { skip?: boolean } | undefined

type SeekPayload = { seconds: number }
type SetPlaybackRatePayload = { rate: PlaybackRate }
type SetRepeatPayload = { mode: RepeatMode }
type SetShufflePayload = { enable: boolean }
type SetBufferingPayload = { buffering: boolean }
type PlaySucceededPayload =
  | { trackId?: ID; index?: number; isPreview?: boolean }
  | undefined

type SetPayload = {
  trackId: ID
  index: number
  previewing?: boolean
}

type ResetPayload = {
  shouldAutoplay: boolean
}

type ResetSucceededPayload = {
  shouldAutoplay: boolean
}

type ErrorPayload = {
  error: string
  trackId: ID
  info: string
}

type SetRetriesPayload = { retries: number }

export type HydratePayload = {
  device?: string
  version?: number
  rate?: number
  queue: PlaybackTrack[]
  index: number
  repeat: RepeatMode
  shuffle: boolean
  shuffleOriginalQueue: PlaybackTrack[]
  shuffleOriginalIndices: number[]
  playbackRate?: PlaybackRate
  seconds: number
  playingOn?: PlaybackResumeDevice | null
  asOf?: number
}

type QueueAutoplayPayload = {
  seedTrackId?: Nullable<ID>
  stationSource?: Nullable<string>
  genre: string
  exclusionList: number[]
  currentUserId: Nullable<ID> | undefined
}

const slice = createSlice({
  name: 'playback',
  initialState,
  reducers: {
    playFrom: (state, action: PayloadAction<PlayFromPayload>) => {
      const { tracks, startIndex, querySource } = action.payload
      const clampedStart = Math.max(0, Math.min(startIndex, tracks.length - 1))
      if (state.shuffle && tracks.length > 0) {
        const permutation = buildShufflePermutation(tracks.length, clampedStart)
        state.shuffleOriginalQueue = tracks
        state.shuffleOriginalIndices = permutation
        state.queue = applyPermutation(tracks, permutation)
        state.index = 0
      } else {
        state.queue = tracks
        state.index = clampedStart
        state.shuffleOriginalQueue = []
        state.shuffleOriginalIndices = []
      }
      state.querySource = querySource ?? null
      state.counter += 1
      state.retries = 0
      state.seek = null
      state.overshot = false
      state.undershot = false
    },

    playTrackAt: (state, action: PayloadAction<PlayTrackAtPayload>) => {
      const { index } = action.payload
      if (index < 0 || index >= state.queue.length) return
      state.index = index
      state.counter += 1
      state.retries = 0
      state.seek = null
      state.overshot = false
      state.undershot = false
    },

    play: (state, action: PayloadAction<PlayPayload>) => {
      state.retries = action.payload?.retries ?? 0
    },

    pause: (_state, _action: PayloadAction<PausePayload>) => {
      // The audio engine actually pauses; setPlayingState reconciles state.
    },

    stop: (state, _action: PayloadAction<StopPayload>) => {
      state.playing = false
      state.playingIndex = -1
      state.playingTrackId = null
      state.counter += 1
    },

    togglePlay: (state) => {
      state.playing = !state.playing
    },

    setPlayingState: (state, action: PayloadAction<{ playing: boolean }>) => {
      state.playing = action.payload.playing
    },

    next: (state, action: PayloadAction<NextPayload>) => {
      const skip = action.payload?.skip
      if (state.queue.length === 0) return
      if (state.repeat === RepeatMode.SINGLE && !skip) {
        state.counter += 1
        state.retries = 0
        state.seek = null
        state.overshot = false
        state.undershot = false
        return
      }
      if (state.index + 1 >= state.queue.length) {
        if (state.repeat === RepeatMode.ALL) {
          state.index = 0
        } else {
          state.overshot = true
          return
        }
      } else {
        state.index = state.index + 1
      }
      state.counter += 1
      state.retries = 0
      state.seek = null
      state.overshot = false
      state.undershot = false
    },

    previous: (state) => {
      if (state.queue.length === 0) return
      if (state.index - 1 < 0) {
        state.undershot = true
        return
      }
      state.index = state.index - 1
      state.counter += 1
      state.retries = 0
      state.seek = null
      state.overshot = false
      state.undershot = false
    },

    addToQueue: (state, action: PayloadAction<AddToQueuePayload>) => {
      const { tracks: added, index } = action.payload
      if (added.length === 0) return
      // Keep the refill context even if earlier entries are removed or
      // trimmed from a handoff while a listener-added song is playing.
      const source = findStationQueueSource(state.queue, state.index)
      const tracks = source
        ? added.map((track) => ({ ...track, source }))
        : added
      const insertAt =
        index === undefined
          ? state.queue.length
          : Math.max(0, Math.min(index, state.queue.length))

      const next = [...state.queue]
      next.splice(insertAt, 0, ...tracks)
      state.queue = next
      if (insertAt <= state.index) {
        state.index += tracks.length
      }

      if (state.shuffle) {
        const baseOriginalIndex = state.shuffleOriginalQueue.length
        state.shuffleOriginalQueue = [...state.shuffleOriginalQueue, ...tracks]
        const newOriginalIndices = tracks.map((_, i) => baseOriginalIndex + i)
        const nextOriginal = [...state.shuffleOriginalIndices]
        nextOriginal.splice(insertAt, 0, ...newOriginalIndices)
        state.shuffleOriginalIndices = nextOriginal
      }
    },

    playNext: (state, action: PayloadAction<PlayNextPayload>) => {
      const source = findStationQueueSource(state.queue, state.index)
      const track = source
        ? { ...action.payload.track, source }
        : action.payload.track
      const insertAt = Math.max(0, state.index + 1)
      const next = [...state.queue]
      next.splice(insertAt, 0, track)
      state.queue = next

      if (state.shuffle) {
        const baseOriginalIndex = state.shuffleOriginalQueue.length
        state.shuffleOriginalQueue = [...state.shuffleOriginalQueue, track]
        const nextOriginal = [...state.shuffleOriginalIndices]
        nextOriginal.splice(insertAt, 0, baseOriginalIndex)
        state.shuffleOriginalIndices = nextOriginal
      }
    },

    removeFromQueue: (state, action: PayloadAction<RemoveFromQueuePayload>) => {
      const { index } = action.payload
      if (index < 0 || index >= state.queue.length) return

      if (state.shuffle && state.shuffleOriginalIndices.length > 0) {
        const removedOriginalIdx = state.shuffleOriginalIndices[index]
        state.shuffleOriginalIndices = removeFromOriginalIndices(
          state.shuffleOriginalIndices,
          index
        )
        state.shuffleOriginalQueue = state.shuffleOriginalQueue.filter(
          (_, i) => i !== removedOriginalIdx
        )
      }

      const next = [...state.queue]
      next.splice(index, 1)
      state.queue = next
      if (index < state.index) state.index -= 1
      else if (index === state.index) {
        state.index = Math.min(state.index, state.queue.length - 1)
      }
    },

    reorder: (state, action: PayloadAction<ReorderPayload>) => {
      const { orderedIndices } = action.payload
      const newOrder = orderedIndices
        .map((i) => state.queue[i])
        .filter((t): t is PlaybackTrack => !!t)
      const currentIndex = state.index
      state.queue = newOrder
      state.index =
        currentIndex >= 0
          ? Math.max(0, orderedIndices.indexOf(currentIndex))
          : -1

      if (state.shuffle && state.shuffleOriginalIndices.length > 0) {
        state.shuffleOriginalIndices = orderedIndices
          .map((i) => state.shuffleOriginalIndices[i])
          .filter((v): v is number => v !== undefined)
      }
    },

    appendPage: (state, action: PayloadAction<AppendPagePayload>) => {
      const { tracks } = action.payload
      if (tracks.length === 0) return
      state.queue = [...state.queue, ...tracks]

      if (state.shuffle) {
        const baseOriginalIndex = state.shuffleOriginalQueue.length
        state.shuffleOriginalQueue = [...state.shuffleOriginalQueue, ...tracks]
        state.shuffleOriginalIndices = [
          ...state.shuffleOriginalIndices,
          ...tracks.map((_, i) => baseOriginalIndex + i)
        ]
      }
    },

    clearQueue: (state) => {
      state.queue = []
      state.index = -1
      state.shuffleOriginalQueue = []
      state.shuffleOriginalIndices = []
      state.querySource = null
    },

    clearUpcoming: (state) => {
      if (state.index < 0 || state.index >= state.queue.length) {
        state.queue = []
        state.index = -1
        state.shuffleOriginalQueue = []
        state.shuffleOriginalIndices = []
      } else {
        const current = state.queue[state.index]
        state.queue = [current]
        state.index = 0
        if (state.shuffle) {
          state.shuffleOriginalQueue = [current]
          state.shuffleOriginalIndices = [0]
        } else {
          state.shuffleOriginalQueue = []
          state.shuffleOriginalIndices = []
        }
      }
      state.querySource = null
    },

    seekTo: (state, action: PayloadAction<SeekPayload>) => {
      state.seek = action.payload.seconds
      state.seekCounter += 1
      if (state.resume) {
        state.resume.seconds = action.payload.seconds
        state.resume.playingOn = null
      }
    },

    setPlaybackRate: (state, action: PayloadAction<SetPlaybackRatePayload>) => {
      state.playbackRate = action.payload.rate
    },

    setRepeat: (state, action: PayloadAction<SetRepeatPayload>) => {
      state.repeat = action.payload.mode
    },

    setShuffle: (state, action: PayloadAction<SetShufflePayload>) => {
      const { enable } = action.payload
      if (enable === state.shuffle) return
      state.shuffle = enable

      if (enable) {
        if (state.queue.length === 0) {
          state.shuffleOriginalQueue = []
          state.shuffleOriginalIndices = []
          return
        }
        const permutation = buildShufflePermutation(
          state.queue.length,
          state.index
        )
        state.shuffleOriginalQueue = [...state.queue]
        state.shuffleOriginalIndices = permutation
        state.queue = applyPermutation(state.shuffleOriginalQueue, permutation)
        state.index =
          state.index >= 0 && state.index < state.shuffleOriginalQueue.length
            ? 0
            : state.index
      } else {
        if (state.shuffleOriginalQueue.length === 0) {
          state.shuffleOriginalIndices = []
          return
        }
        const currentOriginalIndex =
          state.index >= 0 && state.index < state.shuffleOriginalIndices.length
            ? state.shuffleOriginalIndices[state.index]
            : -1
        state.queue = state.shuffleOriginalQueue
        state.index = currentOriginalIndex
        state.shuffleOriginalQueue = []
        state.shuffleOriginalIndices = []
      }
    },

    setBuffering: (state, action: PayloadAction<SetBufferingPayload>) => {
      state.buffering = action.payload.buffering
    },

    playSucceeded: (state, action: PayloadAction<PlaySucceededPayload>) => {
      state.playing = true
      state.resume = null
      const payload = action.payload ?? {}
      if (typeof payload.index === 'number') state.playingIndex = payload.index
      if (payload.trackId) state.playingTrackId = payload.trackId
      state.previewing = !!payload.isPreview
    },

    set: (state, action: PayloadAction<SetPayload>) => {
      const { trackId, index, previewing } = action.payload
      state.playingIndex = index
      state.playingTrackId = trackId
      state.previewing = !!previewing
    },

    setIndex: (state, action: PayloadAction<SetIndexPayload>) => {
      const { index } = action.payload
      if (typeof index === 'number') state.index = index
    },

    reset: (_state, _action: PayloadAction<ResetPayload>) => {
      // Saga calls audioPlayer.seek(0) and either pauses or replays.
    },

    resetSucceeded: (state, action: PayloadAction<ResetSucceededPayload>) => {
      const { shouldAutoplay } = action.payload
      state.playing = shouldAutoplay
      state.counter += 1
      state.previewing = false
    },

    hydrate: (state, action: PayloadAction<HydratePayload>) => {
      const {
        queue,
        index,
        repeat,
        shuffle,
        shuffleOriginalQueue,
        shuffleOriginalIndices,
        playbackRate,
        seconds,
        playingOn,
        asOf
      } = action.payload
      const current = queue[index]
      if (!current) return
      state.queue = queue
      state.index = index
      state.playingIndex = index
      state.playingTrackId = current.trackId
      state.playing = false
      state.buffering = false
      state.previewing = false
      state.repeat = repeat
      state.shuffle = shuffle
      state.shuffleOriginalQueue = shuffleOriginalQueue
      state.shuffleOriginalIndices = shuffleOriginalIndices
      if (playbackRate) state.playbackRate = playbackRate
      state.querySource = null
      state.seek = null
      state.retries = 0
      state.overshot = false
      state.undershot = false
      state.resume = {
        device: action.payload.device,
        version: action.payload.version,
        rate: action.payload.rate,
        trackId: current.trackId,
        seconds: Math.max(0, seconds),
        playingOn: playingOn ?? null,
        asOf: asOf ?? 0
      }
    },

    setControl: (state, action: PayloadAction<PlaybackState['control']>) => {
      state.control = action.payload
    },
    cancelTransferStart: () => {},
    clearDeviceSession: () => initialState,
    requestControl: (
      _state,
      _action: PayloadAction<{
        action: string
        payload?: unknown
        destination?: string
        userId: number
        target: string
        version: number
      }>
    ) => {},
    requestSync: (_state) => {},

    setRetries: (state, action: PayloadAction<SetRetriesPayload>) => {
      state.retries = action.payload.retries
    },

    incrementCounter: (state) => {
      state.counter += 1
    },

    error: (_state, _action: PayloadAction<ErrorPayload>) => {},

    queueAutoplay: (_state, _action: PayloadAction<QueueAutoplayPayload>) => {}
  }
})

export const {
  playFrom,
  playTrackAt,
  play,
  pause,
  stop,
  togglePlay,
  setPlayingState,
  next,
  previous,
  addToQueue,
  playNext,
  removeFromQueue,
  reorder,
  appendPage,
  clearQueue,
  clearUpcoming,
  seekTo,
  setPlaybackRate,
  setRepeat,
  setShuffle,
  setBuffering,
  playSucceeded,
  set,
  setIndex,
  reset,
  resetSucceeded,
  hydrate,
  requestSync,
  setRetries,
  incrementCounter,
  error,
  queueAutoplay
} = slice.actions

const reducer: typeof slice.reducer = (state, action) => {
  if (action.type === 'sign-out/signOut') return initialState
  const next = slice.reducer(state, action)
  if (
    state?.resume &&
    next.resume === state.resume &&
    (next.counter !== state.counter ||
      next.index !== state.index ||
      next.playingTrackId !== state.playingTrackId)
  ) {
    return { ...next, resume: null }
  }
  return next
}

export default reducer
export const actions = slice.actions
