import { playbackRateValueMap, PlaybackRate } from '@audius/common/store'
import {
  AUDIO_LOAD_TIMEOUT_MS,
  MIN_BUFFERING_DELAY_MS
} from '@audius/common/utils'

declare global {
  interface Window {
    audio: HTMLAudioElement
    webkitAudioContext: typeof AudioContext
  }
}

const IS_SAFARI =
  typeof navigator !== 'undefined' &&
  /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
const IS_UI_WEBVIEW =
  typeof navigator !== 'undefined' &&
  /(iPhone|iPod|iPad).*AppleWebKit/i.test(navigator.userAgent)

const FADE_IN_EVENT = new Event('fade-in')
const FADE_OUT_EVENT = new Event('fade-out')
const VOLUME_CHANGE_BASE = 10
const FADE_IN_TIME_MILLISECONDS = 320
const FADE_OUT_TIME_MILLISECONDS = 400

const IS_CHROME_LIKE =
  typeof navigator !== 'undefined' &&
  /Chrome/.test(navigator.userAgent) &&
  /Google Inc/.test(navigator.vendor)

enum AudioError {
  AUDIO = 'AUDIO'
}

const audioChannel =
  typeof window !== 'undefined'
    ? new BroadcastChannel('audio-coordination')
    : null

export class AudioPlayer {
  audio: HTMLAudioElement
  audioCtx: AudioContext | null
  source: MediaElementAudioSourceNode | null
  gainNode: GainNode | null
  duration: number
  playbackRate: PlaybackRate
  bufferingTimeout: ReturnType<typeof setTimeout> | null
  loadTimeout: ReturnType<typeof setTimeout> | null
  buffering: boolean
  onBufferingChange: (isBuffering: boolean) => void
  concatBufferInterval: ReturnType<typeof setInterval> | null
  nextBufferIndex: number
  loadCounter: number
  recordListenedTime: number
  onEnd: (() => void) | null
  endedListener: ((this: HTMLAudioElement, e: Event) => void) | null
  waitingListener: ((this: HTMLAudioElement, e: Event) => void) | null
  canPlayListener: ((this: HTMLAudioElement, e: Event) => void) | null
  url: string | null
  onError: (e: string, data: string | Event) => void

  constructor() {
    this.audio = new Audio()
    window.audio = this.audio

    this.audioCtx = null
    this.source = null
    this.gainNode = null

    this.duration = 0

    this.playbackRate = '1x'

    this.bufferingTimeout = null
    this.loadTimeout = null
    this.buffering = false
    this.onBufferingChange = (isBuffering) => {}

    this.concatBufferInterval = null
    this.nextBufferIndex = 0
    this.loadCounter = 0

    this.recordListenedTime = 5

    this.onEnd = null

    this.endedListener = null
    this.waitingListener = null
    this.canPlayListener = null

    this.url = null

    this.onError = (e, data) => {}

    if (audioChannel) {
      audioChannel.onmessage = (event) => {
        if (event.data === 'playing' && !this.audio.paused) {
          this.pause()
        }
      }
    }
  }

  load = (
    duration: number,
    onEnd: () => void,
    mp3Url: string | null = null,
    loadTimeoutMs?: number
  ) => {
    this.onEnd = onEnd
    if (mp3Url) {
      this.stop()
      const prevVolume = this.audio.volume

      if (this.audio) {
        // @ts-ignore
        this.audio.removeAllListeners?.()
        this.audio.src = ''
        this.audio.removeAttribute('src')
        this.audio.remove()
      }

      if (this.bufferingTimeout) {
        clearTimeout(this.bufferingTimeout)
      }
      if (this.loadTimeout) {
        clearTimeout(this.loadTimeout)
        this.loadTimeout = null
      }

      this.audio = new Audio()

      window.audio = this.audio

      this.gainNode = null
      this.source = null
      this.audioCtx = null

      this.audio.addEventListener('canplay', () => {
        if (this.loadTimeout) {
          clearTimeout(this.loadTimeout)
          this.loadTimeout = null
        }
        if (!this.audioCtx && !IS_SAFARI && !IS_UI_WEBVIEW) {
          const AudioContext = window.AudioContext || window.webkitAudioContext
          try {
            this.audioCtx = new AudioContext()
            this.gainNode = this.audioCtx.createGain()
            this.source = this.audioCtx.createMediaElementSource(this.audio)
            this.source.connect(this.gainNode)
            this.gainNode.connect(this.audioCtx.destination)
          } catch (e) {
            console.error('error setting up audio context')
            console.error(e)
          }
        }

        if (this.bufferingTimeout) {
          clearTimeout(this.bufferingTimeout)
        }
        this.buffering = false
        this.onBufferingChange(this.buffering)
      })

      this.audio.onerror = (e) => {
        this.onError(AudioError.AUDIO, e)
      }
      this.audio.preload = 'none'
      this.audio.crossOrigin = 'anonymous'
      this.audio.src = mp3Url
      const timeout = loadTimeoutMs ?? AUDIO_LOAD_TIMEOUT_MS
      const audio = this.audio
      const armLoadTimeout = () => {
        if (this.loadTimeout) clearTimeout(this.loadTimeout)
        this.loadTimeout = setTimeout(() => {
          this.loadTimeout = null
          if (audio.src && audio.readyState < 2) {
            audio.removeAttribute('src')
            audio.src = ''
            this.onError(AudioError.AUDIO, 'timeout')
          }
        }, timeout)
      }
      const extendLoadTimeout = () => {
        if (this.loadTimeout && this.audio === audio) armLoadTimeout()
      }
      audio.addEventListener('progress', extendLoadTimeout)
      audio.addEventListener('loadedmetadata', extendLoadTimeout)
      armLoadTimeout()
      this.audio.volume = prevVolume
      this.audio.onloadedmetadata = () => (this.duration = this.audio.duration)
    }

    this.duration = duration

    if (this.endedListener) {
      this.audio.removeEventListener('ended', this.endedListener)
    }
    this.endedListener = () => {
      onEnd()
    }
    this.audio.addEventListener('ended', this.endedListener)

    if (this.waitingListener) {
      this.audio.removeEventListener('waiting', this.waitingListener)
    }
    this.waitingListener = () => {
      this.bufferingTimeout = setTimeout(() => {
        this.buffering = true
        this.onBufferingChange(this.buffering)
      }, MIN_BUFFERING_DELAY_MS)
    }
    this.audio.addEventListener('waiting', this.waitingListener)
  }

