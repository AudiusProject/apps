# 0036. AI-generated track labels and crowd flagging

- Status: Accepted
- Date: 2026-12-17

## Context

Audius needs a way to mark AI-made tracks. Detection software was ruled out on Dec 15, 2026 in favor of crowd flagging plus human review. AI tracks stay up and playable; they get a label and stay out of the places where Audius promotes music. The api side is in AudiusProject/api ("AI track flags, review queue and trending exclusion") and the indexer side in OpenAudio/go-openaudio ("index tracks.is_ai_generated").

## Decisions

- Artists mark a track as AI-Generated in the Advanced section at upload or edit. The flag is track metadata (`is_ai_generated`), indexed like `feedback_requested`.
- Any signed-in listener who doesn't own the track can flag it once, and can take the flag back. Guests are asked to sign in first.
- Only flags from established accounts count toward review: accounts at least 30 days old, not deactivated, with a non-negative bot score. This is the same test the trending bot filter uses, so fresh or farmed accounts can't label a track.
- Three counted flags put a track in the review queue. A dismissed track re-enters the queue only after three new counted flags.
- `is_ai_labeled` is true when the artist marked the track or a reviewer confirmed it. Clients show the AI-Generated label from this field only.
- Marked, pending and confirmed tracks are left out of week and month trending. Every reader of those rows (trending, underground, rewards, genre notifications, For You, Weekly Rotation) inherits the exclusion. All-time trending and related tracks are not filtered.
- Editorial rule: no reposts, playlist spots, contests or features for labeled tracks. The label is what editors check.
- The artist can ask for a second look at a label a reviewer confirmed (not one they set). The label stays until a reviewer decides again.
- Reviewers work in the AI Review page of the admin control panel (AudiusProject/admin-control-panel), signed in with their Audius Google account. It shows the queue and weekly counts (flags, queued, confirmed, overturned) and records the reviewer's email with each decision.
- The toggle, label and menu items are always on. They shipped behind an `ai_track_labels` feature flag, which was dropped on Dec 17, 2026 to make the feature permanent.

## Consequences

- The thresholds are a first guess and can change in the api without a client release.
- A coordinated group of established accounts can still push a track into review, but a person decides before any label appears.
