import { useEffect, useReducer, useRef } from 'react'

import { signOutActions } from '@audius/common/store'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useDispatch } from 'react-redux'

import { navigationRef } from 'app/components/navigation-container/NavigationContainer'

const activePath = (state: any): string => {
  if (!state) return ''
  const route = state.routes[state.index ?? state.routes.length - 1]
  const rest = activePath(route.state)
  return rest ? `${route.name}/${rest}` : route.name
}

export const E2EOverlay = () => {
  const [, tick] = useReducer((n: number) => n + 1, 0)
  const lag = useRef(0)
  const dispatch = useDispatch()
  useEffect(() => {
    let last = Date.now()
    const id = setInterval(() => {
      const t = Date.now()
      lag.current = Math.max(lag.current * 0.9, t - last - 100)
      last = t
    }, 100)
    const slow = setInterval(tick, 500)
    const log = (globalThis as any).__E2E_LOG
    log.listeners.add(tick)
    return () => {
      clearInterval(id)
      clearInterval(slow)
      log.listeners.delete(tick)
    }
  }, [])
  const root = navigationRef.isReady() ? navigationRef.getRootState() : null
  const roots = root?.routes.map((r) => r.name).join('+')
  const lines = (globalThis as any).__E2E_LOG.lines
  const text = `path=${activePath(root)} roots=${roots} lag=${Math.round(lag.current)}\n${lines.join('\n')}`
  return (
    <>
      <View pointerEvents='none' style={styles.log}>
        <Text testID='e2e-log' accessibilityLabel={text} style={styles.text}>
          {`e2e ${lines.length}`}
        </Text>
      </View>
      <Pressable
        testID='e2e-sign-out'
        accessibilityLabel='e2e-sign-out'
        style={styles.out}
        onPress={() => {
          ;(globalThis as any).__E2E_SIGNED_IN = false
          dispatch(signOutActions.signOut())
        }}
      />
    </>
  )
}

const styles = StyleSheet.create({
  log: { position: 'absolute', top: 300, left: 0, zIndex: 9999 },
  text: { fontSize: 8, color: 'red' },
  out: {
    position: 'absolute',
    top: 330,
    left: 0,
    width: 12,
    height: 12,
    backgroundColor: 'red',
    zIndex: 9999
  }
})
