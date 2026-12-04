import { css } from '@emotion/native'
import { BlurView } from '@react-native-community/blur'
import type { InputAccessoryViewProps } from 'react-native'
import { InputAccessoryView, Keyboard, Platform, View } from 'react-native'

import { PlainButton, useTheme } from '@audius/harmony-native'

const messages = {
  done: 'Done'
}

/**
 * iOS keyboard accessory: a small floating frosted "Done" pill rather than a
 * full-width toolbar.
 */
export const TextInputAccessoryView = (props: InputAccessoryViewProps) => {
  const { type, spacing } = useTheme()

  if (Platform.OS !== 'ios') {
    return null
  }

  const isDark = type !== 'default-light' && type !== 'classic-light'

  return (
    <InputAccessoryView {...props}>
      <View
        style={css({
          flexDirection: 'row',
          justifyContent: 'flex-end',
          paddingHorizontal: spacing.m,
          paddingBottom: spacing.s
        })}
      >
        <View
          style={css({
            borderRadius: 20,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: isDark
              ? 'rgba(255,255,255,0.16)'
              : 'rgba(255,255,255,0.9)'
          })}
        >
          <BlurView
            blurType={isDark ? 'thinMaterialDark' : 'thinMaterialLight'}
            blurAmount={20}
            pointerEvents='none'
            style={css({
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0
            })}
          />
          <PlainButton
            style={css({
              paddingHorizontal: spacing.l,
              paddingVertical: spacing.s
            })}
            onPress={Keyboard.dismiss}
          >
            {messages.done}
          </PlainButton>
        </View>
      </View>
    </InputAccessoryView>
  )
}
