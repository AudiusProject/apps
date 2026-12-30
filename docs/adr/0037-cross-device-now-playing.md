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

## Device controls (protocol v1)

The snapshot and SDK playback.state event remain authoritative. Each running
player has its own device ID so two tabs cannot execute the same command. A web
tab keeps its ID across a reload and the native app keeps it across launches, so
a player never mistakes its own last snapshot for another device's.
New clients pass expected_version on snapshot writes. A conflict leaves the
newer row intact, and the client then reads it. A device that just started
playing retries on top of the newer version, because the listener's latest
action wins. A device that owned the snapshot yields only to another device
that is playing. Clients without that field retain arrival-order writes.

Signed-in players register with PUT /v1/users/:userId/playback-control using
the same wallet authentication and write scope. The server keeps one bounded
mailbox per account. It expires devices after 15 seconds, commands after 10
seconds and request IDs after a minute, pruning on access. Polls run every
6.5 seconds alone and 3 seconds with peers. A device that is alone with nothing
playing polls every 30 seconds instead, when it holds a websocket and the API
says it wakes devices. The API pushes the current snapshot when a device arrives
and when a command or receipt changes, and any push makes a player poll at once.
Without the push such a device can take 30 seconds to notice another one.
A command names the owner's device and exact snapshot version. Only the owner executes an allowlisted operation
and returns a receipt. A brief network failure retries with the same ID.
A completed transport receipt means the owner handled the operation. The next
snapshot determines displayed playback state.

For a transfer the owner pauses, reads the final audio position and supplies
the full v1 queue with its receipt. The API changes the snapshot owner and
publishes the paused snapshot in one transaction. If the source was playing, its
receipt requests a single start on the named destination. A continuously
connected foreground player checks the cue version and attempts playback.
It acknowledges success after the audio engine confirms playback. Denial,
timeout or an unavailable player leaves the destination cued for a local Play
gesture. A paused source, ordinary snapshot or reconnect never requests play. Oversized queues are blocked instead of truncated.
Station seeds remain encoded in each station track's source. Normal heartbeats
retain the existing window and include the effective audio speed.

### Rollout

Apply API migration 0253, deploy the compatible API to every instance, then
stage web and native clients. Monitor signed request rate, primary database
write load, 409s, stale commands and time to acknowledge before widening.
Missing control endpoints leave snapshot following available. Roll back
clients first. The additional table can remain unused. This change uses
existing TrackPlayer calls and JS components. Verify OTA runtime compatibility
and test suspended playback, audio focus and fold transitions on hardware
before shipping. Legacy clients can still start local playback independently.

### Station compatibility

A station source carries numeric seed track IDs and one trailing typed seed,
for example `STATION_TRACKS:7,artist:42`. Legacy refill clients discard
non-numeric tokens. The typed seed identifies the original station even
when only one artist track was eligible. Listener additions inherit the
source so clearing earlier tracks or trimming the snapshot keeps the seed.
A station restart resolves recommendations again. No generated queue is
written into the station library. Migration 0254 adds private, bounded
recent and saved lists. The client waits for a valid library read before
offering authenticated saves or writing history.
