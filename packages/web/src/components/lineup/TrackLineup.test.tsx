import { afterAll, afterEach, beforeAll, describe, expect, vi } from 'vitest'

import { testTrack } from 'test/mocks/fixtures/tracks'
import { artistUser } from 'test/mocks/fixtures/users'
import { mockEvents, mockTrackById, mockUsers } from 'test/msw/mswMocks'
import { it, mswServer, render, screen } from 'test/test-utils'

import { TrackLineup } from './TrackLineup'

vi.mock('hooks/useIsContainerNarrow', () => ({
  useIsContainerNarrow: () => false
}))

const renderLineup = (leadingElementId: number) => {
  mswServer.use(mockTrackById(testTrack), mockEvents(), mockUsers([artistUser]))
  render(
    <TrackLineup
      trackIds={[1]}
      source='PROFILE_TRACKS'
      leadingElementId={leadingElementId}
      showArtistPick
    />
  )
}

describe('TrackLineup artist pick', () => {
  beforeAll(() => {
    mswServer.listen()
  })

  afterEach(() => {
    mswServer.resetHandlers()
  })

  afterAll(() => {
    mswServer.close()
  })

  it('labels the picked track when the track owner has not picked it', async () => {
    renderLineup(1)
    expect(await screen.findByText('Test Track')).toBeInTheDocument()
    expect(await screen.findByText('Artist Pick')).toBeInTheDocument()
  })

  it('does not label another track when the picked one is not listed', async () => {
    renderLineup(2)
    expect(await screen.findByText('Test Track')).toBeInTheDocument()
    expect(screen.queryByText('Artist Pick')).not.toBeInTheDocument()
  })
})
