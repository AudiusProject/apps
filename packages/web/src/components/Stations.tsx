import { useState } from 'react'

import {
  useActiveStation,
  useStationCard,
  useStationLibrary
} from '@audius/common/hooks'
import type { StationSeed } from '@audius/common/store'
import { IconTowerBroadcast, Text } from '@audius/harmony'
import { useNavigate } from 'react-router'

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
  const navigate = useNavigate()
  const visit = () => {
    if (card.path) {
      navigate(card.path)
      onClose?.()
    }
  }
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        minWidth: 0,
        width: active ? '100%' : 240,
        flexShrink: 0,
        padding: active ? 0 : 10,
        borderRadius: 8,
        background: active ? undefined : 'var(--harmony-n-50)',
        color: 'var(--harmony-primary)',
        fontSize: 12
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        aria-label={
          (active ? 'View ' : 'Play ') + seed.kind + ' · ' + card.label
        }
        title={card.label}
        disabled={active ? !card.path : !card.available}
        onClick={active ? visit : card.restart}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          minWidth: 0,
          flex: 1,
          color: 'inherit'
        }}
      >
        <IconTowerBroadcast size='s' color='accent' />
        <span
          style={{
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          {active ? '' : seed.kind === 'artist' ? 'Artist · ' : 'Track · '}
          {card.label}
        </span>
      </button>
      {card.canSave ? (
        <button style={{ color: 'inherit' }} onClick={card.toggle}>
          {card.saveLabel}
        </button>
      ) : null}
    </div>
  )
}
export const ActiveStation = ({ onClose }: { onClose?: () => void }) => {
  const seed = useActiveStation()
  return seed ? <Station seed={seed} active onClose={onClose} /> : null
}
export const Stations = ({ saved = false }: { saved?: boolean }) => {
  const { data, isError } = useStationLibrary()
  const [limit, setLimit] = useState(12)
  const list = saved ? data?.saved : data?.recent
  if (!data || (!saved && !list?.length)) return null
  return (
    <section style={{ minWidth: 0, width: '100%', paddingBlock: 10 }}>
      <Text variant='title' size='m'>
        {saved ? 'Saved Stations' : 'Recently Played Stations'}
      </Text>
      <div
        style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBlock: 6 }}
      >
        {list
          ?.slice(0, limit)
          .map((seed) => <Station seed={seed} key={seed.kind + seed.id} />)}
        {list && list.length > limit ? (
          <button
            style={{ flexShrink: 0, color: 'var(--harmony-primary)' }}
            onClick={() => setLimit((n) => n + 12)}
          >
            Show more
          </button>
        ) : null}
        {!list?.length ? (
          <Text size='s'>
            {isError
              ? 'Could not load stations.'
              : data
                ? 'Save a station from Now Playing to find it here.'
                : 'Loading…'}
          </Text>
        ) : null}
      </div>
    </section>
  )
}
