# Chromecast: what the SDK really does

Findings from the cast rewrite (PR 36, December 2026). `CLAUDE.md` → Chromecast describes the design; this file holds the evidence behind it and what is still unproven. Read it before changing `app/composables/useCast.ts`.

## Status

- Rewritten and deployed to staging. Lint, unit/component tests and the build pass.
- **Not yet confirmed on real Chromecast hardware.** Nothing here can be exercised headless.
- The old code's history is in `git log -- app/composables/useCast.ts` before `6110f06`. Its commit messages record real device observations and are worth reading alongside this.

## How to read the SDK source

The SDK is three minified scripts. The official docs are vague or misleading on exactly the points that matter, so check the source.

| Script | Role |
|---|---|
| `https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1` | Loader. Picks and loads the other two |
| `https://www.gstatic.com/cast/sdk/libs/sender/1.0/cast_framework.js` | CAF: `cast.framework.*` (`CastContext`, `CastSession`, `RemotePlayer`) |
| `https://www.gstatic.com/eureka/clank/cast_sender.js` | Legacy API: `chrome.cast.*`, built on the Presentation API. Used on Android and current desktop Chrome |

Minified names (`cb`, `Ad`, `Na`, …) change between SDK releases; the excerpts below are from December 2026.

## Findings

### Readiness

Loader:

```js
K=function(){if(J){var a=2,b=D(),e=function(){a--;0==a&&b&&b(!0)};window.__onGCastApiAvailable=e;
E("//www.gstatic.com/cast/sdk/libs/sender/1.0/cast_framework.js",G,e)}
```

It captures the page's `__onGCastApiAvailable` once (`b`), replaces the global with a counter, and calls `b(true)` after two ticks: the framework script's `onload` and the sender script's own call. The sender script makes that call on `DOMContentLoaded`/`load`, right after setting `chrome.cast.isAvailable`.

- The callback must be installed **before** the loader runs and never reassigned. Reassigning it from app code is what made the old Cast button dead on cold loads.
- On a failure path the loader calls the *counter* with `false`, and the counter ignores its argument. So a `true` callback can in theory arrive without `chrome.cast`; `configure()` checks both globals.
- `chrome.cast.initialize` has no availability check and drops its error callback. `CastContext.setOptions` passes no-op callbacks anyway. An initialize failure is silent.

### requestSession

Framework:

```js
chrome.cast.requestSession(d=>{this.cb(d);a.resolve(null)}, d=>{...a.reject(d.code)})
```

`cb` creates the `CastSession` and dispatches the session state event **before** the promise resolves. So `getCurrentSession()` is non-null when `await requestSession()` returns. The docs' "a promise to indicate session is starting" is misleading, and the old `waitForSession` helper was built on it.

Legacy layer:

```js
e.requestSession=function(a,b,c){this.M?b(new chrome.cast.Error(INVALID_PARAMETER,"Already requesting session")):
 (c=this.Ja(c),this.M=a,(new PresentationRequest(c.toString())).start().then(this.Lb.bind(this)).catch(...))}
```

- The success callback is stored in `this.M` and only called when a `new_session` message arrives: `this.M ? (this.M(a), this.M=null) : <join listener>`.
- **The promise can stay pending forever**: if `start()` never settles, or if `new_session` reaches the join listener instead. There is no timeout. That is why `castMedia` races the promise against the session event.
- While one request is pending, a second one fails at once with `invalid_parameter`.
- A dismissed picker rejects with `cancel` (`AbortError`); anything else is `session_error`.
- `start()` needs a user gesture. Keep everything between the click and `context.requestSession()` synchronous.

### Session state events

```js
const b="SESSION_STARTING"==this.u?"SESSION_STARTED":"SESSION_RESUMED";
```

