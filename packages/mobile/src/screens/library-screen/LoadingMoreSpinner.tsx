import { LoadingSpinner } from '@audius/harmony-native'
import { makeStyles } from 'app/styles'

const useStyles = makeStyles(({ spacing }) => ({
  spinner: {
    alignSelf: 'center',
    marginTop: spacing(1),
    marginBottom: spacing(8)
  }
}))

export const LoadingMoreSpinner = () => {
  const styles = useStyles()
  return <LoadingSpinner style={styles.spinner} />
}
