import { useCallback } from 'react'

import { useFeedTab } from '@audius/common/api'
import { Name, type FeedTab } from '@audius/common/models'

import { make, track } from 'app/services/analytics'

export const useFeedSelection = () => {
  const [feedTab, setFeedTab] = useFeedTab()
  const commitTab = useCallback(
    (tab: FeedTab) => {
      setFeedTab(tab)
      track(make({ eventName: Name.FEED_CHANGE_VIEW, view: tab }))
    },
    [setFeedTab]
  )
  return { feedTab, commitTab }
}
