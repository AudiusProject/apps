import { useHasAccount } from '@audius/common/api'
import type { DrawerContentComponentProps } from '@react-navigation/drawer'
import { ScrollView, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  Flex,
  IconAudiusLogoHorizontalNew,
  IconButton,
  IconIndent,
  useTheme
} from '@audius/harmony-native'

import { AppDrawerContextProvider } from '../AppDrawerContext'
import { useLeftNavPin } from '../LeftNavPinContext'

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

const messages = {
  hideLeftNav: 'Hide menu'
}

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
  const { isPinned, togglePinned } = useLeftNavPin()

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
        {isPinned ? (
          <Flex direction='row' justifyContent='flex-end' ph='l' pb='s'>
            <IconButton
              icon={IconIndent}
              color='subdued'
              size='m'
              onPress={togglePinned}
              accessibilityLabel={messages.hideLeftNav}
              iconStyle={styles.flipped}
            />
          </Flex>
        ) : null}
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

const styles = StyleSheet.create({
  flipped: {
    transform: [{ scaleX: -1 }]
  }
})
