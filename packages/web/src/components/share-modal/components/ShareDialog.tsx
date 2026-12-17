import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalTitle,
  IconEmbed,
  IconLink,
  IconMessage,
  IconRefresh,
  IconShare,
  IconX,
  ButtonProps,
  Button,
  ModalContentText,
  useTheme
} from '@audius/harmony'

import { messages } from '../messages'
import { ShareProps } from '../types'

import styles from './ShareDialog.module.css'

type ShareActionListItemProps = ButtonProps

const ShareActionListItem = (props: ShareActionListItemProps) => {
  const { color } = useTheme()
  return (
    <li className={styles.actionListItem}>
      <Button
        variant='secondary'
        fullWidth
        css={{ color: color.secondary.secondary }}
        className={styles.actionButton}
        {...props}
      />
    </li>
  )
}

type ShareDialogProps = ShareProps

export const ShareDialog = ({
  onShareToDirectMessage,
  onShareToX,
  onCopyLink,
  onEmbed,
  onResetLink,
  isConfirmingResetLink,
  isHiddenTrack,
  isOpen,
  onClose,
  onClosed,
  shareType,
  isPrivate
}: ShareDialogProps) => {
  const shouldFocusXAction = !onShareToDirectMessage

  return (
    <Modal size='small' isOpen={isOpen} onClose={onClose} onClosed={onClosed}>
      <ModalHeader onClose={onClose}>
        <ModalTitle
          icon={<IconShare />}
          title={messages.modalTitle(shareType)}
        />
      </ModalHeader>
      <ModalContent>
        <div className={styles.modalContent}>
          <ModalContentText>
            {shareType === 'playlist' && isPrivate
              ? messages.hiddenPlaylistShareDescription
              : isHiddenTrack
                ? messages.hiddenTrackShareDescription
                : messages.shareDescription}
          </ModalContentText>
          <ul className={styles.actionList}>
            {onShareToDirectMessage ? (
              <ShareActionListItem
                data-autofocus
                iconLeft={IconMessage}
                onClick={onShareToDirectMessage}
              >
                {messages.directMessage}
              </ShareActionListItem>
            ) : null}
            <ShareActionListItem
              data-autofocus={shouldFocusXAction ? true : undefined}
              iconLeft={IconX}
              onClick={onShareToX}
            >
              {messages.x}
            </ShareActionListItem>
            <ShareActionListItem iconLeft={IconLink} onClick={onCopyLink}>
              {messages.copyLink}
            </ShareActionListItem>
            {onEmbed ? (
              <ShareActionListItem iconLeft={IconEmbed} onClick={onEmbed}>
                {messages.embed}
              </ShareActionListItem>
            ) : null}
            {onResetLink ? (
              <ShareActionListItem iconLeft={IconRefresh} onClick={onResetLink}>
                {isConfirmingResetLink
                  ? messages.confirmResetLink
                  : messages.resetLink}
              </ShareActionListItem>
            ) : null}
          </ul>
        </div>
      </ModalContent>
    </Modal>
  )
}
