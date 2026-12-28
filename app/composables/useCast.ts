import type { Video } from '~/types';
import type {
  CastContextInstance,
  CastSession,
  CastWindow,
  RemotePlayer,
  RemotePlayerController,
} from '~/types/cast';

/**
 * Google Cast Web Sender SDK wrapper, on the Default Media Receiver.
 *
 * The receiver is the single source of truth: the playback store's `cast`
 * is recomputed from the session's media on every SDK event (`sync`). The only
 * state owned here is `loading`, which covers the gap between asking for a load
 * and the receiver reporting it. The video's identity travels in the media's
 * `customData`, so a session joined by a reload or a second tab describes
 * itself.
 */

const RECEIVER_APP_ID = 'CC1AD845';
const MEDIA_NAMESPACE = 'urn:x-cast:com.google.cast.media';
const SUBTITLE_TRACK_ID = 1;
const LAST_CAST_KEY = 'lastCast';
// How long past the expected end a cast is still offered. The end is only an
// estimate: a pause or seek from another device moves it without telling us
const LAST_CAST_GRACE_MS = 20 * 60_000;

/** The cast this browser last saw running, kept so a later visit can rejoin it. */
export interface LastCast {
  sessionId: string;
  device: string;
  title: string;
  expiresAt: number;
}

const isAvailable = ref(false);
// The device picker is open, or the picked device is still starting
const isAwaitingDevice = ref(false);
const castError = ref<string | null>(null);
const isMuted = ref(false);
const volumeLevel = ref(1);
const canSeek = ref(false);
const canPause = ref(false);
const castDeviceName = ref('');
const castTitle = ref('');
const hasCaptions = ref(false);
const captionsEnabled = ref(false);
const lastCast = ref<LastCast | null>(null);
// A session exists, with or without media: the receiver app is up on a device
const isConnected = ref(false);

let context: CastContextInstance | null = null;
let remotePlayer: RemotePlayer | null = null;
let controller: RemotePlayerController | null = null;
// A newer castMedia call supersedes an older one that is still in flight
let loadId = 0;
let loading = false;
let onSessionReady: ((session: CastSession) => void) | null = null;
let statusRequestId = 0;

function castWindow() {
  return window as unknown as CastWindow;
}

function currentMedia() {
  return context?.getCurrentSession()?.getMediaSession() ?? null;
}

function forgetCast() {
  lastCast.value = null;
  try {
    localStorage.removeItem(LAST_CAST_KEY);
  }
  catch {
    // Storage is unavailable, so nothing was kept
  }
}

function rememberCast(sessionId: string, remainingSeconds: number) {
  const next: LastCast = {
    sessionId,
    device: castDeviceName.value,
    title: castTitle.value,
    expiresAt: Date.now() + remainingSeconds * 1000 + LAST_CAST_GRACE_MS,
  };
  const previous = lastCast.value;
  // sync() runs every second while playing, and the expected end barely moves
  if (
    previous?.sessionId === next.sessionId
    && previous.device === next.device
    && previous.title === next.title
    && Math.abs(previous.expiresAt - next.expiresAt) < 15_000
  ) {
    return;
  }
  lastCast.value = next;
  try {
    localStorage.setItem(LAST_CAST_KEY, JSON.stringify(next));
  }
  catch {
    // Storage is unavailable; the cast just cannot be offered on a later visit
  }
}

function restoreLastCast() {
  try {
    const stored = JSON.parse(localStorage.getItem(LAST_CAST_KEY) ?? 'null') as LastCast | null;
    if (stored && stored.expiresAt > Date.now()) {
      lastCast.value = stored;
      setTimeout(() => {
        if (!usePlaybackStore().cast) {
          forgetCast();
        }
      }, stored.expiresAt - Date.now());
    }
    else {
      forgetCast();
    }
  }
  catch {
    forgetCast();
  }
}

function sync(sessionEnded = false) {
  if (!remotePlayer) {
    return;
  }
  const playback = usePlaybackStore();
  isMuted.value = remotePlayer.isMuted;
  volumeLevel.value = remotePlayer.volumeLevel;
  canSeek.value = remotePlayer.canSeek;
  canPause.value = remotePlayer.canPause;
  castDeviceName.value = remotePlayer.displayName || castDeviceName.value;
  isConnected.value = !sessionEnded && !!context?.getCurrentSession();
  // The receiver still reports the previous media (or none) until the load lands
  if (loading) {
    return;
  }
  const media = sessionEnded ? null : currentMedia();
  if (!media) {
    // The video finished or was stopped on the receiver. A session that ends
    // may only be this sender losing its connection, so that keeps the offer
    if (playback.cast && !sessionEnded) {
      forgetCast();
    }
    playback.cast = null;
    return;
  }
  castTitle.value = media.media?.metadata?.title ?? '';
  hasCaptions.value = !!media.media?.tracks?.length;
  captionsEnabled.value = !!media.activeTrackIds?.length;
  playback.cast = {
    videoKey: media.media?.customData?.videoKey ?? '',
    loading: false,
    position: media.getEstimatedTime(),
    duration: media.media?.duration ?? 0,
    paused: media.playerState === 'PAUSED',
  };
  const session = context?.getCurrentSession();
  if (session) {
    rememberCast(session.getSessionId(), playback.cast.paused ? 0 : playback.cast.duration - playback.cast.position);
  }
}

