import { useRef, useEffect, useCallback, useState, useMemo } from 'react'

import { useCurrentUserId, useTracks, useUsers } from '@audius/common/api'
import { useCurrentTrack } from '@audius/common/hooks'
import { SquareSizes } from '@audius/common/models'
import type { ID, Track } from '@audius/common/models'
import {
  playbackActions,
  playbackSelectors,
  RepeatMode,
  reachabilitySelectors,
  tracksSocialActions,
  playbackRateValueMap,
  playbackPositionActions,
  playbackPositionSelectors,
  gatedContentSelectors,
  calculatePlayerBehavior,
  PlayerBehavior
} from '@audius/common/store'
import type { PlaybackTrack, CommonState } from '@audius/common/store'
import {
  removeNullable,
  getTrackPreviewDuration,
  isLongFormContent,
  resolveImageUrl,
  resolveStreamUrl,
  getStreamUrlCandidates,
  orderUrlsByHostHealth,
  findMirrorIfPrimaryFails
} from '@audius/common/utils'
import type { Nullable } from '@audius/common/utils'
import { Id, OptionalId } from '@audius/sdk'
import { isEqual, uniq } from 'lodash'
import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  Event,
  State,
  useTrackPlayerEvents,
  RepeatMode as TrackPlayerRepeatMode,
  TrackType,
  useIsPlaying
} from 'react-native-track-player'
import { useDispatch, useSelector } from 'react-redux'
import { useAsync, usePrevious } from 'react-use'

import { audiusBackendInstance } from 'app/services/audius-backend-instance'
import {
  getLocalAudioPath,
  getLocalTrackCoverArtPath
} from 'app/services/offline-downloader'
import { audiusSdk } from 'app/services/sdk/audius-sdk'
import { DOWNLOAD_REASON_FAVORITES } from 'app/store/offline-downloads/constants'
import {
  getOfflineTrackStatus,
  getIsCollectionMarkedForDownload
} from 'app/store/offline-downloads/selectors'
import {
  addOfflineEntries,
  OfflineDownloadStatus
} from 'app/store/offline-downloads/slice'

import { useChromecast } from './GoogleCast'
import { addTracksAroundCurrent } from './addTracksAroundCurrent'
import { RESTART_THRESHOLD_SEC, SKIP_DURATION_SEC } from './constants'
import { createReusableSignature } from './reusableSignature'
import { createSerialQueue } from './serialQueue'
import { isStreamSignatureFresh } from './streamSignature'
import { useSavePodcastProgress } from './useSavePodcastProgress'
import { waitForPlaybackToStart } from './waitForPlaybackToStart'

export const DEFAULT_IMAGE_URL =
  'https://download.audius.co/static-resources/preview-image.jpg'

const TRACK_ARTWORK_PREFERRED_SIZES = [
  SquareSizes.SIZE_1000_BY_1000,
  SquareSizes.SIZE_480_BY_480,
  SquareSizes.SIZE_150_BY_150
] as const

const getArtworkTargetSize = (artwork?: Track['artwork']) =>
  TRACK_ARTWORK_PREFERRED_SIZES.find((size) => artwork?.[size]) ??
  SquareSizes.SIZE_1000_BY_1000

const FIRST_TRACK_ARTWORK_SIZES = [
  SquareSizes.SIZE_480_BY_480,
  SquareSizes.SIZE_150_BY_150,
  SquareSizes.SIZE_1000_BY_1000
] as const

const FIRST_PLAY_FAILOVER_MS = 3000
const FIRST_PLAY_MIRROR_PROBE_MS = 5000

const getFirstTrackArtworkSize = (artwork?: Track['artwork']) =>
  FIRST_TRACK_ARTWORK_SIZES.find((size) => artwork?.[size])

const getNativePlaybackStatus = async () => {
  const { state } = await TrackPlayer.getPlaybackState()
  if (state === State.Playing) return 'playing' as const
  if (
    state === State.Error ||
    state === State.Paused ||
    state === State.Stopped ||
    state === State.Ended
  ) {
    return 'stopped' as const
  }
  return 'waiting' as const
}

