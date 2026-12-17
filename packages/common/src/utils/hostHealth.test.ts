import { afterEach, describe, expect, test } from 'vitest'

import {
  FAILED_HOST_TTL_MS,
  isHostFailed,
  markHostFailed,
  markHostHealthy,
  orderUrlsByHostHealth,
  resetHostHealth
} from './hostHealth'

const a = 'https://node-a.example/tracks/cidstream/1?signature=x'
const b = 'https://node-b.example/tracks/cidstream/1?signature=x'
const c = 'https://node-c.example/tracks/cidstream/1?signature=x'

describe('hostHealth', () => {
  afterEach(() => resetHostHealth())

  test('moves failed hosts to the end and keeps order otherwise', () => {
    markHostFailed('https://node-a.example/content/other.jpg', 0)
    expect(orderUrlsByHostHealth([a, b, c], 1)).toEqual([b, c, a])
  })

  test('forgets a failure after the ttl', () => {
    markHostFailed(a, 0)
    expect(isHostFailed(a, FAILED_HOST_TTL_MS - 1)).toBe(true)
    expect(isHostFailed(a, FAILED_HOST_TTL_MS)).toBe(false)
  })

  test('a healthy response clears the failure', () => {
    markHostFailed(a, 0)
    markHostHealthy(a)
    expect(orderUrlsByHostHealth([a, b], 1)).toEqual([a, b])
  })

  test('ignores urls it cannot parse', () => {
    markHostFailed('not a url', 0)
    expect(orderUrlsByHostHealth(['not a url', a], 1)).toEqual(['not a url', a])
  })
})
