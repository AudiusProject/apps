import type { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  connectMcpClient,
  signIn,
  startTestServer,
  type FakeSdk,
  type TestServer
} from '../test/harness.js'

import { fetchRemoteFile } from './remoteFile.js'

vi.mock('./remoteFile.js', () => ({ fetchRemoteFile: vi.fn() }))

const remote = vi.mocked(fetchRemoteFile)

const textOf = (result: unknown) =>
  (result as { content: Array<{ text: string }> }).content[0]!.text

describe('tools', () => {
  let server: TestServer
  let client: Client
  let sdk: FakeSdk

  beforeEach(async () => {
    remote.mockReset()
    server = await startTestServer()
    const { tokens } = await signIn(server.baseUrl)
    ;({ client } = await connectMcpClient(server.baseUrl, tokens.access_token))
    sdk = server.sessions[0]!.sdk
  })

  afterEach(async () => {
    await client.close()
    await server.stop()
  })

  const call = (name: string, args: Record<string, unknown> = {}) =>
    client.callTool({ name, arguments: args })

  it('runs every read tool as the signed-in user', async () => {
    const reads: Array<[string, Record<string, unknown>, unknown, object]> = [
      ['search_users', { query: 'x' }, sdk.users.searchUsers, { query: 'x' }],
      [
        'search_playlists',
        { query: 'x', offset: 5 },
        sdk.playlists.searchPlaylists,
        { offset: 5 }
      ],
      [
        'search_tracks',
        { query: ' x ', genre: 'House', sort: 'recent' },
        sdk.tracks.searchTracks,
        { query: 'x', genre: ['House'], sortMethod: 'recent' }
      ],
      [
        'get_trending_tracks',
        { time: 'month' },
        sdk.tracks.getTrendingTracks,
        { time: 'month', userId: 'user0' }
      ],
      [
        'get_track',
        { track_id: 't1' },
        sdk.tracks.getTrack,
        { trackId: 't1', userId: 'user0' }
      ],
      [
        'get_track_play_count',
        { track_id: 't1' },
        sdk.tracks.getTrack,
        { trackId: 't1' }
      ],
      [
        'get_user',
        { user_id: 'u9' },
        sdk.users.getUser,
        { id: 'u9', userId: 'user0' }
      ],
      [
        'get_my_favorites',
        { limit: 50 },
        sdk.users.getUserLibraryTracks,
        { id: 'user0', userId: 'user0', type: 'favorite', limit: 50 }
      ],
      [
        'get_my_tracks',
        { sort: 'plays' },
        sdk.users.getTracksByUser,
        { id: 'user0', sort: 'plays' }
      ],
      [
        'get_my_followers',
        {},
        sdk.users.getFollowers,
        { id: 'user0', userId: 'user0' }
      ]
    ]
    for (const [name, args, fn, expected] of reads) {
      const result = await call(name, args)
      expect(result.isError, `${name}: ${textOf(result)}`).toBeFalsy()
      expect(fn).toHaveBeenCalledWith(expect.objectContaining(expected))
    }
    const stats = JSON.parse(
      textOf(await call('get_track_play_count', { track_id: 't1' }))
    )
    expect(stats.stats).toMatchObject({ id: 't1', play_count: 42 })
  })

  it('reports missing tracks, users and playlists as tool errors', async () => {
    sdk.tracks.getTrack.mockResolvedValueOnce({ data: undefined } as never)
    sdk.users.getUser.mockResolvedValueOnce({ data: undefined } as never)
    sdk.playlists.getPlaylist.mockResolvedValueOnce({ data: [] } as never)
    expect(textOf(await call('get_track', { track_id: 'zz' }))).toBe(
      'Track zz was not found'
    )
    expect(textOf(await call('get_user', { user_id: 'zz' }))).toBe(
      'User was not found'
    )
    expect(textOf(await call('get_playlist', { playlist_id: 'zz' }))).toBe(
      'Playlist zz was not found'
    )
  })

  it('creates a playlist with its tracks in order', async () => {
    const result = await call('create_playlist', {
      name: 'Road trip',
      is_private: true,
      track_ids: ['t2', 't1']
    })
    expect(JSON.parse(textOf(result))).toEqual({
      playlist_id: 'pl2',
      name: 'Road trip',
      is_private: true,
      track_count: 2
    })
    const [params] = sdk.playlists.createPlaylist.mock.calls[0] as unknown as [
      {
        userId: string
        metadata: {
          isPrivate: boolean
          playlistContents: Array<{ trackId: string }>
        }
      }
    ]
    expect(params.userId).toBe('user0')
    expect(params.metadata.isPrivate).toBe(true)
    expect(params.metadata.playlistContents.map((c) => c.trackId)).toEqual([
      't2',
      't1'
    ])
  })

  it('refuses to edit albums', async () => {
    const { data } = await sdk.playlists.getPlaylist()
    sdk.playlists.getPlaylist.mockResolvedValueOnce({
      data: [{ ...data[0], isAlbum: true }]
    } as never)
    const result = await call('add_track_to_playlist', {
      playlist_id: 'pl1',
      track_id: 't3'
    })
    expect(textOf(result)).toBe('Albums cannot be edited with this tool')
    expect(sdk.playlists.updatePlaylist).not.toHaveBeenCalled()
  })

  it('reposts as the signed-in user', async () => {
    const result = await call('repost_track', { track_id: 't1' })
    expect(JSON.parse(textOf(result))).toEqual({
      track_id: 't1',
      reposted: true
    })
    expect(sdk.tracks.repostTrack).toHaveBeenCalledWith({
      trackId: 't1',
      userId: 'user0'
    })
  })

  describe('upload_track', () => {
    const audio = {
      trackCid: 'cid-audio',
      origFileCid: 'cid-orig',
      origFilename: 'song.mp3',
      duration: 200,
      bpm: 120,
      musicalKey: 'C major'
    }

    const startWith = (value: unknown) => ({ start: async () => value })

    it('uploads audio and cover art and creates the track', async () => {
      remote.mockImplementation(async ({ url }) => ({
        buffer: Buffer.from('x'),
        name: url.endsWith('.png') ? 'cover.png' : 'song.mp3',
        type: url.endsWith('.png') ? 'image/png' : 'audio/mpeg'
      }))
      sdk.uploads.createAudioUpload.mockReturnValue(startWith(audio))
      sdk.uploads.createImageUpload.mockReturnValue(startWith('cid-cover'))

      const result = await call('upload_track', {
        audio_url: 'https://files.example/song.mp3',
        cover_art_url: 'https://files.example/cover.png',
        title: 'New song',
        genre: 'House',
        tags: ['deep', 'late night'],
        is_unlisted: true
      })
      expect(JSON.parse(textOf(result))).toEqual({
        track_id: 'new1',
        title: 'New song',
        duration_seconds: 200,
        is_unlisted: true
      })
      expect(remote).toHaveBeenCalledWith(
        expect.objectContaining({ maxBytes: 1024 })
      )
      const audioAccept = remote.mock.calls[0]![0].accept
      expect(audioAccept('audio/flac')).toBe(true)
      expect(audioAccept('text/html')).toBe(false)
      const imageAccept = remote.mock.calls[1]![0].accept
      expect(imageAccept('image/png')).toBe(true)
      expect(imageAccept('image/svg+xml')).toBe(false)

      expect(sdk.uploads.createAudioUpload).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user0' })
      )
      expect(sdk.tracks.createTrack).toHaveBeenCalledWith({
        userId: 'user0',
        metadata: expect.objectContaining({
          title: 'New song',
          genre: 'House',
          tags: 'deep,late night',
          isUnlisted: true,
          trackCid: 'cid-audio',
          origFileCid: 'cid-orig',
          duration: 200,
          coverArtSizes: 'cid-cover'
        })
      })
    })

    it('runs one upload per account at a time', async () => {
      let finish: () => void = () => {}
      remote.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = () =>
              resolve({
                buffer: Buffer.from('x'),
                name: 'a.mp3',
                type: 'audio/mpeg'
              })
          })
      )
      sdk.uploads.createAudioUpload.mockReturnValue(startWith(audio))
      const args = {
        audio_url: 'https://files.example/a.mp3',
        title: 'x',
        genre: 'House'
      }
      const first = call('upload_track', args)
      await vi.waitFor(() => expect(remote).toHaveBeenCalled())
      const second = await call('upload_track', args)
      expect(textOf(second)).toContain('Another upload for this account')
      finish()
      expect((await first).isError).toBeFalsy()
      remote.mockResolvedValue({
        buffer: Buffer.from('x'),
        name: 'a.mp3',
        type: 'audio/mpeg'
      })
      expect((await call('upload_track', args)).isError).toBeFalsy()
    })

    it('does not create a track when the download fails', async () => {
      remote.mockRejectedValue(
        new Error('File URLs must point to a public host')
      )
      const result = await call('upload_track', {
        audio_url: 'https://127.0.0.1/a.mp3',
        title: 'x',
        genre: 'House'
      })
      expect(result.isError).toBe(true)
      expect(textOf(result)).toBe('File URLs must point to a public host')
      expect(sdk.uploads.createAudioUpload).not.toHaveBeenCalled()
      expect(sdk.tracks.createTrack).not.toHaveBeenCalled()
    })

    it('does not create a track when transcoding produced nothing', async () => {
      remote.mockResolvedValue({
        buffer: Buffer.from('x'),
        name: 'a.mp3',
        type: 'audio/mpeg'
      })
      sdk.uploads.createAudioUpload.mockReturnValue(
        startWith({ ...audio, trackCid: undefined })
      )
      const result = await call('upload_track', {
        audio_url: 'https://files.example/a.mp3',
        title: 'x',
        genre: 'House'
      })
      expect(textOf(result)).toBe(
        'Audio processing did not produce a playable file'
      )
      expect(sdk.tracks.createTrack).not.toHaveBeenCalled()
    })
  })
})
