import { getUserQueryKey } from '@audius/common/api'
import { PopupMenuItem } from '@audius/harmony'
import { afterAll, afterEach, beforeAll, describe, expect } from 'vitest'

import { queryClient } from 'services/query-client'
import { testTrack } from 'test/mocks/fixtures/tracks'
import { artistUser, nonArtistUser } from 'test/mocks/fixtures/users'
import { mockCurrentAccount, mockTrackById } from 'test/msw/mswMocks'
import { it, mswServer, render, screen } from 'test/test-utils'

import TrackMenu from './TrackMenu'

const TRACK_ID = 1
const COLLABORATOR_ID = 2

const renderMenu = (trackOverrides = {}, artistPickTrackId?: number) => {
  mswServer.use(
    mockTrackById({ ...testTrack, ...trackOverrides }),
    mockCurrentAccount(nonArtistUser)
  )
  queryClient.setQueryData(getUserQueryKey(COLLABORATOR_ID), (user) =>
    user ? { ...user, artist_pick_track_id: artistPickTrackId ?? null } : user
  )

  render(
    <TrackMenu
      type='track'
      trackId={TRACK_ID}
      trackTitle={testTrack.title}
      trackPermalink={testTrack.permalink}
      handle={artistUser.handle}
      isOwner={false}
    >
      {(items: PopupMenuItem[]) => (
        <ul>
          {items.map((item, index) => (
            <li key={index}>{item.text}</li>
          ))}
        </ul>
      )}
    </TrackMenu>
  )
}

describe('TrackMenu artist pick', () => {
  beforeAll(() => {
    mswServer.listen()
  })

  afterEach(() => {
    mswServer.resetHandlers()
  })

  afterAll(() => {
    mswServer.close()
  })

  it('lets an accepted collaborator set the track', async () => {
    renderMenu({ collaborators: [nonArtistUser] })
    expect(await screen.findByText('Set as Artist Pick')).toBeInTheDocument()
  })

  it('lets an accepted collaborator unset the track they picked', async () => {
    renderMenu({ collaborators: [nonArtistUser] }, TRACK_ID)
    expect(await screen.findByText('Unset as Artist Pick')).toBeInTheDocument()
    expect(screen.queryByText('Set as Artist Pick')).not.toBeInTheDocument()
  })

  it('hides the option from a pending collaborator', async () => {
    renderMenu({
      album_backlink: {
        playlist_id: 1,
        playlist_name: 'Test Album',
        permalink: '/test-user/album/test-album'
      },
      pending_collaborators: [nonArtistUser]
    })
    expect(await screen.findByText('Visit Album Page')).toBeInTheDocument()
    expect(screen.queryByText('Set as Artist Pick')).not.toBeInTheDocument()
  })
})
