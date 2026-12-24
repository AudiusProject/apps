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

### `packages/common/src/utils/favoriteMoments.ts`

- A moment shows for four seconds and the api keeps moments at least eight seconds apart, so two never show at once.

### `packages/common/src/api/tan-query/tracks/useTrackFavoriteMoments.ts`

- `useTrackFavoriteMoments` returns no moments while disabled, even with some cached, because the caller disables it for previews, whose position doesn't match the song's.

### `packages/mobile/src/components/now-playing-drawer/WaveformScrubber.tsx`

- The waveform is drawn `RIPPLE_HEADROOM` taller than the space it takes, so a full-height bar can jump under a heart without being clipped.

### `packages/mobile/src/components/now-playing-drawer/FavoriteHeart.tsx`

- The heart's timeline runs with `ReduceMotion.Never` and checks `useReducedMotion` itself. By default Reanimated skips to the end of an animation when motion is reduced, which would leave the heart already faded out.

### `packages/mobile/src/components/now-playing-drawer/CommentBubble.tsx`

- A comment keeps the line when a favorite lands during it, and the heart and count join its end. A lone favorite by someone the listener doesn't follow gets the heart with no line, because "1 person" says nothing.

### `packages/web/src/components/track/desktop/TrackTileFavoriteMoment.tsx`

- The pill sits in the row of comment pictures, over any it covers, because the web tile has no comment line to share. A spacer before it shrinks near the end of the waveform, which keeps the pill inside without measuring its text.
- The ripple is a second set of bars drawn over the path and stretched with CSS, so the waveform itself is never redrawn while a heart shows.

### `packages/web/src/components/track/desktop/TrackTileWaveform.tsx`

- The played part is cut off with `clip-path` instead of `overflow: hidden`, which lets a bar jump above the waveform without uncovering the unplayed side.
