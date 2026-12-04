import { useEffect, useRef } from 'react'

import { handleCandidatesFromEmail } from '@audius/common/utils'
import { getEmailField } from 'common/store/pages/signon/selectors'
import { useFormikContext } from 'formik'
import { useSelector } from 'react-redux'

type HandleSchema = {
  safeParseAsync: (value: { handle: string }) => Promise<{ success: boolean }>
}

type HandleSuggestionProps = {
  /** The same schema the form validates with (format, restricted, taken). */
  schema: HandleSchema
  name?: string
}

/**
 * Pre-fills the handle field with an available handle based on the sign-up
 * email, so most people can tap Continue. Tries the plain email name first,
 * then a few numbered versions, and stops at the first one the handle schema
 * accepts. Does nothing once the person has typed in the field.
 */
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
          // Network trouble: leave the field empty for the person to fill.
          return
        }
      }
    }

    suggest()
    return () => {
      cancelled = true
    }
    // Run once per email; typing in the field stops it via currentValue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, schema])

  return null
}
