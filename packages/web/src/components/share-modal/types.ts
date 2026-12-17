import { ShareType } from '@audius/common/store'

export type ShareProps = {
  onShareToDirectMessage?: () => void
  onShareToX: () => void
  onCopyLink: () => void
  onEmbed?: () => void
  onResetLink?: () => void
  isConfirmingResetLink?: boolean
  isHiddenTrack?: boolean
  isOpen: boolean
  onClose: () => void
  onClosed: () => void
  shareType: ShareType
  isPrivate: boolean
}
