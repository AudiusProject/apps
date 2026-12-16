import type { UserFeedItem as SdkUserFeedItem } from '@audius/sdk'

import { Comment, UserCollectionMetadata, UserTrackMetadata } from '~/models'

import { userCollectionMetadataFromSDK } from './collection'
import { commentFromSDK } from './comment'
import { userTrackMetadataFromSDK } from './track'

type UserFeedItem =
  | {
      type: 'track' | 'playlist' | 'album'
      item: UserTrackMetadata | UserCollectionMetadata
    }
  | {
      type: 'post'
      item: Comment
    }

export const userFeedItemFromSDK = (
  input: SdkUserFeedItem
): UserFeedItem | undefined => {
  if (input.type === 'post') {
    const post = commentFromSDK(input.item)
    return post ? { type: 'post', item: post } : undefined
  }
  const item =
    input.type === 'track'
      ? userTrackMetadataFromSDK(input.item)
      : userCollectionMetadataFromSDK(input.item)
  return item ? { type: input.type, item } : undefined
}
