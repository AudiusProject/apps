import { usePlaybackPositionPersistence } from 'hooks/usePlaybackPositionPersistence'
import { usePlaybackPositionPolling } from 'hooks/usePlaybackPositionPolling'
import { usePlaybackRatePersistence } from 'hooks/usePlaybackRatePersistence'
import { usePlaybackStateSync } from 'hooks/usePlaybackStateSync'

export const PlaybackPersistence = () => {
  usePlaybackRatePersistence()
  usePlaybackStateSync()
  usePlaybackPositionPersistence()
  usePlaybackPositionPolling()
  return null
}
