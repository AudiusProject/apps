import React from 'react'
import { StyleSheet, View } from 'react-native'
import PagerView from 'react-native-pager-view'
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withTiming,
  useFrameCallback
} from 'react-native-reanimated'
import { runOnUISync, scheduleOnRN } from 'react-native-worklets'

import { Context, TabNameContext } from './Context'
import { Lazy } from './Lazy'
import { MaterialTabBar, TABBAR_HEIGHT } from './MaterialTabBar'
import { Tab } from './Tab'
import { IS_IOS, ONE_FRAME_MS, scrollToImpl } from './helpers'
import {
  useAnimatedDynamicRefs,
  useContainerRef,
  usePageScrollHandler,
  useTabProps,
  useLayoutHeight
} from './hooks'
import {
  CollapsibleProps,
  CollapsibleRef,
  ContainerRef,
  ContextType,
  IndexChangeEventData,
  TabName
} from './types'
import { useContentWidth } from 'app/hooks/useContentWidth'

const AnimatedPagerView = Animated.createAnimatedComponent(PagerView)

export const Container = React.memo(
  React.forwardRef<CollapsibleRef, CollapsibleProps>(
    (
      {
        initialTabName,
        headerHeight: initialHeaderHeight,
        minHeaderHeight = 0,
        tabBarHeight: initialTabBarHeight = TABBAR_HEIGHT,
        revealHeaderOnScroll = false,
        snapThreshold,
        children,
        renderHeader,
        renderTabBar = (props) => <MaterialTabBar {...props} />,
        headerContainerStyle,
        cancelTranslation,
        containerStyle,
        lazy,
        cancelLazyFadeIn,
        pagerProps,
        onIndexChange,
        onTabChange,
        width: customWidth,
        allowHeaderOverscroll
      },
      ref
    ) => {
      const containerRef = useContainerRef()

      const [tabProps, tabNamesArray] = useTabProps(children, Tab)

      const [refMap, setRef] = useAnimatedDynamicRefs()

      const windowWidth = useContentWidth()
      const width = customWidth ?? windowWidth

      const [containerHeight, getContainerLayoutHeight] = useLayoutHeight()

      const [tabBarHeight, getTabBarHeight] =
        useLayoutHeight(initialTabBarHeight)

      const [headerHeight, getHeaderHeight] = useLayoutHeight(
        !renderHeader ? 0 : initialHeaderHeight
      )
      const initialIndex = React.useMemo(
        () =>
          initialTabName
            ? tabNamesArray.findIndex((n) => n === initialTabName)
            : 0,
        [initialTabName, tabNamesArray]
      )

      const contentInset = React.useMemo(() => {
        if (allowHeaderOverscroll) return 0

        return IS_IOS ? (headerHeight || 0) + (tabBarHeight || 0) : 0
      }, [headerHeight, tabBarHeight, allowHeaderOverscroll])

      const snappingTo: ContextType['snappingTo'] = useSharedValue(0)
      const offset: ContextType['offset'] = useSharedValue(0)
      const accScrollY: ContextType['accScrollY'] = useSharedValue(0)
      const oldAccScrollY: ContextType['oldAccScrollY'] = useSharedValue(0)
      const accDiffClamp: ContextType['accDiffClamp'] = useSharedValue(0)
      const scrollYCurrent: ContextType['scrollYCurrent'] = useSharedValue(0)
      const scrollY: ContextType['scrollY'] = useSharedValue(
        Object.fromEntries(tabNamesArray.map((n) => [n, 0]))
      )

      const contentHeights: ContextType['contentHeights'] = useSharedValue(
        tabNamesArray.map(() => 0)
      )

      const tabNames: ContextType['tabNames'] = useDerivedValue<TabName[]>(
        () => tabNamesArray,
        [tabNamesArray]
      )
      const index: ContextType['index'] = useSharedValue(initialIndex)

      const focusedTab: ContextType['focusedTab'] =
        useDerivedValue<TabName>(() => {
          return tabNames.value[index.value]
        }, [tabNames])
      const calculateNextOffset = useSharedValue(initialIndex)
      const headerScrollDistance: ContextType['headerScrollDistance'] =
        useDerivedValue(() => {
          return headerHeight !== undefined ? headerHeight - minHeaderHeight : 0
        }, [headerHeight, minHeaderHeight])

      const indexDecimal: ContextType['indexDecimal'] =
        useSharedValue(initialIndex)

      const afterRender = useSharedValue(0)
      React.useEffect(() => {
        afterRender.value = withDelay(
          ONE_FRAME_MS * 5,
          withTiming(1, { duration: 0 })
        )
      }, [afterRender, tabNamesArray])

      const resyncTabScroll = () => {
        'worklet'
        for (const name of tabNamesArray) {
          scrollToImpl(
            refMap[name],
            0,
            scrollYCurrent.value - contentInset,
            false
          )
        }
      }

      useAnimatedReaction(
        () => {
          return afterRender.value === 1
        },
        (trigger) => {
          if (trigger) {
            afterRender.value = 0
            resyncTabScroll()
          }
        },
        [tabNamesArray, refMap, afterRender, contentInset]
      )

      useAnimatedReaction(
        () => {
          const nextIndex = Math.round(indexDecimal.value)
          return nextIndex
        },
        (nextIndex) => {
          if (nextIndex !== null && nextIndex !== index.value) {
            calculateNextOffset.value = nextIndex
          }
        },
        []
      )

      const propagateTabChange = React.useCallback(
        (change: IndexChangeEventData<TabName>) => {
          onTabChange?.(change)
          onIndexChange?.(change.index)
        },
        [onIndexChange, onTabChange]
      )

      const syncCurrentTabScrollPosition = () => {
        'worklet'

        const name = tabNamesArray[index.value]
        scrollToImpl(
          refMap[name],
          0,
          scrollYCurrent.value - contentInset,
          false
        )
      }

      const toggleSyncScrollFrame = (toggle: boolean) =>
        syncScrollFrame.setActive(toggle)
      const syncScrollFrame = useFrameCallback(({ timeSinceFirstFrame }) => {
        syncCurrentTabScrollPosition()
        const timeToSync = IS_IOS ? 1500 : 300
        if (timeSinceFirstFrame > timeToSync) {
          scheduleOnRN(toggleSyncScrollFrame, false)
        }
      }, false)

      useAnimatedReaction(
        () => {
          return calculateNextOffset.value
        },
        (i) => {
          if (i !== index.value) {
            offset.value =
              scrollY.value[tabNames.value[index.value]] -
              scrollY.value[tabNames.value[i]] +
              offset.value
            scheduleOnRN(propagateTabChange, {
              prevIndex: index.value,
              index: i,
              prevTabName: tabNames.value[index.value],
              tabName: tabNames.value[i]
            })
            index.value = i
            if (
              typeof scrollY.value[tabNames.value[index.value]] === 'number'
            ) {
              scrollYCurrent.value =
                scrollY.value[tabNames.value[index.value]] || 0
            }
            scheduleOnRN(toggleSyncScrollFrame, true)
          }
        },
        []
      )

      useAnimatedReaction(
        () => headerHeight,
        (_current, prev) => {
          if (prev === undefined) {
            resyncTabScroll()
          }
        }
      )

      const headerTranslateY = useDerivedValue(() => {
        return revealHeaderOnScroll
          ? -accDiffClamp.value
          : -Math.min(scrollYCurrent.value, headerScrollDistance.value)
      }, [revealHeaderOnScroll])

      const stylez = useAnimatedStyle(() => {
        return {
          transform: [
            {
              translateY: headerTranslateY.value
            }
          ]
        }
      }, [revealHeaderOnScroll])

      const onTabPress = React.useCallback(
        (name: TabName) => {
          const i = tabNames.value.findIndex((n) => n === name)

          if (name === focusedTab.value) {
            const ref = refMap[name]
            runOnUISync(
              scrollToImpl,
              ref,
              0,
              headerScrollDistance.value - contentInset,
              true
            )
          } else {
            containerRef.current?.setPage(i)
          }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [containerRef, refMap, contentInset]
      )

      useAnimatedReaction(
        () => tabNamesArray.length,
        (tabLength) => {
          if (index.value >= tabLength) {
            scheduleOnRN(onTabPress, tabNamesArray[tabLength - 1])
          }
        }
      )

      const pageScrollHandler = usePageScrollHandler({
        onPageScroll: (e) => {
          'worklet'
          indexDecimal.value = e.position + e.offset
        }
      })

      React.useImperativeHandle(
        ref,
        () => ({
          setIndex: (index) => {
            const name = tabNames.value[index]
            onTabPress(name)
            return true
          },
          jumpToTab: (name) => {
            onTabPress(name)
            return true
          },
          getFocusedTab: () => {
            return tabNames.value[index.value]
          },
          getCurrentIndex: () => {
            return index.value
          }
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [onTabPress]
      )

      return (
        <Context.Provider
          value={{
            contentInset,
            tabBarHeight,
            headerHeight,
            refMap,
            tabNames,
            index,
            snapThreshold,
            revealHeaderOnScroll,
            focusedTab,
            accDiffClamp,
            indexDecimal,
            containerHeight,
            minHeaderHeight,
            scrollYCurrent,
            scrollY,
            setRef,
            headerScrollDistance,
            accScrollY,
            oldAccScrollY,
            offset,
            snappingTo,
            contentHeights,
            headerTranslateY,
            width,
            jumpToTab: onTabPress,
            allowHeaderOverscroll
          }}
        >
          <Animated.View
            style={[styles.container, { width }, containerStyle]}
            onLayout={getContainerLayoutHeight}
            pointerEvents='box-none'
          >
            <Animated.View
              pointerEvents='box-none'
              style={[
                styles.topContainer,
                headerContainerStyle,
                !cancelTranslation && stylez
              ]}
            >
              <View
                style={[styles.container, styles.headerContainer]}
                onLayout={getHeaderHeight}
                pointerEvents='box-none'
              >
                {renderHeader &&
                  renderHeader({
                    containerRef: containerRef as React.RefObject<ContainerRef>,
                    index,
                    tabNames: tabNamesArray,
                    focusedTab,
                    indexDecimal,
                    onTabPress,
                    tabProps
                  })}
              </View>
              <View
                style={[styles.container, styles.tabBarContainer]}
                onLayout={getTabBarHeight}
                pointerEvents='box-none'
              >
                {renderTabBar &&
                  renderTabBar({
                    containerRef: containerRef as React.RefObject<ContainerRef>,
                    index,
                    tabNames: tabNamesArray,
                    focusedTab,
                    indexDecimal,
                    width,
                    onTabPress,
                    tabProps
                  })}
              </View>
            </Animated.View>

            <AnimatedPagerView
              ref={containerRef}
              onPageScroll={pageScrollHandler}
              initialPage={initialIndex}
              {...pagerProps}
              style={[pagerProps?.style, StyleSheet.absoluteFill]}
            >
              {tabNamesArray.map((tabName, i) => {
                return (
                  <View key={i} style={styles.pageContainer}>
                    <TabNameContext.Provider value={tabName}>
                      <Lazy
                        startMounted={lazy ? undefined : true}
                        cancelLazyFadeIn={!lazy ? true : !!cancelLazyFadeIn}
                        key={tabName}
                      >
                        {
                          React.Children.toArray(children)[
                            i
                          ] as React.ReactElement
                        }
                      </Lazy>
                    </TabNameContext.Provider>
                  </View>
                )
              })}
            </AnimatedPagerView>
          </Animated.View>
        </Context.Provider>
      )
    }
  )
)

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  pageContainer: {
    height: '100%',
    width: '100%'
  },
  topContainer: {
    position: 'absolute',
    zIndex: 100,
    width: '100%',
    backgroundColor: 'white',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowOpacity: 0.23,
    shadowRadius: 2.62,
    elevation: 4
  },
  tabBarContainer: {
    zIndex: 1
  },
  headerContainer: {
    zIndex: 2
  }
})
