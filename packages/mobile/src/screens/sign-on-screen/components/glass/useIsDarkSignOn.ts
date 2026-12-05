import { useTheme } from '@audius/harmony-native'

export const useIsDarkSignOn = () => {
  const { type } = useTheme()
  return type !== 'default-light' && type !== 'classic-light'
}
