import React from 'react'

import { useExploreContent, useUsers } from '@audius/common/api'
import { exploreMessages as messages } from '@audius/common/messages'

import { useTheme } from '@audius/harmony-native'
import { UserCardList } from 'app/components/user-card-list'

import { useDeferredElement } from '../../../hooks/useDeferredElement'

import { ExploreSection } from './ExploreSection'

export const LabelSpotlight = () => {
  const { spacing } = useTheme()
  const { InViewWrapper } = useDeferredElement()

  const { data: exploreContent } = useExploreContent()
  const { data: featuredLabels } = useUsers(exploreContent?.featuredLabels)

  return (
    <InViewWrapper>
      <ExploreSection title={messages.labelSpotlight}>
        <UserCardList
          horizontal
          profiles={featuredLabels}
          carouselSpacing={spacing.l}
        />
      </ExploreSection>
    </InViewWrapper>
  )
}
