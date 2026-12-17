import { ShareType } from '@audius/common/store'

const shareTypeMap: Record<ShareType, string> = {
  track: 'Track',
  profile: 'Profile',
  album: 'Album',
  playlist: 'Playlist',
  contest: 'Contest',
  weeklyRotation: 'Weekly Rotation',
  milestone: 'Milestone'
}

export const messages = {
  modalTitle: (asset: ShareType) => `Share ${shareTypeMap[asset]}`,
  directMessage: 'Direct Message',
  x: 'Share to X',
  copyLink: 'Copy Link',
  embed: 'Embed',
  resetLink: 'Reset Link',
  confirmResetLink: 'Old links will stop working. Reset?',
  resetLinkToast: 'Link reset and copied. Old links no longer work.',
  resetLinkError: 'Could not reset the link. Please try again.',
  toast: (asset: ShareType) => `Copied Link to ${shareTypeMap[asset]}`,
  trackShareText: (title: string, handle: string) =>
    `Check out ${title} by ${handle} on @audius $AUDIO`,
  contestShareText: (title: string, handle: string) =>
    `Check out ${handle}'s remix contest for ${title} on @audius $AUDIO`,
  profileShareText: (handle: string) => `Check out ${handle} on @audius $AUDIO`,
  albumShareText: (albumName: string, handle: string) =>
    `Check out ${albumName} by ${handle} @audius $AUDIO`,
  playlistShareText: (playlistName: string, handle: string) =>
    `Check out ${playlistName} by ${handle} @audius $AUDIO`,
  weeklyRotationShareText: (handle: string) =>
    `Check out ${handle}'s Weekly Rotation on @audius $AUDIO`,
  shareDescription: 'Spread the word! Share with your friends and fans!',
  hiddenTrackShareDescription:
    'Anyone with the link can listen to this hidden track. Reset the link to stop old links from working.',
  hiddenPlaylistShareDescription:
    'Spread the word! Share your playlist with friends and fans! Hidden playlists will be visible to anyone on the internet with the link.'
}
