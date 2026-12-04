import { useTheme } from '@audius/harmony-native'

/**
 * Whether the harmony theme in scope is a dark one. The sign-on entry screen
 * wraps itself in a theme that follows the system color scheme, so we read the
 * harmony theme from context rather than the app-level theme setting.
 */
export const useIsDarkSignOn = () => {
  const { type } = useTheme()
  return type !== 'default-light' && type !== 'classic-light'
}
