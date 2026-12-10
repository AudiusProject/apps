import { describe, expect, it } from 'vitest'

import {
  handleBaseFromEmail,
  handleCandidatesFromEmail
} from './handleSuggestions'

describe('handleBaseFromEmail', () => {
  it('uses the part before the @', () => {
    expect(handleBaseFromEmail('dj.shadow@example.com')).toBe('dj.shadow')
  })

  it('drops plus tags and characters handles do not allow', () => {
    expect(handleBaseFromEmail('lo-fi+audius@example.com')).toBe('lofi')
  })

  it('trims dots and underscores from the ends', () => {
    expect(handleBaseFromEmail('_.beats._@example.com')).toBe('beats')
  })

  it('returns null when too little is left', () => {
    expect(handleBaseFromEmail('a-@example.com')).toBeNull()
    expect(handleBaseFromEmail('')).toBeNull()
  })

  it('leaves room for a number suffix', () => {
    const base = handleBaseFromEmail(`${'x'.repeat(40)}@example.com`)
    expect(base).toHaveLength(26)
  })
})

describe('handleCandidatesFromEmail', () => {
  it('tries the plain base first, then numbered versions', () => {
    let i = 0
    const values = [0.1, 0.2, 0.5, 0.7, 0.9, 0.3]
    const candidates = handleCandidatesFromEmail('maya@example.com', {
      random: () => values[i++ % values.length]
    })
    expect(candidates[0]).toBe('maya')
    expect(candidates).toHaveLength(4)
    for (const candidate of candidates.slice(1)) {
      expect(candidate).toMatch(/^maya[1-9]\d{1,3}$/)
    }
  })

  it('returns nothing for an unusable email', () => {
    expect(handleCandidatesFromEmail('@example.com')).toEqual([])
  })
})
