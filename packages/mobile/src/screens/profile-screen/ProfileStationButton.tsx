import { useStartArtistStation } from '@audius/common/hooks'
import type { ID } from '@audius/common/models'

import { Button, IconTowerBroadcast } from '@audius/harmony-native'

const messages = {
  startStation: 'Start Station'
}

type ProfileStationButtonProps = {
  userId: ID
}

export const ProfileStationButton = ({ userId }: ProfileStationButtonProps) => {
  const { mutate: startArtistStation, isPending } = useStartArtistStation()

  return (
    <Button
      variant='secondary'
      size='small'
      iconLeft={IconTowerBroadcast}
      accessibilityLabel={messages.startStation}
      isLoading={isPending}
      onPress={() => startArtistStation(userId)}
    />
  )
}