// A joined session only learns about its media from MEDIA_STATUS broadcasts,
// which the receiver sends on state changes alone; a paused or steadily playing
// receiver stays silent until it is asked
function requestStatus(session: CastSession, retry = true) {
  if (session.getMediaSession()) {
    return;
  }
  session
    .sendMessage(MEDIA_NAMESPACE, { type: 'GET_STATUS', requestId: ++statusRequestId })
    .catch(error => castLog('GET_STATUS failed', errorCodeOf(error)));
  if (retry) {
    setTimeout(() => {
      if (context?.getCurrentSession() === session) {
        requestStatus(session, false);
      }
    }, 2000);
  }
}

function configure() {
  const w = castWindow();
  if (context || !w.cast?.framework || !w.chrome?.cast) {
    return;
  }
  try {
    const { framework } = w.cast;
    const instance = framework.CastContext.getInstance();
    instance.setOptions({
      receiverApplicationId: RECEIVER_APP_ID,
      autoJoinPolicy: w.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
    });
    context = instance;
    isAvailable.value = true;

    remotePlayer = new framework.RemotePlayer();
    controller = new framework.RemotePlayerController(remotePlayer);
    controller.addEventListener(framework.RemotePlayerEventType.ANY_CHANGE, () => sync());

    const { SESSION_STARTED, SESSION_RESUMED, SESSION_START_FAILED, SESSION_ENDED } = framework.SessionState;
    instance.addEventListener(framework.CastContextEventType.SESSION_STATE_CHANGED, event => {
      castLog('session state', event.sessionState);
      const session = instance.getCurrentSession();
      // A session the user just started reports RESUMED rather than STARTED
      // when the browser sends no receiver action first (Chrome on Android)
      if (session && (event.sessionState === SESSION_STARTED || event.sessionState === SESSION_RESUMED)) {
        onSessionReady?.(session);
        requestStatus(session);
      }
      const ended = event.sessionState === SESSION_ENDED || event.sessionState === SESSION_START_FAILED;
      if (ended) {
        // Abandon a load the receiver will never answer
        loadId++;
        loading = false;
      }
      sync(ended);
    });

    // Auto-join can finish before the listener above is attached
    const session = instance.getCurrentSession();
    restoreLastCast();
    castLog('cast configured', { castState: instance.getCastState(), joined: !!session, remembered: !!lastCast.value });
    if (session) {
      requestStatus(session);
      sync();
    }
    else if (lastCast.value) {
      instance.requestSessionById(lastCast.value.sessionId);
    }
  }
  catch (error) {
    reportCastError('configuring the Cast context failed', error);
  }
}

// window.__onGCastApiAvailable belongs to the inline stub in nuxt.config.ts:
// the SDK loader captures it once and calls it when both of its scripts are
// ready. The stub records that and raises this event; nothing else may assign
// the global.
function initCast() {
  if (castWindow().__castApiReady) {
    configure();
  }
  else {
    window.addEventListener('castapiavailable', configure, { once: true });
  }
}

/** Open the device picker and resolve with the session it starts. */
function requestSession(): Promise<CastSession> {
  isAwaitingDevice.value = true;
  return new Promise<CastSession>((resolve, reject) => {
    // Whichever reports the session first wins: the promise, or the session
    // event when the SDK hands the new session to its join listener instead
    onSessionReady = resolve;
    context!.requestSession().then(code => {
      const session = context!.getCurrentSession();
      if (code || !session) {
        reject(new CastError(code || 'session_error'));
      }
      else {
        resolve(session);
      }
    }, reject);
  }).finally(() => {
    onSessionReady = null;
    isAwaitingDevice.value = false;
  });
}

/**
 * Rejoin the cast from an earlier visit without loading anything: picking a
 * device that still runs the receiver joins it, and the receiver then reports
 * what it is playing.
 */
async function reconnect() {
  if (!context) {
    return;
  }
  castError.value = null;
  castLog('reconnect', { hasSession: !!context.getCurrentSession() });
  try {
    requestStatus(context.getCurrentSession() ?? await requestSession());
    // Nothing was playing there any more
    setTimeout(() => {
      if (!usePlaybackStore().cast) {
        forgetCast();
      }
    }, 6000);
  }
  catch (error) {
    const code = errorCodeOf(error);
    if (code !== 'cancel') {
      reportCastError('failed to reconnect', error);
      castError.value = code;
    }
  }
}

