import { isStationQueueSource } from './station'
import { QueueSource, RepeatMode } from './types'

export const AUTOPLAY_LOOKAHEAD = 5

type ShouldQueueAutoplayArgs = {
  index: number
  length: number
  shuffle: boolean
  repeatMode: RepeatMode
  source: string | null | undefined
  skip: boolean
  ignoreSkip: boolean
}

export const shouldQueueAutoplay = ({
  index,
  length,
  shuffle,
  repeatMode,
  source,
  skip,
  ignoreSkip
}: ShouldQueueAutoplayArgs) => {
  if (index < 0) return false
  if (isStationQueueSource(source)) return index + AUTOPLAY_LOOKAHEAD >= length
  if (shuffle) return false
  const isNotRepeating =
    repeatMode === RepeatMode.OFF ||
    (repeatMode === RepeatMode.SINGLE && (skip || ignoreSkip))
  if (!isNotRepeating) return false
  if (source === QueueSource.TRACK_TRACKS && length === 1) return false
  return index + AUTOPLAY_LOOKAHEAD >= length
}
