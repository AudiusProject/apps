import { memo, useCallback, useEffect, useState } from 'react'

import { selectGenresPageMessages } from '@audius/common/messages'
import { selectableGenres, selectGenresSchema } from '@audius/common/schemas'
import type { GENRES } from '@audius/common/utils'
import type { Genre as SDKGenre } from '@audius/sdk'
import { setField, setFinishedPhase1 } from 'common/store/pages/signon/actions'
import { Formik, useField } from 'formik'
import { View } from 'react-native'
import { useDispatch } from 'react-redux'
import { useEffectOnce } from 'react-use'
import { toFormikValidationSchema } from 'zod-formik-adapter'

import { Flex, SelectablePill } from '@audius/harmony-native'
import { useNavigation } from 'app/hooks/useNavigation'
import { make, track } from 'app/services/analytics'
import { EventNames } from 'app/types/analytics'

import { SkipButton } from '../components/SkipButton'
import { Heading, Page, PageFooter, PageScrollView } from '../components/layout'
import type { SignOnScreenParamList } from '../types'
import { useTrackScreen } from '../utils/useTrackScreen'

type Genre = (typeof GENRES)[number]
type SelectGenresValue = { genres: Genre[] }

const initialValues: SelectGenresValue = {
  genres: [] as Genre[]
}

const MemoSelectablePill = memo(
  SelectablePill,
  (prevProps, nextProps) => prevProps.isSelected === nextProps.isSelected
)

const SelectGenresFieldArray = () => {
  const [formValues, setFormValues] = useState<SelectGenresValue['genres']>(
    initialValues.genres
  )
  const [, , { setValue }] = useField('genres')

  useTrackScreen('SelectGenre')

  useEffect(() => {
    setValue(formValues)
  }, [formValues, setValue])

  const handlePress = (genreValue: Genre) => {
    setFormValues((prevValues) => {
      const newValues = [...prevValues]
      track(
        make({
          eventName: EventNames.CREATE_ACCOUNT_SELECT_GENRE,
          genre: genreValue as SDKGenre,
          selectedGenres: newValues as SDKGenre[]
        })
      )
      const valueIndex = newValues.indexOf(genreValue)
      if (valueIndex > -1) {
        newValues.splice(valueIndex, 1)
      } else {
        newValues.push(genreValue)
      }
      return newValues
    })
  }

  return (
    <View>
      <Flex gap='s' direction='row' wrap='wrap'>
        {selectableGenres.map((genre) => (
          <MemoSelectablePill
            type='checkbox'
            label={genre.label}
            onPress={() => {
              handlePress(genre.value)
            }}
            isSelected={formValues.includes(genre.value)}
            key={genre.value}
          />
        ))}
      </Flex>
    </View>
  )
}

export const SelectGenresScreen = () => {
  const dispatch = useDispatch()
  const navigation = useNavigation<SignOnScreenParamList>()

  useEffectOnce(() => {
    dispatch(setFinishedPhase1(true))
  })

  const handleSubmit = useCallback(
    (values: SelectGenresValue) => {
      const genres = values.genres
      dispatch(setField('genres', genres))
      navigation.navigate('SelectArtists')
    },
    [dispatch, navigation]
  )

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={handleSubmit}
      validateOnBlur
      validateOnChange
      validationSchema={toFormikValidationSchema(selectGenresSchema)}
    >
      <Page>
        <PageScrollView
          testID='genreScrollView'
          // Leave room for the taller footer (Continue + Skip)
          contentContainerStyle={{ paddingBottom: 200 }}
        >
          <Flex gap='2xl'>
            <Heading
              step={4}
              heading={selectGenresPageMessages.header}
              description={selectGenresPageMessages.description}
            />
            {/* Pills sit straight on the backdrop: a white card under white
                pills washed out in light mode. */}
            <SelectGenresFieldArray />
          </Flex>
        </PageScrollView>
        <PageFooter
          buttonProps={{ disabled: false }}
          postfix={<SkipButton />}
        />
      </Page>
    </Formik>
  )
}
