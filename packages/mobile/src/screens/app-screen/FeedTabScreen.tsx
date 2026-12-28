import { useFeedTab } from '@audius/common/api'
import { FeedTab } from '@audius/common/models'

import { FeedScreen } from 'app/screens/feed-screen'
import { FeedFilterButton } from 'app/screens/feed-screen/FeedFilterButton'

import type { AppTabScreenParamList } from './AppTabScreen'
import { MobileRootHeader } from './MobileRootHeader'
import { createAppTabScreenStack } from './createAppTabScreenStack'

export type FeedTabScreenParamList = AppTabScreenParamList & {
  Feed: undefined
}

const FeedHeader = () => {
  const [feedTab] = useFeedTab()
  return (
    <MobileRootHeader title='Your Feed' showDivider={false} hasSubHeader>
      {feedTab === FeedTab.FOR_YOU ? null : <FeedFilterButton />}
    </MobileRootHeader>
  )
}

// Register the final header up front so the native stack never lays out its default bar.
export const FeedTabScreen = createAppTabScreenStack<FeedTabScreenParamList>(
  (Stack) => (
    <Stack.Screen
      name='Feed'
      component={FeedScreen}
      options={{
        header: () => <FeedHeader />,
        headerShown: true,
        headerTransparent: true
      }}
    />
  )
)
