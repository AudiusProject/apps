import { useCallback, useMemo } from 'react'

import { useQueryContext } from '@audius/common/api'
import { pickHandlePageMessages } from '@audius/common/messages'
import { pickHandleSchema } from '@audius/common/schemas'
import { useQueryClient } from '@tanstack/react-query'
import { setValueField } from 'common/store/pages/signon/actions'
import { Formik } from 'formik'
import { useDispatch } from 'react-redux'
import { toFormikValidationSchema } from 'zod-formik-adapter'

import { Flex } from '@audius/harmony-native'
import { useNavigation } from 'app/hooks/useNavigation'

import { HandleField } from '../components/HandleField'
import { HandleSuggestion } from '../components/HandleSuggestion'
import {
  FormCard,
  Heading,
  Page,
  PageFooter,
  PageScrollView
} from '../components/layout'
import { useFastReferral } from '../hooks/useFastReferral'
import type { SignOnScreenParamList } from '../types'
import { restrictedHandles } from '../utils/restrictedHandles'
import { useTrackScreen } from '../utils/useTrackScreen'

type PickHandleValues = {
  handle: string
}

const initialValues = {
  handle: ''
}

export const PickHandleScreen = () => {
  const navigation = useNavigation<SignOnScreenParamList>()
  const dispatch = useDispatch()
  const isFastReferral = useFastReferral()
  useTrackScreen('PickHandle')

  const queryContext = useQueryContext()
  const queryClient = useQueryClient()
  const handleSchema = useMemo(
    () => pickHandleSchema({ queryContext, queryClient, restrictedHandles }),
    [queryContext, queryClient]
  )
  const validationSchema = useMemo(
    () => toFormikValidationSchema(handleSchema),
    [handleSchema]
  )

  const handleSubmit = useCallback(
    (values: PickHandleValues) => {
      const { handle } = values
      dispatch(setValueField('handle', handle))
      if (isFastReferral) {
        dispatch(setValueField('name', handle))
      }
      navigation.navigate('FinishProfile')
    },
    [dispatch, isFastReferral, navigation]
  )

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={handleSubmit}
      validationSchema={validationSchema}
      validateOnChange={false}
    >
      <Page>
        <PageScrollView>
          <Flex direction='column' gap='2xl'>
            <Heading
              step={2}
              heading={pickHandlePageMessages.title}
              description={pickHandlePageMessages.description}
            />
            <FormCard>
              <HandleField />
              <HandleSuggestion schema={handleSchema} />
            </FormCard>
          </Flex>
        </PageScrollView>
        <PageFooter />
      </Page>
    </Formik>
  )
}
