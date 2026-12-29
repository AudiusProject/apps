import type { ReactNode } from 'react'

import type {
  PlaybackSource,
  Collection,
  FavoriteSource,
  ID,
  RepostSource,
  UID
} from '@audius/common/models'
import type { EnhancedCollectionTrack } from '@audius/common/store'
import type { StyleProp, ViewStyle } from 'react-native'

import type { ImageProps } from '@audius/harmony-native'

export type LineupItemVariant = 'readonly'

export enum LineupTileSource {
  DM_COLLECTION = 'DM - Collection',
  DM_TRACK = 'DM - Track',
  LINEUP_COLLECTION = 'Lineup - Collection',
  LINEUP_TRACK = 'Lineup - Track'
}

export type RenderImage = (props: ImageProps) => ReactNode

export type TrackTileProps = {
  featured?: boolean
  id: ID
  uid?: UID
  togglePlay: (args?: {
    uid?: UID
    id: ID
    source?: PlaybackSource
    collectionId?: ID
  }) => void
  onPress?: (id: ID) => void
  variant?: LineupItemVariant
  index: number
  isTrending?: boolean
  style?: StyleProp<ViewStyle>
  source?: LineupTileSource
  showArtistPick?: boolean
  favoriteSource?: FavoriteSource
  repostSource?: RepostSource
}

export type CollectionTileProps = {
  id: ID
  uid?: UID
  togglePlay: (args?: {
    uid?: UID
    id: ID
    source?: PlaybackSource
    collectionId?: ID
  }) => void
  variant?: LineupItemVariant
  index: number
  isTrending?: boolean
  style?: StyleProp<ViewStyle>
  source?: LineupTileSource
  collection?: Collection
  tracks?: EnhancedCollectionTrack[]
}
