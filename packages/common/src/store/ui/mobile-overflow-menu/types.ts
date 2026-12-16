import { ID } from '../../../models/Identifiers'

export enum OverflowAction {
  REPOST = 'REPOST',
  UNREPOST = 'UNREPOST',
  FAVORITE = 'FAVORITE',
  UNFAVORITE = 'UNFAVORITE',
  SHARE = 'SHARE',
  ADD_TO_ALBUM = 'ADD_TO_ALBUM',
  ADD_TO_PLAYLIST = 'ADD_TO_PLAYLIST',
  REMOVE_FROM_PLAYLIST = 'REMOVE_FROM_PLAYLIST',
  EDIT_ALBUM = 'EDIT_ALBUM',
  EDIT_PLAYLIST = 'EDIT_PLAYLIST',
  DELETE_ALBUM = 'DELETE_ALBUM',
  DELETE_PLAYLIST = 'DELETE_PLAYLIST',
  PUBLISH_PLAYLIST = 'PUBLISH_PLAYLIST',
  EDIT_TRACK = 'EDIT_TRACK',
  DELETE_TRACK = 'DELETE_TRACK',
  VIEW_TRACK_PAGE = 'VIEW_TRACK_PAGE',
  VIEW_ARTIST_PAGE = 'VIEW_ARTIST_PAGE',
  VIEW_EPISODE_PAGE = 'VIEW_EPISODE_PAGE',
  VIEW_PLAYLIST_PAGE = 'VIEW_PLAYLIST_PAGE',
  VIEW_ALBUM_PAGE = 'VIEW_ALBUM_PAGE',
  FOLLOW_ARTIST = 'FOLLOW_ARTIST',
  UNFOLLOW_ARTIST = 'UNFOLLOW_ARTIST',
  FOLLOW = 'FOLLOW',
  UNFOLLOW = 'UNFOLLOW',
  MARK_AS_PLAYED = 'MARK_AS_PLAYED',
  MARK_AS_UNPLAYED = 'MARK_AS_UNPLAYED',
  RELEASE_NOW = 'RELEASE_NOW',
  PURCHASE_TRACK = 'PURCHASE_TRACK',
  SET_ARTIST_PICK = 'SET_ARTIST_PICk',
  UNSET_ARTIST_PICK = 'UNSET_ARTIST_PICK',
  VIEW_COMMENTS = 'VIEW_COMMENTS',
  HOST_REMIX_CONTEST = 'HOST_REMIX_CONTEST',
  PLAY_NEXT = 'PLAY_NEXT',
  ADD_TO_QUEUE = 'ADD_TO_QUEUE',
  PLAY_COLLECTION_NEXT = 'PLAY_COLLECTION_NEXT',
  ADD_COLLECTION_TO_QUEUE = 'ADD_COLLECTION_TO_QUEUE',
  LEAVE_TRACK_COLLABORATION = 'LEAVE_TRACK_COLLABORATION',
  FLAG_AS_AI = 'FLAG_AS_AI',
  UNFLAG_AS_AI = 'UNFLAG_AS_AI',
  APPEAL_AI_LABEL = 'APPEAL_AI_LABEL'
}

/**
 * The AI label actions for a track's overflow menu. Listeners can flag a track
 * that isn't labeled yet, or take back their flag. The artist can ask for a
 * second look at a label a reviewer confirmed (one they didn't set themselves).
 */
export const getAiLabelOverflowActions = ({
  isEnabled,
  isOwner,
  track
}: {
  isEnabled: boolean
  isOwner: boolean
  track?: {
    is_ai_generated?: boolean
    is_ai_labeled?: boolean
    has_current_user_flagged_ai?: boolean
  }
}): OverflowAction[] => {
  if (!isEnabled || !track) return []
  if (isOwner) {
    return track.is_ai_labeled && !track.is_ai_generated
      ? [OverflowAction.APPEAL_AI_LABEL]
      : []
  }
  if (track.has_current_user_flagged_ai) return [OverflowAction.UNFLAG_AS_AI]
  // Guests see it too; the menu asks them to sign in first
  return track.is_ai_labeled ? [] : [OverflowAction.FLAG_AS_AI]
}

export enum OverflowSource {
  TRACKS = 'TRACKS',
  COLLECTIONS = 'COLLECTIONS',
  PROFILE = 'PROFILE'
}

export type OpenOverflowMenuPayload = {
  source: OverflowSource
  id: ID | string
  contextPlaylistId?: ID
  overflowActions: OverflowAction[]
  overflowActionCallbacks?: OverflowActionCallbacks
}

export type OverflowActionCallbacks = {
  [key in OverflowAction]?: () => void
}

export type MobileOverflowModalState = {
  id: ID | string | null
  contextPlaylistId: ID | null
  source: OverflowSource
  overflowActions: OverflowAction[]
  overflowActionCallbacks: OverflowActionCallbacks
}
