import { setHidePreviewHint } from '@audius/web/src/common/store/pages/signon/actions'
import { getHidePreviewHint } from '@audius/web/src/common/store/pages/signon/selectors'
import { Pressable, StyleSheet } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'

import {
  Flex,
  IconClose,
  IconPlay,
  Text,
  useTheme
} from '@audius/harmony-native'

import { useIsDarkSignOn } from '../../components/glass/useIsDarkSignOn'

const messages = {
  previewNotice: "Press the artist's photo to preview their music."
}

export const PreviewArtistHint = () => {
  const { spacing, color } = useTheme()
  const hidePreviewHint = useSelector(getHidePreviewHint)
  const dispatch = useDispatch()
  const isDark = useIsDarkSignOn()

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
      <IconPlay fill={color.primary.primary} size='m' />
      <Text variant='body' color='default' style={{ flex: 1 }}>
        {messages.previewNotice}
      </Text>
      {/* Filled circular close target so dismissing reads clearly in both
          themes, rather than a faint bare glyph. */}
      <Pressable
        role='button'
        accessibilityLabel='Dismiss preview hint'
        hitSlop={spacing.m}
        onPress={() => dispatch(setHidePreviewHint())}
        style={({ pressed }) => [
          styles.close,
          {
            backgroundColor: isDark
              ? 'rgba(255,255,255,0.16)'
              : `${color.primary.primary}26`,
            opacity: pressed ? 0.6 : 1
          }
        ]}
      >
        <IconClose size='s' color='default' />
      </Pressable>
    </Flex>
  )
}

const styles = StyleSheet.create({
  close: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
