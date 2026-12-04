import { setHidePreviewHint } from '@audius/web/src/common/store/pages/signon/actions'
import { getHidePreviewHint } from '@audius/web/src/common/store/pages/signon/selectors'
import { useDispatch, useSelector } from 'react-redux'

import {
  Flex,
  IconButton,
  IconCloseAlt,
  IconPlay,
  Text,
  useTheme
} from '@audius/harmony-native'

const messages = {
  previewNotice: "Press the artist's photo to preview their music."
}

export const PreviewArtistHint = () => {
  const { spacing, color } = useTheme()
  const hidePreviewHint = useSelector(getHidePreviewHint)
  const dispatch = useDispatch()

  if (hidePreviewHint) return null

  return (
    // Subtle tinted hint rather than a saturated banner, so it reads as
    // guidance and doesn't compete with the artist cards.
    <Flex
      mh='l'
      ph='l'
      pv='m'
      mb='xl'
      gap='m'
      alignItems='center'
      justifyContent='space-between'
      direction='row'
      style={{
        borderRadius: 16,
        borderWidth: 1,
        borderColor: `${color.primary.primary}33`,
        backgroundColor: `${color.primary.primary}1A`
      }}
    >
      <IconPlay color='accent' size='m' />
      <Text variant='body' color='default' style={{ flex: 1 }}>
        {messages.previewNotice}
      </Text>
      <IconButton
        role='button'
        accessibilityLabel='Dismiss preview hint'
        icon={IconCloseAlt}
        hitSlop={spacing.l}
        color='subdued'
        size='m'
        onPress={() => dispatch(setHidePreviewHint())}
      />
    </Flex>
  )
}
