import type { PlaybackRate } from '@audius/common/store'
import type { Nullable } from '@audius/common/utils'
import { AppState } from 'react-native'
import TrackPlayer, { State } from 'react-native-track-player'

export class NativeMobileAudio {
  audio: HTMLAudioElement
  audioCtx: Nullable<AudioContext>

  load = () => {}
  play = () => {}
  canReceiveTransfer = () => AppState.currentState === 'active'
  transferPlaying = async () =>
    (await TrackPlayer.getPlaybackState()).state === State.Playing

  readSpeed = () => TrackPlayer.getRate()
  pauseForTransfer = async () => {
    await TrackPlayer.pause()
  }

  pause = () => {}
  stop = () => {}
  seek = (position: number) => {
    TrackPlayer.seekTo(position)
  }

  setVolume = () => null
  setPlaybackRate = () => {}
  isBuffering = () => false
  getPosition = async () => {
    const { position } = await TrackPlayer.getProgress()
    return position
  }

  getDuration = async () => {
    const { duration } = await TrackPlayer.getProgress()
    return duration
  }

  getPlaybackRate = () => '1x' as PlaybackRate
  getAudioPlaybackRate = () => 1.0
  onBufferingChange = () => {}
  onError = () => {}
  onEnd: (() => void) | null = null
}
