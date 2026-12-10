import { Action } from '@reduxjs/toolkit'

import { ID } from '~/models/Identifiers'

import { createModal } from '../createModal'

export enum InboxUnavailableReason {
  SENDER_NOT_ELIGIBLE = 'sender_not_eligible'
}

export type InboxUnavailableModalState = {
  userId?: ID
  reason?: InboxUnavailableReason
  presetMessage?: string
  onCancelAction?: Action
  onSuccessAction?: Action
}

const inboxUnavailableModal = createModal<InboxUnavailableModalState>({
  initialState: {
    isOpen: false
  },
  reducerPath: 'InboxUnavailableModal',
  sliceSelector: (state) => state.ui.modals
})

export const {
  hook: useInboxUnavailableModal,
  actions: inboxUnavailableModalActions,
  reducer: inboxUnavailableModalReducer
} = inboxUnavailableModal
