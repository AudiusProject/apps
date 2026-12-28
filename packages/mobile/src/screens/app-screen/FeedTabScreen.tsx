import { useWindowDimensions } from 'react-native'

import { useContentWidth } from 'app/hooks/useContentWidth'
import { FeedScreen } from 'app/screens/feed-screen'
import {
  FeedTabs,
  getFeedControlsLayout
} from 'app/screens/feed-screen/FeedTabs'

import { useLeftNavPin } from '../app-drawer-screen'

import type { AppTabScreenParamList } from './AppTabScreen'
import { MobileRootHeader } from './MobileRootHeader'
import { createAppTabScreenStack } from './createAppTabScreenStack'

export type FeedTabScreenParamList = AppTabScreenParamList & {
  Feed: undefined
}

const FeedHeader = () => {
  const width = useContentWidth()
  const { fontScale } = useWindowDimensions()
  const { canPin, isPinned } = useLeftNavPin()
  const layout = getFeedControlsLayout(width, fontScale, canPin && !isPinned)
  return (
    <MobileRootHeader
      title='Your Feed'
      showDivider={false}
      pinnedControls={{ ...layout, content: <FeedTabs {...layout} /> }}
    />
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
