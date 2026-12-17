import { useProfileTracksPlayback } from '@audius/common/hooks'
import { TracksSortMode } from '@audius/common/store'
import { Button, ButtonSize, IconPause, IconPlay } from '@audius/harmony'

const messages = {
  play: 'Play',
  pause: 'Pause'
}

type ProfilePlayButtonProps = {
  handle: string | null | undefined
  sort?: TracksSortMode
  size?: ButtonSize
}

export const ProfilePlayButton = ({
  handle,
  sort,
  size = 'default'
}: ProfilePlayButtonProps) => {
  const { canPlay, isPlaying, togglePlay } = useProfileTracksPlayback({
    handle,
    sort
  })

  if (!canPlay) return null

  return (
    <Button
      variant='primary'
      size={size}
      iconLeft={isPlaying ? IconPause : IconPlay}
      onClick={togglePlay}
      css={{ flexShrink: 0 }}
    >
      {isPlaying ? messages.pause : messages.play}
    </Button>
  )
}
