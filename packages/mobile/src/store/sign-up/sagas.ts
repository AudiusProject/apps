import { watchOpenSignOn } from './sagas/watchOpenSignOnSaga'
import { watchSignUpSucceeded } from './sagas/watchSignUpSucceededSaga'

const sagas = () => {
  return [watchSignUpSucceeded, watchOpenSignOn]
}

export default sagas