  play = () => {
    this.audio.removeEventListener('fade-out', this._pauseInternal)
    if (this.audio.currentTime !== 0) {
      this._fadeIn()
    } else if (this.gainNode) {
      this.gainNode.gain.setValueAtTime(1, 0)
    }

    if (audioChannel) {
      audioChannel.postMessage('playing')
    }

    if (this.audioCtx && IS_CHROME_LIKE) {
      this.source!.connect(this.gainNode!)
    }

    this._updateAudioPlaybackRate()

    const promise = this.audio.play()
    if (promise) {
      promise.catch((_) => {
        // Let pauses interrupt plays (as the user could be rapidly skipping through tracks).
      })
    }
  }

  pause = () => {
    if (this.gainNode) {
      this.gainNode.gain.setValueAtTime(1, this.audioCtx?.currentTime ?? 0)
    }
    this.audio.addEventListener('fade-out', this._pauseInternal)
    this._fadeOut()
  }

  canReceiveTransfer = () => document.visibilityState === 'visible'
  transferPlaying = async () =>
    !this.audio.paused &&
    this.audio.readyState >= 3 &&
    (!this.audioCtx || this.audioCtx.state === 'running')

  pauseForTransfer = async () => {
    this.audio.removeEventListener('fade-out', this._pauseInternal)
    this._pauseInternal()
  }

  _pauseInternal = () => {
    if (this.audioCtx && IS_CHROME_LIKE) {
      this.source!.disconnect()
    }
    this.audio.pause()
  }

  stop = () => {
    this.audio.pause()
    this.audio.currentTime = 0
  }

  isPlaying = () => {
    return !this.audio.paused
  }

  isPaused = () => {
    return this.audio.paused
  }

  isBuffering = () => {
    return this.buffering
  }

  getDuration = () => {
    return this.duration
  }

  getPosition = () => {
    return this.audio.currentTime
  }

  getPlaybackRate = () => {
    return this.playbackRate
  }

  getAudioPlaybackRate = () => {
    return this.audio.playbackRate
  }

  seek = (seconds: number) => {
    if (isFinite(seconds)) {
      this.audio.currentTime = seconds
    }
  }

  setVolume = (value: number) => {
    this.audio.volume =
      (Math.pow(VOLUME_CHANGE_BASE, value) - 1) / (VOLUME_CHANGE_BASE - 1)
  }

  setPlaybackRate = (value: PlaybackRate) => {
    this.playbackRate = value
    this._updateAudioPlaybackRate()
  }

  _updateAudioPlaybackRate = () => {
    this.audio.playbackRate = playbackRateValueMap[this.playbackRate]
  }

  _fadeIn = () => {
    if (this.gainNode) {
      setTimeout(() => {
        this.audio.dispatchEvent(FADE_IN_EVENT)
      }, FADE_IN_TIME_MILLISECONDS)
      this.gainNode.gain.exponentialRampToValueAtTime(
        1,
        this.audioCtx!.currentTime + FADE_IN_TIME_MILLISECONDS / 1000.0
      )
    } else {
      this.audio.dispatchEvent(FADE_IN_EVENT)
    }
  }

  _fadeOut = () => {
    if (this.gainNode) {
      setTimeout(() => {
        this.audio.currentTime = Math.max(
          0,
          this.audio.currentTime - FADE_OUT_TIME_MILLISECONDS / 1000.0
        )
        this.audio.dispatchEvent(FADE_OUT_EVENT)
      }, FADE_OUT_TIME_MILLISECONDS)
      this.gainNode.gain.exponentialRampToValueAtTime(
        0.001,
        this.audioCtx!.currentTime + FADE_OUT_TIME_MILLISECONDS / 1000.0
      )
    } else {
      this.audio.dispatchEvent(FADE_OUT_EVENT)
    }
  }
}
