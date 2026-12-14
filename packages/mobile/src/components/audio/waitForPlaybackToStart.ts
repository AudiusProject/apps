export type PlaybackStartStatus = 'playing' | 'stopped' | 'waiting'

export const PLAYBACK_START_WAIT_MS = 8000
const POLL_INTERVAL_MS = 150

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

export const waitForPlaybackToStart = async ({
  getStatus,
  shouldStop,
  timeoutMs = PLAYBACK_START_WAIT_MS,
  now = Date.now,
  sleep = defaultSleep
}: {
  getStatus: () => Promise<PlaybackStartStatus>
  shouldStop: () => boolean
  timeoutMs?: number
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}) => {
  const deadline = now() + timeoutMs
  while (now() < deadline) {
    if (shouldStop()) return false
    const status = await getStatus()
    if (status === 'playing') return true
    if (status === 'stopped') return false
    await sleep(POLL_INTERVAL_MS)
  }
  return false
}
