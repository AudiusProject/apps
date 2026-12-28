import { FeedTab } from '@audius/common/models'
import { Pressable, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion
} from 'react-native-reanimated'

import { useContentWidth } from 'app/hooks/useContentWidth'
import {
  useGlassScrollY,
  useHeaderTopInset
} from 'app/screens/app-screen/GlassChromeContext'
import { makeStyles } from 'app/styles'

import { FeedFilterButton } from './FeedFilterButton'
import { useFeedSelection } from './useFeedSelection'

const tabLabels = {
  [FeedTab.FOR_YOU]: 'For You',
  [FeedTab.LATEST]: 'Latest'
}
const tabs = [FeedTab.FOR_YOU, FeedTab.LATEST] as const
const FILTER_WIDTH = 56
const SIDE = 16

// Reserve room for Latest's filter on both tabs, including when it is hidden.
export const getFeedControlsLayout = (
  pane: number,
  fontScale: number,
  hasMenu: boolean
) => {
  const scale = Math.max(1, Math.min(fontScale, 1.4))
  const width = Math.ceil(124 * scale) + FILTER_WIDTH
  const titleAndAvatar = 2 * SIDE + 34 + 16 + 98 * scale
  return { width, stacked: pane < titleAndAvatar + width + (hasMenu ? 36 : 0) }
}

const useStyles = makeStyles(({ palette, typography }) => ({
  controls: {
    position: 'absolute',
    right: SIDE,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center'
  },
  group: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.neutralLight8,
    borderRadius: 22,
    paddingHorizontal: 2
  },
  target: { flex: 1, height: 44, justifyContent: 'center' },
  segment: {
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18
  },
  selected: { backgroundColor: palette.neutral },
  label: {
    fontFamily: typography.fontByWeight.bold,
    fontSize: 13,
    color: palette.neutral
  },
  selectedLabel: { color: palette.white },
  filter: { width: FILTER_WIDTH, alignItems: 'flex-start' }
}))

export const FeedTabs = ({
  width,
  stacked
}: ReturnType<typeof getFeedControlsLayout>) => {
  const styles = useStyles()
  const { feedTab, commitTab } = useFeedSelection()
  const latest = feedTab === FeedTab.LATEST
  const pane = useContentWidth()
  const top = useHeaderTopInset()
  const scrollY = useGlassScrollY()
  const reduced = useReducedMotion()
  const visibleWidth = width - (latest ? 0 : FILTER_WIDTH)
  const start = stacked ? 58 : 7
  const motion = useAnimatedStyle(() => {
    const y = scrollY.value
    // Let the title clear the controls before sliding them towards center.
    const progress = Math.max(0, Math.min(1, (y - 28) / (stacked ? 72 : 28)))
    return {
      transform: [
        {
          translateX: reduced
            ? 0
            : progress * (SIDE - (pane - visibleWidth) / 2)
        },
        {
          translateY:
            -Math.min(y, 0) -
            (start - 4) * Math.max(0, Math.min(1, y / (stacked ? 64 : 56)))
        }
      ]
    }
  })
  return (
    <Animated.View
      style={[
        styles.controls,
        { top: top + start, width: visibleWidth },
        motion
      ]}
    >
      {latest ? (
        <View style={styles.filter}>
          <FeedFilterButton size='small' />
        </View>
      ) : null}
      <View style={styles.group} accessibilityRole='radiogroup'>
        {tabs.map((tab) => {
          const selected = feedTab === tab
          return (
            <Pressable
              key={tab}
              accessibilityRole='radio'
              accessibilityState={{ checked: selected }}
              accessibilityLabel={tabLabels[tab]}
              style={styles.target}
              onPress={() => {
                if (!selected) commitTab(tab)
              }}
            >
              <View style={[styles.segment, selected && styles.selected]}>
                <Text
                  allowFontScaling
                  maxFontSizeMultiplier={1.4}
                  style={[styles.label, selected && styles.selectedLabel]}
                >
                  {tabLabels[tab]}
                </Text>
              </View>
            </Pressable>
          )
        })}
      </View>
    </Animated.View>
  )
}
