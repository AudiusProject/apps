import { useTrack } from '@audius/common/api'
import { useStartTrackStation } from '@audius/common/hooks'
import { ID } from '@audius/common/models'
import { canStartStation } from '@audius/common/store'
import { Button, ButtonProps, IconTowerBroadcast } from '@audius/harmony'

const messages = {
  station: 'Station',
  startStation: 'Start Station'
}

type TrackStationButtonProps = {
  trackId: ID
} & Pick<ButtonProps, 'className' | 'size' | 'fullWidth'>

export const TrackStationButton = ({
  trackId,
  ...other
}: TrackStationButtonProps) => {
  const startTrackStation = useStartTrackStation()
  const { data: isAvailable } = useTrack(trackId, { select: canStartStation })

  if (!isAvailable) return null

  return (
    <Button
      variant='secondary'
      iconLeft={IconTowerBroadcast}
      aria-label={messages.startStation}
      onClick={() => startTrackStation(trackId)}
      {...other}
    >
      {messages.station}
    </Button>
  )
}
