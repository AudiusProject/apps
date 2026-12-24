import { useMemo } from 'react'

import { useUser } from '@audius/common/api'
import type { ID } from '@audius/common/models'
import { useTierAndVerifiedForUser } from '@audius/common/store'
import { StyleSheet } from 'react-native'

import type { IconSize } from '@audius/harmony-native'
import { Flex, IconVerified } from '@audius/harmony-native'
import { IconAudioBadge } from 'app/components/audio-rewards'
import { TokenIcon } from 'app/components/core'
import { env } from 'app/services/env'

type UserBadgesProps = {
  userId: ID
  badgeSize?: IconSize
  mint?: string
  hideFanClubBadge?: boolean
  /**
   * Use when the badges follow a name within a sentence, as a child of `Text`.
   * React Native rests views inside `Text` on the baseline and doesn't space
   * them from the words around them, so this does both.
   */
  inline?: boolean
}

const NON_BREAKING_SPACE = '\u00A0'

const styles = StyleSheet.create({
  inline: {
    paddingRight: 2,
    // Badges are taller than capital letters, so on the baseline they look high
    transform: [{ translateY: 2 }]
  }
})

export const UserBadges = (props: UserBadgesProps) => {
  const {
    userId,
    badgeSize = 's',
    mint,
    hideFanClubBadge,
    inline = false
  } = props

  const { data: userData } = useUser(userId, {
    select: (user) => ({
      isVerified: user?.is_verified,
      fanClubBadge: user?.fan_club_badge
    })
  })
  const { isVerified: userIsVerified, fanClubBadge: userFanClubBadge } =
    userData ?? {}
  const { tier } = useTierAndVerifiedForUser(userId)

  const displayMint = useMemo(() => {
    if (mint) return mint
    if (userFanClubBadge?.mint) return userFanClubBadge.mint
    return null
  }, [mint, userFanClubBadge?.mint])

  const shouldShowFanClubBadge =
    !!displayMint &&
    displayMint !== env.WAUDIO_MINT_ADDRESS &&
    !hideFanClubBadge
  const shouldShowAudioBadge = tier !== 'none'

  if (!userIsVerified && !shouldShowAudioBadge && !shouldShowFanClubBadge) {
    return null
  }

  const badges = (
    <Flex
      row
      gap='xs'
      alignItems='center'
      style={inline ? styles.inline : undefined}
    >
      {userIsVerified ? <IconVerified size={badgeSize} /> : null}
      {shouldShowAudioBadge ? (
        <IconAudioBadge tier={tier} size={badgeSize} />
      ) : null}
      {shouldShowFanClubBadge ? (
        <TokenIcon logoURI={userFanClubBadge?.logo_uri} size={badgeSize} />
      ) : null}
    </Flex>
  )

  if (!inline) return badges

  // The space keeps the badges on the same line as the end of the name
  return (
    <>
      {NON_BREAKING_SPACE}
      {badges}
    </>
  )
}
