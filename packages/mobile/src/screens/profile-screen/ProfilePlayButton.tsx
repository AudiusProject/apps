import { useProfileTracksPlayback } from '@audius/common/hooks'

import { Button, IconPause, IconPlay } from '@audius/harmony-native'

const messages = {
  play: 'Play',
  pause: 'Pause'
}

type ProfilePlayButtonProps = {
  handle: string | null | undefined
}

export const ProfilePlayButton = ({ handle }: ProfilePlayButtonProps) => {
  const { canPlay, isPlaying, togglePlay } = useProfileTracksPlayback({
    handle
  })

  if (!canPlay) return null

  return (
    <Button
      variant='primary'
      size='small'
      iconLeft={isPlaying ? IconPause : IconPlay}
      onPress={togglePlay}
    >
      {isPlaying ? messages.pause : messages.play}
    </Button>
  )
}
