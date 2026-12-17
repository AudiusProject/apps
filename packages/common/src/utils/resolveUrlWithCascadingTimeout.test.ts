import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { isHostFailed, resetHostHealth } from './hostHealth'
import { resolveUrlWithCascadingTimeout } from './resolveUrlWithCascadingTimeout'

const a = 'https://node-a.example/tracks/cidstream/1'
const b = 'https://node-b.example/tracks/cidstream/1'
const c = 'https://node-c.example/tracks/cidstream/1'

type Responder = (signal: AbortSignal) => Promise<Response>

const respond =
  (status: number, delayMs = 0): Responder =>
  (signal) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => resolve(new Response(null, { status })),
        delayMs
      )
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('aborted', 'AbortError'))
      })
    })

const hang: Responder = (signal) =>
  new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () =>
      reject(new DOMException('aborted', 'AbortError'))
    )
  })

const mockFetch = (responders: Record<string, Responder>) => {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => {
      calls.push(url)
      return responders[url](init.signal as AbortSignal)
    })
  )
  return calls
}

describe('resolveUrlWithCascadingTimeout', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    resetHostHealth()
  })

  test('tries urls in order by default and marks a 503 host failed', async () => {
    const calls = mockFetch({ [a]: respond(503), [b]: respond(200) })
    const result = resolveUrlWithCascadingTimeout([a, b])
    await vi.runAllTimersAsync()
    expect(await result).toBe(b)
    expect(calls).toEqual([a, b])
    expect(isHostFailed(a)).toBe(true)
  })

  test('skips a host that failed recently', async () => {
    mockFetch({ [a]: respond(503), [b]: respond(200) })
    const first = resolveUrlWithCascadingTimeout([a, b])
    await vi.runAllTimersAsync()
    await first

    const calls = mockFetch({ [a]: respond(200), [b]: respond(200) })
    const second = resolveUrlWithCascadingTimeout([a, b])
    await vi.runAllTimersAsync()
    expect(await second).toBe(b)
    expect(calls).toEqual([b])
  })

  test('does not mark a host failed for a 403 or a timeout', async () => {
    mockFetch({ [a]: respond(403), [b]: hang, [c]: respond(200) })
    const result = resolveUrlWithCascadingTimeout([a, b, c])
    await vi.runAllTimersAsync()
    expect(await result).toBe(c)
    expect(isHostFailed(a)).toBe(false)
    expect(isHostFailed(b)).toBe(false)
  })

  test('in parallel, the first healthy mirror wins without waiting on a dead one', async () => {
    const calls = mockFetch({ [b]: hang, [c]: respond(200, 300) })
    const result = resolveUrlWithCascadingTimeout([a, b, c], 1, {
      parallel: true
    })
    await vi.advanceTimersByTimeAsync(300)
    expect(await result).toBe(c)
    expect(calls).toEqual([b, c])
  })

  test('in parallel, falls back to the first url when nothing answers', async () => {
    mockFetch({ [b]: respond(503), [c]: hang })
    const result = resolveUrlWithCascadingTimeout([a, b, c], 1, {
      parallel: true
    })
    await vi.runAllTimersAsync()
    expect(await result).toBe(c)
  })
})
