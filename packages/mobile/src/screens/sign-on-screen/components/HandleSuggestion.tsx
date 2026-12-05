import { useEffect, useRef } from 'react'

import { handleCandidatesFromEmail } from '@audius/common/utils'
import { getEmailField } from 'common/store/pages/signon/selectors'
import { useFormikContext } from 'formik'
import { useSelector } from 'react-redux'

type HandleSchema = {
  safeParseAsync: (value: { handle: string }) => Promise<{ success: boolean }>
}

type HandleSuggestionProps = {
  schema: HandleSchema
  name?: string
}

export const HandleSuggestion = ({
  schema,
  name = 'handle'
}: HandleSuggestionProps) => {
  const { value: email } = useSelector(getEmailField)
  const { values, setFieldValue } = useFormikContext<Record<string, string>>()
  const currentValue = useRef(values[name])
  currentValue.current = values[name]

  useEffect(() => {
    if (!email || currentValue.current) return
    let cancelled = false

    const suggest = async () => {
      for (const candidate of handleCandidatesFromEmail(email)) {
        if (cancelled || currentValue.current) return
        try {
          const result = await schema.safeParseAsync({ handle: candidate })
          if (result.success) {
            if (!cancelled && !currentValue.current) {
              setFieldValue(name, candidate, true)
            }
            return
          }
        } catch {
          return
        }
      }
    }

    suggest()
    return () => {
      cancelled = true
    }
  }, [email, schema])

  return null
}
