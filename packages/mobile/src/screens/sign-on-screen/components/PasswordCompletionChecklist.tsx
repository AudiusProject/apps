import {
  createPasswordPageMessages,
  type CompletionChecklistType
} from '@audius/common/messages'
import { newPasswordSchema, passwordSchema } from '@audius/common/schemas'
import { useField } from 'formik'
import { useAsync } from 'react-use'

import { CompletionCheck, Flex, Text } from '@audius/harmony-native'

const messages: Record<CompletionChecklistType, string> =
  createPasswordPageMessages.completionChecklist

type ChecklistItem = { type: CompletionChecklistType; path: string }

const checklist: ChecklistItem[] = [
  { type: 'hasNumber', path: 'password' },
  { type: 'minLength', path: 'password' },
  { type: 'matches', path: 'confirmPassword' },
  { type: 'notCommon', path: 'password' }
]

type PasswordCompletionChecklistProps = {
  /**
   * Whether the form has a "confirm password" field. When false, the
   * "passwords match" check is hidden and only the password is validated.
   */
  hasConfirmField?: boolean
}

export const PasswordCompletionChecklist = ({
  hasConfirmField = true
}: PasswordCompletionChecklistProps) => {
  const [{ value: password }, passwordMeta] = useField('password')
  const [{ value: confirmPassword }, confirmMeta] = useField('confirmPassword')
  const visibleChecklist = hasConfirmField
    ? checklist
    : checklist.filter((check) => check.type !== 'matches')

  const { value: issues } = useAsync(async () => {
    try {
      const result = hasConfirmField
        ? await passwordSchema.safeParseAsync({ password, confirmPassword })
        : await newPasswordSchema.safeParseAsync({ password })
      if (result.success) {
        return null
      }
      return result.error.issues.map(
        (issue) => issue.message as CompletionChecklistType
      )
    } catch (e) {
      return null
    }
  }, [password, confirmPassword, hasConfirmField])

  return (
    <Flex gap='s' direction='column'>
      {visibleChecklist.map((check) => {
        const { type, path } = check
        const error = issues?.includes(type)
        const isTouched =
          path === 'password' ? passwordMeta.touched : confirmMeta.touched

        const status =
          !password || (!isTouched && error)
            ? 'incomplete'
            : error
              ? 'error'
              : 'complete'

        return (
          <Flex key={type} direction='row' alignItems='center' gap='m'>
            <CompletionCheck value={status} />
            <Text
              variant='body'
              strength='default'
              size='s'
              color={status === 'error' ? 'danger' : 'default'}
            >
              {messages[type]}
            </Text>
          </Flex>
        )
      })}
    </Flex>
  )
}
