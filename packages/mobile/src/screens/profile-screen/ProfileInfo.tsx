import { useEffect } from 'react'

import { useCurrentAccountUser, useUserByParams } from '@audius/common/api'
import { useIsArtist, useIsManagedAccount } from '@audius/common/hooks'
import { FollowSource, statusIsNotFinalized } from '@audius/common/models'
import {
  chatActions,
  chatSelectors,
  reachabilitySelectors
} from '@audius/common/store'
import { useDispatch, useSelector } from 'react-redux'

import { Flex, Text } from '@audius/harmony-native'
import Skeleton from 'app/components/skeleton'
import { FollowButton, FollowsYouBadge } from 'app/components/user'
import { UserLink } from 'app/components/user-link'
import { useRoute } from 'app/hooks/useRoute'

import { EditProfileButton } from './EditProfileButton'
import { MessageButton } from './MessageButton'
import { MessageLockedButton } from './MessageLockedButton'
import { ProfilePlayButton } from './ProfilePlayButton'
import { ProfileStationButton } from './ProfileStationButton'
import { SendCoinsButton } from './SendCoinsButton'
import { SubscribeButton } from './SubscribeButton'

const { useCanCreateChat, getChatPermissionsStatus } = chatSelectors
const { fetchBlockees, fetchBlockers, fetchPermissions } = chatActions

type ProfileInfoProps = {
  onFollow: () => void
}

export const ProfileInfo = (props: ProfileInfoProps) => {
  const { onFollow } = props
  const { params } = useRoute<'Profile'>()
  const { getIsReachable } = reachabilitySelectors
  const isReachable = useSelector(getIsReachable)
  const { data: accountHandle } = useCurrentAccountUser({
    select: (user) => user?.handle
  })
  const dispatch = useDispatch()

  const { data: paramsUser } = useUserByParams(params, {
    select: (user) => ({
      user_id: user.user_id,
      handle: user.handle,
      does_current_user_follow: user.does_current_user_follow
    })
  })

  const { user_id, handle, does_current_user_follow } = paramsUser ?? {}
  const profileUserId = user_id
  const { canCreateChat } = useCanCreateChat(profileUserId)
  const chatPermissionStatus = useSelector(getChatPermissionsStatus)
  const isManagedAccount = useIsManagedAccount()
  const isArtist = useIsArtist(params)

  useEffect(() => {
    dispatch(fetchBlockees())
    dispatch(fetchBlockers())
  }, [dispatch, params, profileUserId])

  useEffect(() => {
    if (profileUserId) {
      dispatch(fetchPermissions({ userIds: [profileUserId] }))
    }
  }, [dispatch, profileUserId])

  if (!user_id) {
    return null
  }

  const isOwner =
    params.handle === 'accountUser' ||
    (!!accountHandle &&
      (params.handle?.toLowerCase() === accountHandle.toLowerCase() ||
        handle === accountHandle))

  const actionButtons =
    isOwner && handle ? (
      <EditProfileButton />
    ) : (
      <>
        {!isOwner && !isManagedAccount ? (
          statusIsNotFinalized(chatPermissionStatus) ? (
            <Skeleton width={32} height={32} />
          ) : canCreateChat ? (
            <MessageButton userId={user_id} />
          ) : (
            <MessageLockedButton userId={user_id} />
          )
        ) : null}
        {!isOwner && !isManagedAccount ? <SendCoinsButton /> : null}
        {does_current_user_follow ? <SubscribeButton userId={user_id} /> : null}
        <FollowButton
          userId={user_id}
          onPress={onFollow}
          followSource={FollowSource.PROFILE_PAGE}
        />
      </>
    )

  return (
    <Flex pointerEvents='box-none' pv='s' gap='s'>
      <Flex
        direction='row'
        justifyContent='flex-end'
        gap='xs'
        pointerEvents='box-none'
      >
        {isReachable ? actionButtons : null}
      </Flex>
      <Flex
        direction='row'
        alignItems='center'
        gap='m'
        pointerEvents='box-none'
      >
        <Flex flex={1} pointerEvents='none' alignItems='flex-start' gap='2xs'>
          <UserLink
            userId={user_id}
            textVariant='title'
            size='l'
            badgeSize='m'
          />
          <Flex direction='row' gap='s'>
            <Text size='l' color='subdued'>
              @{handle}
            </Text>
            <FollowsYouBadge userId={user_id} />
          </Flex>
        </Flex>
        {isArtist ? (
          <Flex direction='row' gap='xs'>
            {isReachable ? <ProfileStationButton userId={user_id} /> : null}
            <ProfilePlayButton handle={handle} />
          </Flex>
        ) : null}
      </Flex>
    </Flex>
  )
}
