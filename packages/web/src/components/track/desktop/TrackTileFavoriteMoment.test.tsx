import { afterAll, afterEach, beforeAll, describe, expect } from 'vitest'

import { artistUser } from 'test/mocks/fixtures/users'
import { mockUsers } from 'test/msw/mswMocks'
import { it, mswServer, render, screen } from 'test/test-utils'

import { FavoritePill } from './TrackTileFavoriteMoment'

const renderPill = (count: number, followedUserId?: number) => {
  mswServer.use(mockUsers([artistUser]))
  return render(
    <FavoritePill
      moment={{ trackTimestampS: 30, count, followedUserId }}
      x={100}
    />
  )
}

describe('FavoritePill', () => {
  beforeAll(() => {
    mswServer.listen()
  })

  afterEach(() => {
    mswServer.resetHandlers()
  })

  afterAll(() => {
    mswServer.close()
  })

  it('names someone the listener follows and counts the rest', async () => {
    renderPill(12, 1)
    expect(await screen.findByText('Test User')).toBeInTheDocument()
    expect(screen.getByText(/and 11 others/)).toBeInTheDocument()
  })

  it('counts people when the listener follows none of them', () => {
    renderPill(10)
    expect(screen.getByText('10 people')).toBeInTheDocument()
  })

  it('leaves one stranger to the heart alone', () => {
    renderPill(1)
    expect(screen.queryByText(/people/)).not.toBeInTheDocument()
  })
})
