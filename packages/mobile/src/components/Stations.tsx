import { useContext } from 'react'

import {
  useActiveStation,
  useStationCard,
  useStationLibrary
} from '@audius/common/hooks'
import type { StationSeed } from '@audius/common/store'
import { Pressable, FlatList } from 'react-native'

import { Flex, IconTowerBroadcast, Text } from '@audius/harmony-native'
import { useNavigation } from 'app/hooks/useNavigation'
import { AppTabNavigationContext } from 'app/screens/app-screen'

const Station = ({
  seed,
  active,
  onClose
}: {
  seed: StationSeed
  active?: boolean
  onClose?: () => void
}) => {
  const card = useStationCard(seed)
  const { navigation: customNavigation } = useContext(AppTabNavigationContext)
  const navigation = useNavigation({ customNavigation })
  const visit = () => {
    if (seed.kind === 'artist') navigation?.push('Profile', { id: seed.id })
    else navigation?.push('Track', { trackId: seed.id })
    onClose?.()
  }
  return (
    <Flex
      direction='row'
      alignItems='center'
      gap='s'
      ph='s'
      style={active ? { width: '100%' } : { width: 240 }}
    >
      <Pressable
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingVertical: 6
        }}
        accessibilityLabel={
          (active ? 'View ' : 'Play ') + seed.kind + ' · ' + card.label
        }
        disabled={active ? !card.path : !card.available}
        onPress={active ? visit : card.restart}
        accessibilityRole='button'
      >
        <IconTowerBroadcast size='s' color='accent' />
        <Text numberOfLines={1} style={{ flex: 1 }} size='s' color='accent'>
          {active ? '' : seed.kind === 'artist' ? 'Artist · ' : 'Track · '}
          {card.label}
        </Text>
      </Pressable>
      {card.canSave ? (
        <Pressable hitSlop={6} onPress={card.toggle} accessibilityRole='button'>
          <Text size='s' color='accent'>
            {card.saveLabel}
          </Text>
        </Pressable>
      ) : null}
    </Flex>
  )
}
export const ActiveStation = ({ onClose }: { onClose?: () => void }) => {
  const seed = useActiveStation()
  return seed ? <Station seed={seed} active onClose={onClose} /> : null
}
export const Stations = ({ saved = false }: { saved?: boolean }) => {
  const { data, isError } = useStationLibrary()
  const list = saved ? data?.saved : data?.recent
  if (!data || (!saved && !list?.length)) return null
  return (
    <Flex gap='s' pv='s' ph='s'>
      <Text variant='title' size='m'>
        {saved ? 'Saved Stations' : 'Recently Played Stations'}
      </Text>
      {list?.length ? (
        <FlatList
          horizontal
          data={list}
          initialNumToRender={3}
          keyExtractor={(seed) => seed.kind + seed.id}
          renderItem={({ item }) => <Station seed={item} />}
        />
      ) : (
        <Text size='s'>
          {isError
            ? 'Could not load stations.'
            : data
              ? 'Save a station from Now Playing to find it here.'
              : 'Loading…'}
        </Text>
      )}
    </Flex>
  )
}