`SESSION_STARTING` is only set by a receiver action (`ReceiverAction.CAST`). Without one, a session the user just started reports `SESSION_RESUMED`. Chrome on Android goes through Play Services and, as far as the source shows, sends no receiver action first. **This is the most likely cause of the old "first cast does nothing on a phone" bug**: the app entered its casting state only on `SESSION_STARTING`, so the store stayed idle, no CastBar appeared and the local player kept playing. It is inferred from the source, not confirmed on a device.

Rule: never branch on `SESSION_STARTING` or on `STARTED` versus `RESUMED`.

### RemotePlayer

- `isMediaLoaded = playerState != IDLE`. It blinks false during a load and between items. `CastSession.getMediaSession()` (first media without an `idleReason`) is the stable signal.
- `isConnected = !!session`.
- `currentTime = getEstimatedTime()`, refreshed by a 1 s timer while playing. That timer is what drives `sync()` during playback.
- `loadMedia` resolves with nothing, after the media session is registered; it rejects with the error code.

### Joining a running session

The `CastSession` constructor does not read existing media and never sends `GET_STATUS`. The media list is filled from MEDIA_STATUS broadcasts, which the Default Media Receiver sends on state changes only. After a reload (auto-join, `ORIGIN_SCOPED`) the list stays empty until the sender asks. Observed on a real device by the previous implementation; `requestStatus()` keeps that fix.

## Unverified, test these first

1. **A fresh cast on Android Chrome and desktop Chrome.** Expect the CastBar and the poster placeholder as soon as the device is picked and the session starts.
2. **Reload mid-cast.** Identity now comes from `MediaInfo.customData.videoKey`. This assumes the Default Media Receiver returns `customData` in its status. If it does not, the CastBar still returns but the dialog will not recognise its own video and will build a local player. The fallback would be to persist the key again (see the removed `castTargetKey`).
3. **A hung picker.** If the button still spins forever with no session event in the trace, `PresentationRequest.start()` itself is not settling, which the page cannot fix. Capture the trace.
4. **Handoff position.** `LoadRequest.currentTime` plus a corrective seek when the receiver is more than 5 s off.

Use `?castdebug` on staging and copy the trace from the on-screen panel.

## Reconnecting after the page went away

Reported on staging (Android, December 2026): closing the tab mid-cast and opening the site again did **not** rejoin, although `ORIGIN_SCOPED` auto-join should cover a new tab. The cause is not known; no trace was captured. What the source says:

- Auto-join is `new PresentationRequest(url).reconnect("auto-join")` at `initialize`. Whether it resolves is decided by the browser, not the SDK. Nothing in the SDK persists a session.
- `requestSessionById(id)` is `reconnect("cast-session_" + id)`: no picker, and a silent no-op when the browser does not know the session (its rejection handler is empty).
- `requestSession()` towards a device that already runs the same receiver app is expected to join the running app without restarting it. This is general Cast behaviour, not something the sender source shows. **Unverified on hardware**, and the reconnect row depends on it.

What the app does about it is in `CLAUDE.md` → Chromecast → Reconnecting on a later visit. To diagnose the missing auto-join, open staging with `?castdebug`, cast, close the tab, reopen with `?castdebug` and copy the trace: `cast configured` shows `joined` and `remembered`, and any session state event that follows shows whether the silent rejoin landed.

## Older device observations worth keeping

- Removing the live `<video>` while the device picker is open closes the picker, but only once the video has played. The local player is therefore left alone until a session exists.
- The receiver renders subtitles in a monospaced font on some devices without an explicit `TextTrackStyle`.

## Working in the cloud sandbox

- Depends on the environment's network setting. With restricted access `curl` cannot reach `gstatic.com`, `b.jw-cdn.org` or the font hosts, so `pnpm test:e2e` cannot run and `pnpm build` logs font-provider warnings (harmless). With full internet access the browser suite runs with `E2E_BROWSER_CHANNEL=chrome pnpm test:e2e`.
- The SDK scripts can still be read with a web-fetch tool. Ask targeted questions and request short verbatim excerpts; asking for the whole file fails.
- A real-browser smoke test works by intercepting `cast_sender.js` with a fake SDK through Playwright routing.
