# Chromecast: what the SDK really does

What `app/features/cast/useCast.ts` is built on, the evidence for it, and what is unproven. Google's documentation is vague on all of this. Check a new assumption against the scripts below, and not against a fake.

## Design

- **`sync()` runs on every event of the SDK and makes `playback.cast` anew.** What plays comes from the media session. Position, pause and volume come from the `RemotePlayer`, which has what we asked for before the TV confirms it. The one state of our own is `loading`, from the request until the TV reports the video.
- **What we need back travels along in `customData`**: the key of the video, the quality, and whether subtitles are on. So a reload, a second tab and a later visit know what plays.
- **Never branch on which event a session starts with**, and wait for that event and not for the promise of the SDK.
- **Nothing changes here until there is a session**, so closing the device picker is harmless.
- **A connected TV is where videos play.** A session that turns up while a video plays here, such as a rejoin, leaves that video alone until it is paused.
- **There is no button to reconnect**, because the picker restarts a TV that is playing. A rejoin goes by the stored id of the session: on load, 3 seconds later, and when the page becomes visible again.

## Where to look

| Script | What it is |
|---|---|
| `https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1` | The loader, which picks the other two |
| `https://www.gstatic.com/cast/sdk/libs/sender/1.0/cast_framework.js` | `cast.framework.*`: `CastContext`, `CastSession`, `RemotePlayer` |
| `https://www.gstatic.com/eureka/clank/<version>/cast_sender.js` | `chrome.cast.*`, on top of the browser's Presentation API. The loader tries the version of Chrome, then the one before it, then the file without a version |

They are minified, and their short names change with each release. Format them with esbuild to read them. The browser's side is in Chromium: `components/media_router/` (`cast_internal_message_util.cc`, `cast_session_client_impl.cc`, `cast_activity_manager.cc`), and for Android the Java files in `browser/android/java/.../caf/`.

What follows was read on 2026-12-28, in the scripts for Chrome 130 to 160 and in Chromium's main branch.

## Loading

- The loader reads `window.__onGCastApiAvailable` once, when it runs, and puts a counter of its own there. So the callback goes first, and nothing else may assign that global.
- It calls back once, with `true`, after two ticks: the framework's `onload` and a call by the sender script. After a failure the tick comes too, so the callback can run without `chrome.cast`.
- `chrome.cast.initialize` fails silently.
- Joining at `setOptions` (`ORIGIN_SCOPED`) is always asynchronous, so a listener that is attached right after it misses nothing.

## Starting a session

- `CastContext.requestSession()` resolves with `null`, after `getCurrentSession()` is set and the session event went out. It can also stay pending forever: when `start()` of the Presentation API never settles, or when the session arrives without a request on record. The event comes in that second case too.
- It rejects with a string, a `chrome.cast.ErrorCode`: `cancel` for a closed picker (`NotAllowedError` or `AbortError` of the browser), `session_error` for nearly everything else. `SESSION_START_FAILED` goes out before that.
- A second request while one is pending fails with `invalid_parameter`.
- The browser wants a tap just before it, so nothing asynchronous may come between the click and the request.
- A session is `SESSION_STARTED` when the browser sent a `receiver_action` before it, and `SESSION_RESUMED` otherwise. For a session that somebody starts Chrome sends one, on Android too (`CafMediaRouteProvider.handleSessionStart`); for a joined session it does not.

## Playing

- `CastSession.getMediaSession()` is the first media without an `idleReason`, so it is `null` once a video ended. `RemotePlayer.isMediaLoaded` is no replacement: it blinks while loading.
- `RemotePlayerController` counts the commands that are unanswered. `playOrPause()` and `muteOrUnmute()` change the `RemotePlayer` at once, and `seek()` and `setVolumeLevel()` send what we put in it. As long as the count is above zero, reports of the TV do not touch the `RemotePlayer`. That keeps the bar from jumping back.
- A pause or a jump waits 10 minutes for its answer by default, and the bar stands still for that long. `chrome.cast.media.timeout` sets it to 5 seconds, after which the SDK asks the TV for its status. Volume has 3 seconds by itself.
- `ANY_CHANGE` fires for what the SDK writes to the `RemotePlayer`, and not for what we write. While a video plays, the SDK writes `currentTime` every second.
- Subtitles are not in the `RemotePlayer`, so nothing fires for them.
- A report of the TV is merged into the media session: what it leaves out stays as it was.

## The name of the TV

- `CastSession.getCastDevice().friendlyName` is the name on every platform. A browser on a computer escapes it as HTML (`base::EscapeForHTML`), which `chrome.cast.unescape` undoes.
- `RemotePlayer.displayName` is that name on Android only. On a computer it is the name of the app on the TV: "Default Media Receiver".

## Ending a session

- `SESSION_ENDED` goes out while `getCurrentSession()` still gives the session. After that it is `null`.
- A session that dropped while the TV plays on (`onclose` with `closed`, as for a phone that slept) does not clear the `RemotePlayer`. It keeps the old media and the count of unanswered commands, also in the next session, so its position and pause are wrong from then on. That is why `useCast` makes a new one after each session.
- A `RemotePlayerController` that is made while there is a session misses the media that this page loads. So it has to be there before the session.

## Joining a session that is there

- The SDK never asks a joined TV what it plays, and the Default Media Receiver reports only changes. So the media stays unknown until we send `GET_STATUS`. Seen on a real device, July 2026.
- The SDK keeps no session on disk. Whether a join works is up to the browser: `reconnect("auto-join")` at `setOptions`, and `reconnect("cast-session_<id>")` for `chrome.cast.requestSessionById(id)`. The latter shows no picker, does nothing when the browser no longer has the session, and throws before `initialize`.
- Chrome on Android accepts `cast-session_<id>` from any tab while it holds that session (`canJoinExistingSession`), and `auto-join` only from the tab and site it was started in (`canAutoJoin`). That is why a tab that was closed and opened again does not join by itself.
- **The picker restarts a TV that is playing.** Chrome on Android ends the session it holds and launches again (`CafBaseMediaRouteProvider.createRoute`, `setRelaunchIfRunning(true)`). Seen on a real device, 2026-12-28. Once Chrome dropped the session, there is no way back to a running video from the web.

## Seen on real devices

- 2026-12-28, a phone with Chrome and a Chromecast: casting works, and the bar has the name of the TV.
- July 2026: removing the `<video>` while the picker is open closes the picker, once the video has played. So the local player stays until there is a session.
- July 2026: without a `TextTrackStyle` some devices show subtitles in a monospaced font.

## Unproven

1. **Rejoining after the browser was closed.** Chrome keeps the session as long as it runs itself, so `requestSessionById` should find it.
2. **What the TV hands back.** Whether its reports have the `customData` of the request. Without it the bar comes back after a reload, but the dialog does not see that its own video is playing.
3. **Where the TV starts.** `useCast` jumps when the TV is more than 5 seconds off.
4. **Casting from a computer**, with the name of the TV.

To find a fault, open staging with `?castdebug`, do it again, and copy the log. The panel is for a phone, which has no console, and is not translated. For a rejoin: cast, close the tab, and open the site again. `rejoin` marks each attempt, and a `session state` line after it means that it worked.

## Testing without a TV

`test/e2e/tv.ts` replaces the browser's Presentation API and answers in Chromium's message formats, so Google's scripts run unchanged on top of it. It cannot show what a real receiver does.
