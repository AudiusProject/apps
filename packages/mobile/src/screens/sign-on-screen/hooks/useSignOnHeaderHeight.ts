import { useHeaderHeight } from '@react-navigation/elements'
import { Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const ANDROID_APP_BAR_HEIGHT = 56

export const useSignOnHeaderHeight = () => {
  const headerHeight = useHeaderHeight()
  const { top } = useSafeAreaInsets()
  if (Platform.OS !== 'android') return headerHeight
  return Math.max(headerHeight, top + ANDROID_APP_BAR_HEIGHT)
}
