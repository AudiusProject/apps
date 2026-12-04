import { StyleSheet, TextInput } from 'react-native'

const styles = StyleSheet.create({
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
