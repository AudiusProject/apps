import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { findMirrorIfPrimaryFails } from './findMirrorIfPrimaryFails'
import { resetHostHealth } from './hostHealth'

const primary = 'https://node-a.example/tracks/cidstream/1'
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
  const aborted: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => {
      const signal = init.signal as AbortSignal
      signal.addEventListener('abort', () => aborted.push(url))
      return responders[url](signal)
    })
  )
  return aborted
}

const options = { primaryTimeoutMs: 3000, mirrorTimeoutMs: 5000 }

describe('findMirrorIfPrimaryFails', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    resetHostHealth()
  })

  test('keeps the primary when it answers, and stops probing mirrors', async () => {
    const aborted = mockFetch({
      [primary]: respond(200, 1500),
      [b]: respond(200, 2000),
      [c]: hang
    })
    const result = findMirrorIfPrimaryFails([primary, b, c], options)
    await vi.advanceTimersByTimeAsync(1500)
    expect(await result).toBeNull()
    expect(aborted).toEqual(expect.arrayContaining([b, c]))
  })

  test('switches as soon as the primary returns an error and a mirror has answered', async () => {
    mockFetch({
      [primary]: respond(503, 800),
      [b]: hang,
      [c]: respond(200, 1200)
    })
    const result = findMirrorIfPrimaryFails([primary, b, c], options)
    await vi.advanceTimersByTimeAsync(1200)
    expect(await result).toBe(c)
  })

  test('switches when the primary does not answer in time', async () => {
    mockFetch({ [primary]: hang, [b]: respond(200, 1600), [c]: hang })
    const result = findMirrorIfPrimaryFails([primary, b, c], options)
    let settled = false
    result.then(() => {
      settled = true
    })
    await vi.advanceTimersByTimeAsync(2999)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await result).toBe(b)
  })

  test('returns null when the primary fails and no mirror answers', async () => {
    mockFetch({ [primary]: respond(503), [b]: respond(404), [c]: hang })
    const result = findMirrorIfPrimaryFails([primary, b, c], options)
    await vi.runAllTimersAsync()
    expect(await result).toBeNull()
  })

  test('returns null and stops probing when the caller cancels', async () => {
    const aborted = mockFetch({ [primary]: hang, [b]: hang })
    const cancel = new AbortController()
    const result = findMirrorIfPrimaryFails([primary, b], {
      ...options,
      signal: cancel.signal
    })
    cancel.abort()
    expect(await result).toBeNull()
    expect(aborted).toEqual(expect.arrayContaining([primary, b]))
  })

  test('does not probe when there is no mirror', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    expect(await findMirrorIfPrimaryFails([primary], options)).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