const RESOLVE_AHEAD = 2
const RESOLVE_BEHIND = 1
const NATIVE_PLAY_SYNC_DELAY_MS = 500

const getGatedContentSignature = createReusableSignature(
  (sdk: Awaited<ReturnType<typeof audiusSdk>>) =>
    audiusBackendInstance.signGatedContentRequest({ sdk })
)

const { getPlaying, getSeek, getCounter, getPlaybackRate, getTrackId } =
  playbackSelectors
const { setTrackPosition } = playbackPositionActions
const { getUserTrackPositions } = playbackPositionSelectors
const { recordListen } = tracksSocialActions
const { getCurrentPlayerBehavior: getPlayerBehavior } = playbackSelectors
const {
  getPlaybackIndex: getIndex,
  getPlaybackQueue,
  getCurrentSource: getSource,
  getCollectionId,
  getRepeat,
  getResume
} = playbackSelectors
const { getIsReachable } = reachabilitySelectors
const { getNftAccessSignatureMap } = gatedContentSelectors

const RECORD_LISTEN_SECONDS = 1
const TRACK_END_BUFFER = 2

const defaultCapabilities = [
  Capability.Play,
  Capability.Pause,
  Capability.SkipToNext,
  Capability.SkipToPrevious
]
const longFormContentCapabilities = [
  ...defaultCapabilities,
  Capability.JumpForward,
  Capability.JumpBackward
]

const updatePlayerOptions = async (isLongForm = false) => {
  const coreCapabilities = isLongForm
    ? longFormContentCapabilities
    : defaultCapabilities
  return await TrackPlayer.updateOptions({
    capabilities: [...coreCapabilities, Capability.Stop, Capability.SeekTo],
    notificationCapabilities: coreCapabilities,
    android: {
      appKilledPlaybackBehavior:
        AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification
    }
  })
}

const unlistedTrackFallbackTrackData = {
  url: 'url',
  type: TrackType.Default,
  title: '',
  artist: '',
  genre: '',
  artwork: '',
  imageUrl: '',
  duration: 0
}

type QueueableTrack = {
  track: Nullable<Track>
} & Pick<PlaybackTrack, 'playerBehavior'>

const getStreamObject = ({ track, playerBehavior }: QueueableTrack) => {
  if (!track) return undefined
  const { shouldPreview } = calculatePlayerBehavior(track, playerBehavior)
  return shouldPreview ? track.preview : track.stream
}

