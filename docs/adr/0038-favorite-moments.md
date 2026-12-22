# 0038. Favorite moments

- Status: Accepted
- Date: 2026-12-22

## Context

A favorite records how far into the song the listener was, so players can pop a heart as playback passes the moments people favorited. The position goes on chain in the favorite's metadata as `track_timestamp_s`, and the api groups positions into moments (`GET /tracks/:trackId/favorites/moments`).

## Decisions

### `packages/common/src/store/playback/getFavoriteTimestamp.ts`

- `getFavoriteTimestamp` returns nothing unless the favorited track is the one in the player, because a favorite made from a lineup, a menu or a profile says nothing about a moment in the song.
- It returns nothing for a preview, whose position counts from where the preview begins and not from the start of the song.
- It returns nothing at 0 seconds, because a track that is loaded but not started sits there.

### `packages/common/src/context/appContext.ts`

- `getPlaybackPositionSeconds` is on the app context, not in Redux, because the position changes constantly and each platform reads it from its own player. It can return a promise because the mobile player answers asynchronously.

### `packages/common/src/api/tan-query/tracks/useFavoriteTrack.ts`

- `useFavoriteTrack` reads the playing track from the store when the heart is tapped. Selecting it instead would re-render every tile in a lineup on each track change.