function buildLoadRequest(videoUrl: string, video: Video, subtitleUrl: string | null, startTime: number) {
  const { media } = castWindow().chrome!.cast;

  const mediaInfo = new media.MediaInfo(videoUrl, 'video/mp4');
  mediaInfo.metadata = new media.GenericMediaMetadata();
  mediaInfo.metadata.title = video.title;
  mediaInfo.customData = { videoKey: video.languageAgnosticNaturalKey };

  // Without an explicit style the receiver renders subtitles in a monospaced
  // font on some devices
  const style = new media.TextTrackStyle();
  style.fontGenericFamily = media.TextTrackFontGenericFamily.SANS_SERIF;
  style.fontScale = 1;
  style.foregroundColor = '#FFFFFFFF';
  style.backgroundColor = '#00000000';
  style.edgeType = media.TextTrackEdgeType.OUTLINE;
  style.edgeColor = '#000000FF';
  mediaInfo.textTrackStyle = style;

  const request = new media.LoadRequest(mediaInfo);
  request.currentTime = startTime;
  if (subtitleUrl) {
    const track = new media.Track(SUBTITLE_TRACK_ID, media.TrackType.TEXT);
    track.trackContentId = subtitleUrl;
    track.trackContentType = 'text/vtt';
    track.subtype = media.TextTrackType.SUBTITLES;
    track.name = 'Subtitles';
    mediaInfo.tracks = [track];
    request.activeTrackIds = [SUBTITLE_TRACK_ID];
  }
  return request;
}

/**
 * Cast a video file, continuing from the local player's position. The local
 * player is left alone until a session exists, so a dismissed device picker
 * changes nothing.
 */
async function castMedia(videoUrl: string, video: Video, subtitleUrl: string | null = null): Promise<boolean> {
  if (!context) {
    return false;
  }
  const playback = usePlaybackStore();
  const id = ++loadId;
  castError.value = null;
  castLog('castMedia', { hasSession: !!context.getCurrentSession(), castState: context.getCastState() });
  try {
    const session = context.getCurrentSession() ?? await requestSession();
    const videoKey = video.languageAgnosticNaturalKey;
    // A recast of the video already on the receiver (another quality) continues from there
    const startTime = playback.cast?.videoKey === videoKey ? playback.cast.position : playback.position;
    loading = true;
    castTitle.value = video.title;
    playback.cast = { videoKey, loading: true, position: startTime, duration: 0, paused: false };

    await session.loadMedia(buildLoadRequest(videoUrl, video, subtitleUrl, startTime));
    castLog('media loaded');
    if (id === loadId) {
      loading = false;
      sync();
      // Some receivers ignore LoadRequest.currentTime
      if (startTime > 5 && Math.abs((currentMedia()?.getEstimatedTime() ?? startTime) - startTime) > 5) {
        seekTo(startTime);
      }
    }
    return true;
  }
  catch (error) {
    const code = errorCodeOf(error);
    // A dismissed device picker is not a failure, nor is a load a newer one replaced
    if (code !== 'cancel' && id === loadId) {
      reportCastError('failed to start playback', error);
      castError.value = code;
    }
    return false;
  }
  finally {
    // On failure this falls back to whatever the receiver is still playing
    if (id === loadId && loading) {
      loading = false;
      sync();
    }
  }
}

function clearCastError() {
  castError.value = null;
}

function togglePlay() {
  controller?.playOrPause();
}

function toggleMute() {
  controller?.muteOrUnmute();
}

function setVolume(level: number) {
  if (remotePlayer && controller) {
    remotePlayer.volumeLevel = level;
    controller.setVolumeLevel();
  }
}

function seekTo(seconds: number) {
  if (remotePlayer && controller) {
    const duration = currentMedia()?.media?.duration || Infinity;
    remotePlayer.currentTime = Math.min(Math.max(seconds, 0), duration);
    controller.seek();
  }
}

function skip(deltaSeconds: number) {
  seekTo((currentMedia()?.getEstimatedTime() ?? 0) + deltaSeconds);
}

function toggleCaptions() {
  const media = currentMedia();
  if (!media || !hasCaptions.value) {
    return;
  }
  const enable = !captionsEnabled.value;
  const request = new (castWindow().chrome!.cast.media.EditTracksInfoRequest)(enable ? [SUBTITLE_TRACK_ID] : []);
  media.editTracksInfo(
    request,
    () => {
      captionsEnabled.value = enable;
    },
    error => reportCastError('switching captions failed', error),
  );
}

function stopCasting() {
  forgetCast();
  context?.endCurrentSession(true);
}

export function useCast() {
  return {
    isAvailable,
    isAwaitingDevice,
    isConnected,
    lastCast,
    reconnect,
    forgetCast,
    castError,
    clearCastError,
    isMuted,
    volumeLevel,
    canSeek,
    canPause,
    castDeviceName,
    castTitle,
    hasCaptions,
    captionsEnabled,
    initCast,
    castMedia,
    togglePlay,
    toggleMute,
    setVolume,
    seekTo,
    skip,
    toggleCaptions,
    stopCasting,
  };
}
