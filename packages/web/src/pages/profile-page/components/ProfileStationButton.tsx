import { useStartArtistStation } from '@audius/common/hooks'
import { ID } from '@audius/common/models'
import { Button, ButtonProps, IconTowerBroadcast } from '@audius/harmony'

const messages = {
  startStation: 'Start Station'
}

type ProfileStationButtonProps = {
  userId: ID
} & Pick<ButtonProps, 'variant' | 'size' | 'children' | 'widthToHideText'>

export const ProfileStationButton = ({
  userId,
  variant = 'secondary',
  ...other
}: ProfileStationButtonProps) => {
  const { mutate: startArtistStation, isPending } = useStartArtistStation()

  return (
    <Button
      variant={variant}
      iconLeft={IconTowerBroadcast}
      aria-label={messages.startStation}
      isLoading={isPending}
      onClick={() => startArtistStation(userId)}
      css={{ flexShrink: 0 }}
      {...other}
    />
  )
}
