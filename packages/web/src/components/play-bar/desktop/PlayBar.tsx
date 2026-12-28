import { useCallback, useEffect, useRef, useState } from 'react'

import { useCurrentUserId, useUser } from '@audius/common/api'
import {
  usePlaybackDevices,
  useCurrentTrack,
  usePlayingElsewhere
} from '@audius/common/hooks'
import { Name, PlaybackSource } from '@audius/common/models'
import {
  getResumeSeconds,
  playbackActions,
  RepeatMode,
  playbackSelectors,
  playbackRateValueMap
} from '@audius/common/store'
import { Genre, route } from '@audius/common/utils'
import {
  IconSpeaker,
  removeHotkeys,
  setupHotkeys,
  Scrubber,
  Text
} from '@audius/harmony'
import cn from 'classnames'
import { useDispatch, useSelector } from 'react-redux'

import { make } from 'common/store/analytics/actions'
import { CastButton } from 'components/cast-button'
import PlayButton from 'components/play-bar/PlayButton'
import NextButtonProvider from 'components/play-bar/next-button/NextButtonProvider'
import PreviousButtonProvider from 'components/play-bar/previous-button/PreviousButtonProvider'
import { QueueButton } from 'components/play-bar/queue-button/QueueButton'
import RepeatButton from 'components/play-bar/repeat-button/RepeatButton'
import ShuffleButton from 'components/play-bar/shuffle-button/ShuffleButton'
import { useIsContainerNarrow } from 'hooks/useIsContainerNarrow'
import { audioPlayer } from 'services/audio-player'
import { push } from 'utils/navigation'

import { DevicePicker } from '../DevicePicker'
import { PlaybackRateButton } from '../playback-rate-button/PlaybackRateButton'

import styles from './PlayBar.module.css'
import PlayingTrackInfo from './components/PlayingTrackInfo'
import { SocialActions } from './components/SocialActions'
import { VolumeHoverButton } from './components/VolumeHoverButton'

const { profilePage } = route
const {
  getPlaying,
  getCounter,
  getTrackId,
  getBuffering,
  getPlaybackRate,
  getResume
} = playbackSelectors

const {
  seekTo: seek,
  reset,
  play,
  pause,
  next,
  previous,
  setRepeat: repeat,
  setShuffle: shuffle
} = playbackActions

const messages = {
  playingOn: (deviceName: string) => `Playing on ${deviceName}`
}

const SKIP_DURATION_SEC = 15
const RESTART_THRESHOLD_SEC = 3
const VOLUME_GRANULARITY = 100

