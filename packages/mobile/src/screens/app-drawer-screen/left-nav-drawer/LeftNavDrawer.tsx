import { useHasAccount } from '@audius/common/api'
import type { DrawerContentComponentProps } from '@react-navigation/drawer'
import { ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  Flex,
  IconAudiusLogoHorizontalNew,
  useTheme
} from '@audius/harmony-native'

import { AppDrawerContextProvider } from '../AppDrawerContext'

import { AccountDetails } from './AccountDetails'
import { VanityMetrics } from './VanityMetrics'
import {
  ProfileNavItem,
  ContestsNavItem,
  MessagesNavItem,
  WalletNavItem,
  FanClubsNavItem,
  RewardsNavItem,
  UploadNavItem,
  SettingsNavItem,
  FeatureFlagsNavItem
} from './nav-items'

type AccountDrawerProps = DrawerContentComponentProps & {
  gesturesDisabled: boolean
  setGesturesDisabled: (disabled: boolean) => void
  setIsAtStackRoot: (isAtStackRoot: boolean) => void
}

export const LeftNavDrawer = (props: AccountDrawerProps) => {
  const { navigation: drawerHelpers, ...other } = props
  const hasAccount = useHasAccount()
  if (!hasAccount) return null

  return (
    <AppDrawerContextProvider drawerHelpers={drawerHelpers} {...other}>
      <WrappedLeftNavDrawer />
    </AppDrawerContextProvider>
  )
}

const WrappedLeftNavDrawer = () => {
  const { spacing } = useTheme()
  const insets = useSafeAreaInsets()

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: 'space-between',
        gap: spacing.xl,
        paddingTop: Math.max(insets.top, spacing.l) + spacing.xs,
        paddingBottom: Math.max(insets.bottom, spacing.l) + spacing.l
      }}
    >
      <Flex>
        <AccountDetails />
        <VanityMetrics />
        <ProfileNavItem />
        <ContestsNavItem />
        <MessagesNavItem />
        <WalletNavItem />
        <FanClubsNavItem />
        <RewardsNavItem />
        <UploadNavItem />
        <SettingsNavItem />
        <FeatureFlagsNavItem />
      </Flex>
      <Flex ph='xl'>
        <IconAudiusLogoHorizontalNew
          color='subdued'
          height={spacing.unit6}
          width={spacing['5xl']}
        />
      </Flex>
    </ScrollView>
  )
}
