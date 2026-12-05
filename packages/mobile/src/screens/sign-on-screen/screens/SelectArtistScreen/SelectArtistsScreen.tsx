import { useCallback, useState } from 'react'

import { selectArtistsPageMessages } from '@audius/common/messages'
import {
  addFollowArtists,
  signUp,
  completeFollowArtists
} from '@audius/web/src/common/store/pages/signon/actions'
import { useHeaderHeight } from '@react-navigation/elements'
import { getFollowIds, getGenres } from 'common/store/pages/signon/selectors'
import { StyleSheet, View } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'

import { Flex, Text } from '@audius/harmony-native'
import { createCollapsibleTabNavigator } from 'app/components/top-tab-bar/createCollapsibleTabNavigator'
import { useNavigation } from 'app/hooks/useNavigation'

import { Heading, PageFooter, SignOnBackdrop } from '../../components/layout'
import type { SignOnScreenParamList } from '../../types'
import { useTrackScreen } from '../../utils/useTrackScreen'

import { SelectedGenresTabBar } from './SelectedGenresTabBar'
import { TopArtistsCardList } from './TopArtistsCardList'
import { SelectArtistsPreviewContextProvider } from './selectArtistPreviewContext'

const Tab = createCollapsibleTabNavigator()

/** Step indicator + heading + description above the genre tabs. */
const ARTISTS_HEADER_HEIGHT = 168

export const SelectArtistsScreen = () => {
  const genres = useSelector((state: any) => [
    'Featured',
    ...(getGenres(state) ?? [])
  ])

  const selectedArtists = useSelector(getFollowIds)
  const dispatch = useDispatch()
  const navigation = useNavigation<SignOnScreenParamList>()
  useTrackScreen('SelectArtists')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const navHeaderHeight = useHeaderHeight()

  const renderHeader = useCallback(
    () => (
      // No surface of its own: the heading sits directly on the backdrop
      // like every other sign-up step.
      <Flex pointerEvents='none' ph='l' pt='s' pb='s' h={ARTISTS_HEADER_HEIGHT}>
        <Heading
          step={5}
          heading={selectArtistsPageMessages.header}
          description={selectArtistsPageMessages.description}
        />
      </Flex>
    ),
    []
  )

  const handleSubmit = useCallback(() => {
    setIsSubmitting(true)

    if (selectedArtists.length > 0) {
      dispatch(addFollowArtists(selectedArtists))
      dispatch(completeFollowArtists())
    }

    dispatch(signUp())
    navigation.navigate('AccountLoading')
  }, [dispatch, navigation, selectedArtists])

  return (
    <SelectArtistsPreviewContextProvider>
      <Flex flex={1} style={{ paddingTop: navHeaderHeight }}>
        <SignOnBackdrop />
        {/* Clip so the heading collapses under the tab bar instead of
            sliding up behind the transparent navigation header. */}
        <View style={styles.clip}>
          <Tab.Navigator
            renderTabBar={(props) => <SelectedGenresTabBar {...props} />}
            renderHeader={renderHeader}
            headerHeight={ARTISTS_HEADER_HEIGHT}
            snapThreshold={null}
            headerContainerStyle={{
              backgroundColor: 'transparent',
              shadowOpacity: 0,
              elevation: 0
            }}
          >
            {genres.map((genre) => (
              <Tab.Screen
                key={genre}
                name={genre}
                component={TopArtistsCardList}
              />
            ))}
          </Tab.Navigator>
        </View>
        <PageFooter
          buttonProps={{
            disabled: isSubmitting,
            isLoading: isSubmitting,
            onPress: handleSubmit
          }}
          prefix={
            <Flex direction='column' gap='m' alignItems='center'>
              <Text variant='label' size='m' color='subdued'>
                {selectArtistsPageMessages.selected}{' '}
                {selectedArtists.length || 0}
                /3
              </Text>
            </Flex>
          }
        />
      </Flex>
    </SelectArtistsPreviewContextProvider>
  )
}

const styles = StyleSheet.create({
  clip: {
    flex: 1,
    overflow: 'hidden'
  }
})