const PlayBar = () => {
  const dispatch = useDispatch()
  const { data: accountUserId } = useCurrentUserId()

  const currentTrack = useCurrentTrack({
    select: (track) => ({
      title: track?.title,
      owner_id: track?.owner_id,
      permalink: track?.permalink,
      track_id: track?.track_id,
      is_unlisted: track?.is_unlisted,
      is_stream_gated: track?.is_stream_gated,
      genre: track?.genre,
      duration: track?.duration
    })
  })

  const { data: currentUser } = useUser(currentTrack?.owner_id, {
    select: (user) => ({
      name: user?.name,
      handle: user?.handle,
      user_id: user?.user_id,
      is_verified: user?.is_verified
    })
  })

  const playCounter = useSelector(getCounter)
  const localPlaying = useSelector(getPlaying)
  const devices = usePlaybackDevices()
  const isPlaying = localPlaying || !!devices?.remotePlaying
  const isBuffering = useSelector(getBuffering)
  const playingTrackId = useSelector(getTrackId)
  const playbackRate = useSelector(getPlaybackRate)
  const resume = useSelector(getResume)
  const playingElsewhere = usePlayingElsewhere()
  const resumeDuration = resume ? (currentTrack?.duration ?? 0) : null
  const getResumePosition = useCallback(() => {
    if (!resume) return 0
    const seconds = getResumeSeconds(resume, Date.now())
    return resumeDuration ? Math.min(seconds, resumeDuration) : seconds
  }, [resume, resumeDuration])
  const resumeSeconds = resume ? getResumePosition() : null
  const getResumeDuration = useCallback(
    () => resumeDuration ?? 0,
    [resumeDuration]
  )

  const [localPlayCounter, setLocalPlayCounter] = useState<number | null>(null)
  const [initialVolume, setInitialVolume] = useState<number | null>(null)
  const [mediaKey, setMediaKey] = useState(0)
  const [timing, setTiming] = useState({ position: 0, duration: 0 })

  const hotkeysHook = useRef<any>(null)
  const seekInterval = useRef<number | undefined>(undefined)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const isNarrow = useIsContainerNarrow(wrapperRef, 720)

  const trackTitle = currentTrack?.title || ''
  const artistName = currentUser?.name || ''
  const artistHandle = currentUser?.handle || ''
  const artistUserId = currentUser?.user_id || null
  const isVerified = currentUser?.is_verified || false
  const trackId = currentTrack?.track_id || null
  const duration =
    resumeDuration ?? (timing.duration || audioPlayer?.getDuration() || null)
  const isOwner = currentTrack?.owner_id === accountUserId
  const isTrackUnlisted = currentTrack?.is_unlisted || false
  const isStreamGated = currentTrack?.is_stream_gated || false
  const trackPermalink = currentTrack?.permalink || ''
  const isLongFormContent =
    currentTrack?.genre === Genre.Podcasts ||
    currentTrack?.genre === Genre.Audiobooks

  const playable = !!playingTrackId

  const startSeeking = useCallback(() => {
    clearInterval(seekInterval.current)
    seekInterval.current = window.setInterval(() => {
      if (!audioPlayer) return
      const position = audioPlayer.getPosition()
      const duration = audioPlayer.getDuration()
      setTiming((prev) =>
        Object.is(Math.floor(prev.position), Math.floor(position)) &&
        Object.is(prev.duration, duration)
          ? prev
          : { position, duration }
      )
    }, 500)
  }, [setTiming])

  useEffect(() => {
    return () => {
      if (seekInterval.current) clearInterval(seekInterval.current)
    }
  }, [seekInterval])

  useEffect(() => {
    if (playCounter !== localPlayCounter) {
      setLocalPlayCounter(playCounter)
      setMediaKey((prev) => prev + 1)
      setTiming({ position: 0, duration: timing.duration })
      startSeeking()
    }
  }, [playCounter, localPlayCounter, startSeeking, timing.duration])

  let playButtonStatus: 'load' | 'pause' | 'play'
  if (isBuffering) {
    playButtonStatus = 'load'
  } else if (isPlaying) {
    playButtonStatus = 'pause'
  } else {
    playButtonStatus = 'play'
  }

  const goToTrackPage = useCallback(() => {
    if (currentTrack) {
      dispatch(push(currentTrack.permalink))
    }
  }, [currentTrack, dispatch])

  const goToArtistPage = useCallback(() => {
    if (artistHandle) {
      dispatch(push(profilePage(artistHandle)))
    }
  }, [artistHandle, dispatch])

  const togglePlay = useCallback(() => {
    if (audioPlayer && isPlaying) {
      dispatch(pause({}))
      dispatch(
        make(Name.PLAYBACK_PAUSE, {
          id: trackId,
          source: PlaybackSource.PLAYBAR
        })
      )
    } else if (playable) {
      dispatch(play({}))
      dispatch(
        make(Name.PLAYBACK_PLAY, {
          id: trackId,
          source: PlaybackSource.PLAYBAR
        })
      )
    }
  }, [isPlaying, playable, dispatch, trackId])

  const updateVolume = useCallback((volume: number) => {
    if (audioPlayer) {
      audioPlayer.setVolume(volume / VOLUME_GRANULARITY)
    } else {
      setInitialVolume(volume / VOLUME_GRANULARITY)
    }
  }, [])

  const repeatAll = useCallback(() => {
    dispatch(repeat({ mode: RepeatMode.ALL }))
  }, [dispatch])

  const repeatSingle = useCallback(() => {
    dispatch(repeat({ mode: RepeatMode.SINGLE }))
  }, [dispatch])

  const repeatOff = useCallback(() => {
    dispatch(repeat({ mode: RepeatMode.OFF }))
  }, [dispatch])

  const shuffleOn = useCallback(() => {
    dispatch(shuffle({ enable: true }))
  }, [dispatch])

  const shuffleOff = useCallback(() => {
    dispatch(shuffle({ enable: false }))
  }, [dispatch])

  const onPrevious = useCallback(() => {
    if (isLongFormContent) {
      const position = resume
        ? getResumePosition()
        : audioPlayer?.getPosition() || 0
      const newPosition = position - SKIP_DURATION_SEC
      dispatch(seek({ seconds: Math.max(0, newPosition) }))
      setMediaKey((prev) => prev + 1)
    } else {
      const position = resume
        ? getResumePosition()
        : audioPlayer?.getPosition() || 0
      const shouldGoToPrevious = position < RESTART_THRESHOLD_SEC
      if (shouldGoToPrevious) {
        dispatch(previous())
      } else if (resume) {
        dispatch(seek({ seconds: 0 }))
      } else {
        dispatch(reset({ shouldAutoplay: true }))
      }
    }
  }, [isLongFormContent, dispatch, resume, getResumePosition])

  const onNext = useCallback(() => {
    if (isLongFormContent) {
      const duration = resumeDuration ?? (audioPlayer?.getDuration() || 0)
      const position = resume
        ? getResumePosition()
        : audioPlayer?.getPosition() || 0
      const newPosition = position + SKIP_DURATION_SEC
      dispatch(seek({ seconds: Math.min(newPosition, duration) }))
      setMediaKey((prev) => prev + 1)
    } else {
      dispatch(next({ skip: true }))
    }
  }, [isLongFormContent, dispatch, resume, getResumePosition, resumeDuration])

  useEffect(() => {
    hotkeysHook.current = setupHotkeys(
      {
        32: togglePlay,
        37: onPrevious,
        39: onNext
      },
      200
    )

    return () => {
      if (hotkeysHook.current) {
        removeHotkeys(hotkeysHook.current)
      }
    }
  }, [togglePlay, onPrevious, onNext])

  useEffect(() => {
    if (initialVolume !== null && audioPlayer) {
      audioPlayer.setVolume(initialVolume)
      setInitialVolume(null)
    }
  }, [initialVolume])

  return (
    <div
      className={cn(styles.playBar, { [styles.narrow]: isNarrow })}
      ref={wrapperRef}
    >
      <div className={styles.artistInfo}>
        {trackId && artistUserId ? (
          <PlayingTrackInfo
            trackId={trackId}
            isOwner={isOwner}
            trackTitle={trackTitle}
            trackPermalink={trackPermalink}
            artistName={artistName}
            artistHandle={artistHandle}
            artistUserId={artistUserId}
            isVerified={isVerified}
            isTrackUnlisted={isTrackUnlisted}
            isStreamGated={isStreamGated}
            onClickTrackTitle={goToTrackPage}
            onClickArtistName={goToArtistPage}
            hasShadow={false}
            hideArt={isNarrow}
          />
        ) : null}
      </div>

      <div className={styles.scrubber}>
        {audioPlayer ? (
          <Scrubber
            mediaKey={`${playingTrackId}${mediaKey}${timing.duration}${resume ? `${resume.seconds}-${resume.asOf}` : ''}`}
            isPlaying={(isPlaying && !isBuffering) || !!playingElsewhere}
            isDisabled={!playingTrackId}
            includeTimestamps
            getAudioPosition={
              resume ? getResumePosition : audioPlayer?.getPosition
            }
            getTotalTime={resume ? getResumeDuration : audioPlayer?.getDuration}
            playbackRate={
              isLongFormContent ? playbackRateValueMap[playbackRate] : 1
            }
            elapsedSeconds={resumeSeconds ?? timing.position}
            totalSeconds={duration ?? 0}
            style={{
              railListenedColor: 'var(--track-slider-rail)',
              handleColor: 'var(--track-slider-handle)',
              handleBorderColor: 'var(--track-slider-handle-border)'
            }}
            onScrubRelease={(position: number) =>
              dispatch(seek({ seconds: position }))
            }
          />
        ) : null}
      </div>

      <div className={styles.bottomRow}>
        <div className={styles.bottomLeft}>
          <div
            className={styles.socialActionsWrapper}
            style={trackId ? undefined : { visibility: 'hidden' }}
          >
            {trackId ? (
              <SocialActions
                trackId={trackId}
                isOwner={isOwner}
                compact={isNarrow}
              />
            ) : null}
          </div>
        </div>

        <div className={styles.playbackControls}>
          <div className={styles.shuffleButton}>
            {isLongFormContent ? null : (
              <ShuffleButton
                onShuffleOn={shuffleOn}
                onShuffleOff={shuffleOff}
              />
            )}
          </div>
          <div className={styles.previousButton}>
            <PreviousButtonProvider onClick={onPrevious} isMobile={false} />
          </div>
          <div className={styles.playButton}>
            <PlayButton
              playable={playable}
              status={playButtonStatus}
              onClick={togglePlay}
            />
          </div>
          <div className={styles.nextButton}>
            <NextButtonProvider onClick={onNext} isMobile={false} />
          </div>
          <div className={styles.repeatButton}>
            {isLongFormContent ? (
              <PlaybackRateButton isMobile={false} />
            ) : (
              <RepeatButton
                onRepeatOff={repeatOff}
                onRepeatAll={repeatAll}
                onRepeatSingle={repeatSingle}
              />
            )}
          </div>
        </div>

        <div className={styles.bottomRight}>
          {playingElsewhere?.name ? (
            <div className={styles.playingElsewhere}>
              <IconSpeaker size='s' color='accent' />
              <Text variant='body' size='xs' color='accent' ellipses>
                {messages.playingOn(playingElsewhere.name)}
              </Text>
            </div>
          ) : null}
          <VolumeHoverButton
            defaultValue={100}
            granularity={VOLUME_GRANULARITY}
            onChange={updateVolume}
          />
          <DevicePicker />
          <CastButton />
          <QueueButton />
        </div>
      </div>
    </div>
  )
}

export default PlayBar
