import { render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

import { UserBadges } from './UserBadges'

const mockUseUser = jest.fn()
const mockUseTierAndVerifiedForUser = jest.fn()

jest.mock('@audius/common/api', () => ({
  useUser: () => mockUseUser()
}))

jest.mock('@audius/common/store', () => ({
  useTierAndVerifiedForUser: () => mockUseTierAndVerifiedForUser()
}))

jest.mock(
  '@audius/harmony-native',
  () => {
    const React = require('react')
    const { View } = require('react-native')

    return {
      Flex: ({ children }: any) => React.createElement(View, null, children),
      IconVerified: () => React.createElement(View)
    }
  },
  { virtual: true }
)

jest.mock(
  'app/components/audio-rewards',
  () => {
    const React = require('react')
    const { View } = require('react-native')

    return {
      IconAudioBadge: () => React.createElement(View, { testID: 'audio-badge' })
    }
  },
  { virtual: true }
)

jest.mock('app/components/core', () => ({ TokenIcon: () => null }), {
  virtual: true
})

jest.mock('app/services/env', () => ({ env: {} }), { virtual: true })

const renderSentence = () =>
  render(
    <Text testID='sentence'>
      Thank you for following Worker
      <UserBadges userId={1} badgeSize='xs' inline />!
    </Text>
  )

describe('UserBadges', () => {
  beforeEach(() => {
    mockUseUser.mockReturnValue({ data: { isVerified: false } })
    mockUseTierAndVerifiedForUser.mockReturnValue({ tier: 'gold' })
  })

  it('joins inline badges to the name with a non-breaking space', () => {
    renderSentence()

    expect(screen.getByTestId('audio-badge')).toBeOnTheScreen()
    expect(screen.getByTestId('sentence')).toHaveTextContent(
      'Thank you for following Worker\u00A0!',
      { normalizer: (text) => text }
    )
  })

  it('adds no space to the sentence when there are no badges', () => {
    mockUseTierAndVerifiedForUser.mockReturnValue({ tier: 'none' })
    renderSentence()

    expect(screen.queryByTestId('audio-badge')).toBeNull()
    expect(screen.getByTestId('sentence')).toHaveTextContent(
      'Thank you for following Worker!'
    )
  })
})