const useAudioPlayerSetup = () => {
  const [isAudioSetup, setIsAudioSetup] = useState(false)
  const dispatch = useDispatch()

  useAsync(async () => {
    try {
      await updatePlayerOptions()
    } catch (e) {
      // The player has already been set up
    }
    setIsAudioSetup(true)
  }, [])

  useEffect(() => {
    return () => {
      dispatch(playbackActions.reset({ shouldAutoplay: false }))
      TrackPlayer.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return isAudioSetup
}

const useQueueSync = (isAudioSetup: boolean) => {
  const dispatch = useDispatch()

  const queueIndex = useSelector(getIndex)
  const playing = useSelector(getPlaying)
  const queueOrder = useSelector(getPlaybackQueue)
  const queueSource = useSelector(getSource)
  const queueCollectionId = useSelector(getCollectionId)
  const playerBehavior = useSelector(getPlayerBehavior)
  const previousPlayerBehavior =
    usePrevious(playerBehavior) || PlayerBehavior.FULL_OR_PREVIEW
  const didPlayerBehaviorChange = previousPlayerBehavior !== playerBehavior

  const { data: currentUserId } = useCurrentUserId()
  const isReachable = useSelector(getIsReachable)
  const isNotReachable = isReachable === false
  const nftAccessSignatureMap = useSelector(getNftAccessSignatureMap)

  const queueTrackIds = useMemo(
    () => queueOrder.map((trackData) => trackData.trackId as ID),
    [queueOrder]
  )

  const { byId: tracksById } = useTracks(uniq(queueTrackIds))
  const queueTracks = useMemo(
    () =>
      queueOrder.map(({ trackId, playerBehavior }) => ({
        track: tracksById[trackId],
        playerBehavior
      })),
    [queueOrder, tracksById]
  )
  const queueTrackOwnerIds = useMemo(
    () =>
      queueTracks.map(({ track }) => track?.owner_id).filter(removeNullable),
    [queueTracks]
  )
  const { byId: queueTrackOwnersMap } = useUsers(queueTrackOwnerIds)

  const isCollectionMarkedForDownload = useSelector(
    getIsCollectionMarkedForDownload(
      queueSource === 'SAVED_TRACKS'
        ? DOWNLOAD_REASON_FAVORITES
        : queueCollectionId?.toString()
    )
  )
  const wasCollectionMarkedForDownload = usePrevious(
    isCollectionMarkedForDownload
  )
  const didOfflineToggleChange =
    isCollectionMarkedForDownload !== wasCollectionMarkedForDownload

  const offlineAvailabilityByTrackId = useSelector((state) => {
    const offlineTrackStatus = getOfflineTrackStatus(state)
    const result: Record<ID, boolean> = {}
    for (const id of queueTrackIds) {
      if (offlineTrackStatus[id] === OfflineDownloadStatus.SUCCESS) {
        result[id] = true
      }
    }
    return result
  }, isEqual)

  const [retries, setRetries] = useState(0)

  const makeTrackData = useCallback(
    async (
      { track, playerBehavior }: QueueableTrack,
      retries?: number,
      {
        resolveMirrors = true,
        isUpcoming = false,
        artworkSize,
        artworkUrl
      }: {
        resolveMirrors?: boolean
        isUpcoming?: boolean
        artworkSize?: SquareSizes
        artworkUrl?: string
      } = {}
    ) => {
      try {
        if (!track) return unlistedTrackFallbackTrackData
        if (!isUpcoming) setRetries(retries ?? 0)

        const trackOwner = queueTrackOwnersMap[track.owner_id]
        const trackId = track.track_id
        const offlineTrackAvailable =
          trackId && offlineAvailabilityByTrackId[trackId]
        const { shouldPreview } = calculatePlayerBehavior(track, playerBehavior)

        let url: string
        const streamObj = shouldPreview ? track.preview : track.stream
        if (offlineTrackAvailable && isCollectionMarkedForDownload) {
          const audioFilePath = getLocalAudioPath(trackId)
          url = `file://${audioFilePath}`
        } else if (streamObj?.url && isStreamSignatureFresh(streamObj.url)) {
          url = resolveMirrors
            ? ((await resolveStreamUrl(streamObj, retries ?? 0)) ??
              streamObj.url)
            : (orderUrlsByHostHealth(getStreamUrlCandidates(streamObj))[0] ??
              streamObj.url)
        } else {
          const sdk = await audiusSdk()
          const nftAccessSignature = nftAccessSignatureMap[trackId]?.mp3 ?? null
          const { data, signature } = await getGatedContentSignature(
            currentUserId,
            sdk
          )
          url = await sdk.tracks.getTrackStreamUrl({
            trackId: Id.parse(track.track_id),
            userId: OptionalId.parse(currentUserId),
            userSignature: signature,
            userData: data,
            preview: shouldPreview || undefined,
            nftAccessSignature: nftAccessSignature
              ? JSON.stringify(nftAccessSignature)
              : undefined
          })
        }

        const localTrackImageSource =
          isNotReachable && track
            ? `file://${getLocalTrackCoverArtPath(trackId.toString())}`
            : undefined

        const artworkTargetSize =
          artworkSize && track.artwork?.[artworkSize]
            ? artworkSize
            : getArtworkTargetSize(track.artwork)
        const imageUrl =
          localTrackImageSource ??
          artworkUrl ??
          (resolveMirrors
            ? await resolveImageUrl({
                artwork: track.artwork,
                targetSize: artworkTargetSize,
                defaultImage: DEFAULT_IMAGE_URL
              })
            : track.artwork?.[artworkTargetSize]) ??
          DEFAULT_IMAGE_URL

        return {
          url,
          type: TrackType.Default,
          title: track.title,
          artist: trackOwner.name,
          genre: track.genre,
          date: track.created_at,
          artwork: imageUrl,
          duration: shouldPreview
            ? getTrackPreviewDuration(track)
            : track.duration
        }
      } catch (e) {
        console.error('AudioPlayer: makeTrackData failed', e)
        return unlistedTrackFallbackTrackData
      }
    },
    [
      currentUserId,
      isCollectionMarkedForDownload,
      isNotReachable,
      nftAccessSignatureMap,
      offlineAvailabilityByTrackId,
      queueTrackOwnersMap,
      setRetries
    ]
  )

  const queueListRef = useRef<ID[]>([])

  const runSerialRef = useRef(createSerialQueue())
  const resetGenerationRef = useRef(0)
  const latestQueueIdxRef = useRef<number>(queueIndex)
  latestQueueIdxRef.current = queueIndex

  const resume = useSelector(getResume)
  const resumeRef = useRef(resume)
  resumeRef.current = resume

  const resetQueue = useCallback(
    async (
      tracks: QueueableTrack[],
      startIndex: number,
      generation: number
    ) => {
      const isSuperseded = () => generation !== resetGenerationRef.current
      if (isSuperseded()) return

      await TrackPlayer.reset()

      const firstTrack = tracks[startIndex]
      if (!firstTrack) return

      const firstTrackData = await makeTrackData(firstTrack, undefined, {
        resolveMirrors: false,
        artworkSize: getFirstTrackArtworkSize(firstTrack.track?.artwork)
      })
      await TrackPlayer.add(firstTrackData)

      const pendingResume = resumeRef.current
      if (pendingResume) {
        if (pendingResume.seconds > 0) {
          await TrackPlayer.seekTo(pendingResume.seconds).catch(() => {})
        }
      } else {
        await TrackPlayer.play()

        const shouldStopWaiting = () =>
          isSuperseded() || latestQueueIdxRef.current !== startIndex
        const [firstUrl, ...mirrorUrls] = orderUrlsByHostHealth(
          getStreamUrlCandidates(getStreamObject(firstTrack))
        )
        if (firstUrl === firstTrackData.url && mirrorUrls.length > 0) {
          const probes = new AbortController()
          const mirrorUrl = await Promise.race([
            findMirrorIfPrimaryFails([firstUrl, ...mirrorUrls], {
              primaryTimeoutMs: FIRST_PLAY_FAILOVER_MS,
              mirrorTimeoutMs: FIRST_PLAY_MIRROR_PROBE_MS,
              signal: probes.signal
            }),
            waitForPlaybackToStart({
              getStatus: getNativePlaybackStatus,
              shouldStop: () => shouldStopWaiting() || probes.signal.aborted
            }).then(() => null)
          ])
          probes.abort()
          if (
            mirrorUrl &&
            !shouldStopWaiting() &&
            (await TrackPlayer.getActiveTrack())?.url === firstTrackData.url &&
            (await getNativePlaybackStatus()) === 'waiting'
          ) {
            await TrackPlayer.load({ ...firstTrackData, url: mirrorUrl })
          }
        }
        await waitForPlaybackToStart({
          getStatus: getNativePlaybackStatus,
          shouldStop: shouldStopWaiting
        })
      }
      if (isSuperseded()) return

      if (tracks.length > 1) {
        const remaining = tracks
          .map((t, i) => ({ t, i }))
          .filter(({ i }) => i !== startIndex)

        const resolved = await Promise.all(
          remaining.map(async ({ t, i }) => {
            const resolveMirrors =
              i >= startIndex - RESOLVE_BEHIND &&
              i <= startIndex + RESOLVE_AHEAD
            return {
              data: await makeTrackData(t, undefined, {
                resolveMirrors,
                isUpcoming: true
              }),
              i
            }
          })
        )

        if (isSuperseded()) return

        resolved.sort((a, b) => a.i - b.i)

        const before = resolved
          .filter(({ i }) => i < startIndex)
          .map(({ data }) => data)
        const after = resolved
          .filter(({ i }) => i > startIndex)
          .map(({ data }) => data)

        await addTracksAroundCurrent(TrackPlayer, before, after)
      }
    },
    [makeTrackData]
  )

  const appendToQueue = useCallback(
    async (newTracks: QueueableTrack[]) => {
      const resolved = await Promise.all(
        newTracks.map((t) =>
          makeTrackData(t, undefined, {
            resolveMirrors: false,
            isUpcoming: true
          })
        )
      )
      await TrackPlayer.add(resolved)
    },
    [makeTrackData]
  )

  const handleQueueChange = useCallback(async () => {
    const refTrackIds = queueListRef.current

    if (
      !queueTracks.every(
        ({ track }) =>
          !!track?.track_id && !!queueTrackOwnersMap[track.owner_id]
      )
    ) {
      return
    }
    if (queueIndex === -1) return
    if (
      isEqual(refTrackIds, queueTrackIds) &&
      !didOfflineToggleChange &&
      !didPlayerBehaviorChange
    ) {
      return
    }

    queueListRef.current = queueTrackIds

    const isQueueAppend =
      refTrackIds.length > 0 &&
      isEqual(queueTrackIds.slice(0, refTrackIds.length), refTrackIds) &&
      !didPlayerBehaviorChange

    if (isQueueAppend) {
      const newTracks = queueTracks.slice(refTrackIds.length)
      await runSerialRef.current(() => appendToQueue(newTracks))
    } else {
      const generation = ++resetGenerationRef.current
      const tracks = queueTracks
      const startIndex = queueIndex
      await runSerialRef.current(() =>
        resetQueue(tracks, startIndex, generation)
      )
    }
  }, [
    queueTracks,
    queueIndex,
    queueTrackIds,
    didOfflineToggleChange,
    didPlayerBehaviorChange,
    queueTrackOwnersMap,
    appendToQueue,
    resetQueue
  ])

  const playingRef = useRef(playing)
  useEffect(() => {
    playingRef.current = playing
  }, [playing])

  const handleQueueIdxChange = useCallback(
    () =>
      runSerialRef.current(async () => {
        const index = latestQueueIdxRef.current
        if (index === -1) return

        if (!isEqual(queueListRef.current, queueTrackIds)) return

        const playerIdx = await TrackPlayer.getActiveTrackIndex()
        if (index !== playerIdx) {
          const queue = await TrackPlayer.getQueue()
          if (index < queue.length) {
            await TrackPlayer.skip(index)
            if (playingRef.current) {
              await TrackPlayer.play()
            }
          }
        }
      }),
    [queueTrackIds]
  )

  const queueIdxChangeJobRef = useRef<Promise<void> | undefined>(undefined)

  useEffect(() => {
    if (isAudioSetup) {
      handleQueueChange()
    }
  }, [handleQueueChange, queueTrackIds, isAudioSetup])

  useAsync(async () => {
    if (isAudioSetup && didPlayerBehaviorChange) {
      const updatedTrack = await makeTrackData(queueTracks[queueIndex])
      await runSerialRef.current(() => TrackPlayer.load(updatedTrack))
      dispatch(
        playbackActions.set({
          previewing: calculatePlayerBehavior(
            queueTracks[queueIndex].track,
            queueTracks[queueIndex].playerBehavior
          ).shouldPreview,
          trackId: queueTracks[queueIndex].track?.track_id ?? 0,
          index: queueIndex
        })
      )
    }
  }, [didPlayerBehaviorChange])

  useEffect(() => {
    if (isAudioSetup) {
      queueIdxChangeJobRef.current = handleQueueIdxChange()
    }
  }, [handleQueueIdxChange, queueIndex, isAudioSetup])

  return {
    queueIndex,
    queueTracks,
    queueIdxChangeJobRef,
    makeTrackData,
    retries,
    currentUserId
  }
}

const usePlaybackEvents = ({
  queueIndex,
  queueTracks,
  makeTrackData,
  retries,
  currentUserId
}: {
  queueIndex: number
  queueTracks: QueueableTrack[]
  makeTrackData: (
    t: QueueableTrack,
    retries?: number,
    options?: { artworkUrl?: string }
  ) => Promise<any>
  retries: number
  currentUserId: Nullable<ID> | undefined
}) => {
  const dispatch = useDispatch()
  const track = useCurrentTrack()
  const playing = useSelector(getPlaying)
  const playbackRate = useSelector(getPlaybackRate)
  const playerBehavior = useSelector(getPlayerBehavior)
  const trackPositions = useSelector((state: CommonState) =>
    getUserTrackPositions(state, { userId: currentUserId })
  )

  const { playing: nativePlaying, bufferingDuringPlay } = useIsPlaying()
  const previousBufferingState = usePrevious(bufferingDuringPlay)

  const reduxPlayingRef = useRef(playing)
  useEffect(() => {
    reduxPlayingRef.current = playing
  }, [playing])

  const lastNativePlayingRef = useRef(nativePlaying)
  useEffect(() => {
    const wasNativePlaying = lastNativePlayingRef.current
    lastNativePlayingRef.current = nativePlaying
    if (wasNativePlaying !== false || !nativePlaying) return
    if (reduxPlayingRef.current) return
    const timeout = setTimeout(async () => {
      const playWhenReady = await TrackPlayer.getPlayWhenReady()
      if (playWhenReady && !reduxPlayingRef.current) {
        dispatch(playbackActions.setPlayingState({ playing: true }))
      }
    }, NATIVE_PLAY_SYNC_DELAY_MS)
    return () => clearTimeout(timeout)
  }, [nativePlaying, dispatch])

  useEffect(() => {
    if (
      bufferingDuringPlay !== undefined &&
      bufferingDuringPlay !== previousBufferingState
    ) {
      dispatch(playbackActions.setBuffering({ buffering: bufferingDuringPlay }))
    }
  }, [bufferingDuringPlay, dispatch, previousBufferingState, track])

  const seekToRef = useRef<number | null>(null)

  const setSeekPosition = useCallback(async (seekPos = 0) => {
    const { state } = await TrackPlayer.getPlaybackState()
    const isSeekableState = state === State.Playing || state === State.Ready
    if (isSeekableState) {
      TrackPlayer.seekTo(seekPos)
    } else {
      seekToRef.current = seekPos
    }
  }, [])

  const handlePlayerStateChange = useCallback(async ({ state }) => {
    const inSeekableState = state === State.Playing || state === State.Ready
    const seekRefValue = seekToRef.current
    if (inSeekableState && seekRefValue !== null) {
      TrackPlayer.seekTo(seekRefValue)
      seekToRef.current = null
    }
  }, [])

  useEffect(() => {
    const subscription = TrackPlayer.addEventListener(
      Event.PlaybackState,
      handlePlayerStateChange
    )
    return () => subscription.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- register once
  }, [])

  const isReloadingRef = useRef(false)
  const reloadFromNextMirror = async () => {
    if (isReloadingRef.current) return
    isReloadingRef.current = true
    try {
      const { position } = await TrackPlayer.getProgress()
      const activeArtwork = (await TrackPlayer.getActiveTrack())?.artwork
      const updatedTrack = await makeTrackData(
        { track, playerBehavior },
        retries + 1,
        {
          artworkUrl:
            typeof activeArtwork === 'string' && activeArtwork
              ? activeArtwork
              : undefined
        }
      )
      await TrackPlayer.load(updatedTrack)
      if (position > 0) await TrackPlayer.seekTo(position)
    } finally {
      isReloadingRef.current = false
    }
  }

  const isLongFormContentRef = useRef<boolean>(false)

  const playerEvents = [
    Event.PlaybackError,
    Event.PlaybackProgressUpdated,
    Event.PlaybackQueueEnded,
    Event.PlaybackActiveTrackChanged,
    Event.RemotePlay,
    Event.RemotePause,
    Event.RemoteNext,
    Event.RemotePrevious,
    Event.RemoteJumpForward,
    Event.RemoteJumpBackward,
    Event.RemoteSeek
  ]

  useTrackPlayerEvents(playerEvents, async (event) => {
    const { duration, position } = await TrackPlayer.getProgress()

    if (event.type === Event.PlaybackError) {
      console.error(`TrackPlayer Playback Error:`, event)
      await reloadFromNextMirror()
      return
    }

    if (event.type === Event.RemotePlay) {
      if (playing) {
        await TrackPlayer.play()
      } else {
        dispatch(playbackActions.play())
      }
      return
    }
    if (event.type === Event.RemotePause) {
      if (playing) {
        dispatch(playbackActions.pause())
      } else {
        await TrackPlayer.pause()
      }
      return
    }
    if (event.type === Event.RemoteNext) {
      dispatch(playbackActions.next())
      return
    }
    if (event.type === Event.RemotePrevious) {
      if (position > RESTART_THRESHOLD_SEC) {
        setSeekPosition(0)
      } else {
        dispatch(playbackActions.previous())
      }
      return
    }
    if (event.type === Event.RemoteSeek) {
      setSeekPosition(event.position)
      return
    }
    if (event.type === Event.RemoteJumpForward) {
      setSeekPosition(Math.min(duration, position + SKIP_DURATION_SEC))
      return
    }
    if (event.type === Event.RemoteJumpBackward) {
      setSeekPosition(Math.max(0, position - SKIP_DURATION_SEC))
      return
    }

    if (event.type === Event.PlaybackQueueEnded) {
      dispatch(playbackActions.pause({ onlySetState: true }))
      return
    }

    if (event.type === Event.PlaybackActiveTrackChanged) {
      const playerIndex = await TrackPlayer.getActiveTrackIndex()
      if (playerIndex === undefined) return

      if (playerIndex > queueIndex) {
        const { track: nextTrack, playerBehavior: nextBehavior } =
          queueTracks[playerIndex] ?? {}
        const { shouldSkip, shouldPreview } = calculatePlayerBehavior(
          nextTrack,
          nextBehavior
        )

        if (!nextTrack || shouldSkip) {
          dispatch(playbackActions.next())
        } else {
          dispatch(playbackActions.setIndex({ index: playerIndex }))
          dispatch(
            playbackActions.set({
              previewing: shouldPreview,
              trackId: nextTrack.track_id,
              index: playerIndex
            })
          )

          const trackPosition = trackPositions?.[nextTrack.track_id]
          if (trackPosition?.status === 'IN_PROGRESS') {
            dispatch(
              playbackActions.seekTo({
                seconds: trackPosition.playbackPosition
              })
            )
          } else if (isLongFormContent(nextTrack)) {
            dispatch(
              setTrackPosition({
                userId: currentUserId,
                trackId: nextTrack.track_id,
                positionInfo: {
                  status: 'IN_PROGRESS',
                  playbackPosition: 0
                }
              })
            )
          }
        }
      }

      const currentTrack = queueTracks[playerIndex]?.track
      const isLongForm = isLongFormContent(currentTrack)
      const newRate = isLongForm ? playbackRateValueMap[playbackRate] : 1.0
      await TrackPlayer.setRate(newRate)

      if (isLongForm !== isLongFormContentRef.current) {
        isLongFormContentRef.current = isLongForm
        await updatePlayerOptions(isLongForm)
      }

      if (event?.lastPosition !== undefined && event?.index !== undefined) {
        const { track: endedTrack } = queueTracks[event.index] ?? {}
        if (
          isLongFormContent(endedTrack) &&
          endedTrack?.duration &&
          event.lastPosition >= endedTrack.duration - TRACK_END_BUFFER
        ) {
          dispatch(
            setTrackPosition({
              userId: currentUserId,
              trackId: endedTrack.track_id,
              positionInfo: { status: 'COMPLETED', playbackPosition: 0 }
            })
          )
        }
      }
    }
  })

  return { setSeekPosition }
}

const usePlaybackControls = (
  isAudioSetup: boolean,
  queueIdxChangeJobRef: React.MutableRefObject<Promise<void> | undefined>,
  setSeekPosition: (seekPos?: number) => Promise<void>
) => {
  const playing = useSelector(getPlaying)
  const seek = useSelector(getSeek)
  const counter = useSelector(getCounter)
  const repeatMode = useSelector(getRepeat)
  const playbackRate = useSelector(getPlaybackRate)
  const playingTrackId = useSelector(getTrackId)
  const previousPlayingTrackId = usePrevious(playingTrackId)
  const queueIndex = useSelector(getIndex)

  const handleTogglePlay = useCallback(async () => {
    if (playing) {
      await queueIdxChangeJobRef.current
      await TrackPlayer.play()
    } else {
      await TrackPlayer.pause()
    }
  }, [playing, queueIdxChangeJobRef])

  const handleRepeatModeChange = useCallback(async () => {
    if (repeatMode === RepeatMode.SINGLE) {
      await TrackPlayer.setRepeatMode(TrackPlayerRepeatMode.Track)
    } else if (repeatMode === RepeatMode.ALL) {
      await TrackPlayer.setRepeatMode(TrackPlayerRepeatMode.Queue)
    } else {
      await TrackPlayer.setRepeatMode(TrackPlayerRepeatMode.Off)
    }
  }, [repeatMode])

  const isLongFormContentRef = useRef<boolean>(false)
  const handlePlaybackRateChange = useCallback(async () => {
    if (!isLongFormContentRef.current) return
    await TrackPlayer.setRate(playbackRateValueMap[playbackRate])
  }, [playbackRate])

  useEffect(() => {
    if (seek !== null) {
      setSeekPosition(seek)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seek])

  const counterRef = useRef<number | null>(null)
  const counterTrackIndex = useRef<number | null>(null)

  useEffect(() => {
    if (counter !== counterRef.current) {
      counterRef.current = counter
      if (queueIndex === counterTrackIndex.current) setSeekPosition(0)
      counterTrackIndex.current = queueIndex
    }
  }, [counter, queueIndex, setSeekPosition])

  useEffect(() => {
    if (isAudioSetup) handleRepeatModeChange()
  }, [handleRepeatModeChange, repeatMode, isAudioSetup])

  useEffect(() => {
    if (isAudioSetup) handleTogglePlay()
  }, [handleTogglePlay, playing, isAudioSetup])

  useEffect(() => {
    handlePlaybackRateChange()
  }, [handlePlaybackRateChange, playbackRate])

  useEffect(() => {
    if (previousPlayingTrackId && !playingTrackId && !playing) {
      TrackPlayer.reset()
    }
  }, [playing, playingTrackId, previousPlayingTrackId])
}

const useRecordListen = () => {
  const dispatch = useDispatch()
  const track = useCurrentTrack()
  const counter = useSelector(getCounter)
  const isReachable = useSelector(getIsReachable)

  useEffect(() => {
    const trackId = track?.track_id
    if (!trackId) return

    const playCounterTimeout = setTimeout(() => {
      if (isReachable) {
        dispatch(recordListen(trackId))
      } else {
        dispatch(
          addOfflineEntries({ items: [{ type: 'play-count', id: trackId }] })
        )
      }
    }, RECORD_LISTEN_SECONDS)

    return () => clearTimeout(playCounterTimeout)
  }, [counter, dispatch, isReachable, track?.track_id])
}

export const AudioPlayer = () => {
  useChromecast()

  const isAudioSetup = useAudioPlayerSetup()

  const {
    queueIndex,
    queueTracks,
    queueIdxChangeJobRef,
    makeTrackData,
    retries,
    currentUserId
  } = useQueueSync(isAudioSetup)

  const { setSeekPosition } = usePlaybackEvents({
    queueIndex,
    queueTracks,
    makeTrackData,
    retries,
    currentUserId
  })

  usePlaybackControls(isAudioSetup, queueIdxChangeJobRef, setSeekPosition)
  useRecordListen()
  useSavePodcastProgress()

  return null
}
