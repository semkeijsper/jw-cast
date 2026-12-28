# Cast state comes from the receiver

Decided 2026-12-21.

## Choice

`useCast` keeps no picture of the cast session of its own. On every SDK event it recomputes `playback.cast` from the session's media, and the video's identity travels in the media's `customData`.

## Why

State kept beside the SDK (connecting flags, a pending video, a persisted session key) has to be kept in step with it by hand, and the SDK's events differ per browser: whether a new session is `SESSION_STARTED` or `SESSION_RESUMED` depends on what the browser sent before it. Each mirrored value is a place where the app and the receiver can disagree, and such a disagreement cannot be reproduced without hardware.

## What it rules out

- Branching on a specific session state event.
- Storing which video is cast anywhere but on the receiver.

`loading` (a load is in flight) and the stored id of the last session (read only when there is no session) are the two exceptions, each explained in `CLAUDE.md` → Chromecast.

## Evidence

`docs/chromecast.md`.
