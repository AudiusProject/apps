import { StyleSheet, TextInput } from 'react-native'

const styles = StyleSheet.create({
  // Kept on screen (not display: none) so the OS still finds it, but
  // invisible and untouchable.
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0
  }
})

type HiddenUsernameFieldProps = {
  value: string
}

/**
 * An invisible username field for screens that ask only for a password.
 * iOS Keychain and Android Autofill look for a username next to a new
 * password so they can save the pair; without it they skip the save prompt.
 */
export const HiddenUsernameField = ({ value }: HiddenUsernameFieldProps) => (
  <TextInput
    value={value}
    editable={false}
    textContentType='username'
    autoComplete='username'
    importantForAutofill='yes'
    accessibilityElementsHidden
    importantForAccessibility='no-hide-descendants'
    pointerEvents='none'
    style={styles.hidden}
  />
)
