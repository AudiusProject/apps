# 0037. Cross-device now playing

- Status: Accepted
- Date: 2026-12-18

## Context

Listeners move between the web app, desktop and their phone. Starting a track on one device should leave the others showing the same now playing, ready to pick up where it is, and starting playback on one device should stop it on the other. The api side is in AudiusProject/api ("per-user playback state for cross-device resume and handoff"): one `user_playback_state` row per user behind `GET`/`PUT /v1/users/:userId/playback-state`, pushed live to the user's devices as a `playback.state` event on the comms websocket.

## Decisions

- `common/store/playback/snapshot.ts` is the wire format. The server stores it as an opaque JSON object, so it is the contract between clients. `v` is bumped for incompatible changes and readers ignore versions they don't know. Anything read from the server is validated and rejected whole if malformed.
- Queues are trimmed to 50 tracks behind and 200 ahead of the current one. The shuffle permutation is only sent when the whole queue fits, so the other device can un-shuffle to the same order.
- Every device publishes on playback and queue changes (debounced 1.5 s) and every 30 s while playing. The server orders writes by arrival, last write wins, and bumps `version` per write. Clients ignore versions they have already seen, including their own writes coming back over the socket.
- A device that is not playing follows the latest snapshot from another device: it cues the same queue, track and position paused (`playback.resume`) and loads nothing until play is pressed. A device that is playing is never interrupted by a snapshot that isn't playing.
- When another device starts playing, a device that is playing pauses and follows it. A takeover arriving within 5 s of this device starting playback is ignored, so a heartbeat already in flight from the old device can't pause the new one.
- While the followed device is playing, the cued position advances with the clock from the snapshot's server time, and pressing play here starts from that estimate. A device that hasn't published for 75 s (2.5 heartbeats) is treated as stopped: the "Playing on …" label goes away and the estimate stops advancing.
- The web play bar and the mobile mini play bar show "Playing on {device}" while another device is playing. Devices name themselves from the user agent on web and desktop and from the platform on native.
- It shipped behind a `playback_state_sync` feature flag, which was dropped on Dec 19, 2026 so the feature is always on for signed-in listeners. Guest accounts on mobile neither publish nor follow.

## Consequences

- Playback position on takeover is an estimate from the last heartbeat, so it can be a second or two off.
- Two devices signed in to the same account follow each other. Someone sharing an account with another listener will see takeovers.
- There is no remote control yet: you can't pause or skip the other device from this one, only take playback over.
