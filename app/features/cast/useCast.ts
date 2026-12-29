/// <reference types="chromecast-caf-sender" />
import type { MediaFile, Video } from '~/common/types';
import type { CastPlayback } from '~/features/cast/playback';

/** What a TV hands back of what it was asked to play */
type CustomData = Partial<Pick<CastPlayback, 'videoKey' | 'quality' | 'captions'>>;

/**
 * Google's Cast SDK on the Default Media Receiver. The TV is the source of truth:
 * `sync` reads what it plays off the SDK, and the one state kept here is
 * `cast.loading`, until the TV reports what it was asked to load. The key of the
 * video travels along in `customData`, so any page that joins can tell what plays.
 */

const SDK_URL = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
const MEDIA_NAMESPACE = 'urn:x-cast:com.google.cast.media';
const SUBTITLE_TRACK_ID = 1;
const SESSION_ID_KEY = 'castSessionId';

const isAvailable = ref(false);
// The device picker is open, or the picked device is still starting
const isAwaitingDevice = ref(false);
// A TV without media counts too
const isConnected = ref(false);
const castDeviceName = ref('');
const castFailed = ref(false);
const isMuted = ref(false);
const volumeLevel = ref(1);

let context: cast.framework.CastContext;
let remotePlayer: cast.framework.RemotePlayer;
let controller: cast.framework.RemotePlayerController;
let onSessionReady: ((session: cast.framework.CastSession) => void) | null = null;
let loadId = 0;
let statusRequestId = 0;
let volumeTimer: ReturnType<typeof setTimeout> | undefined;

function sync(session = context.getCurrentSession()) {
  const playback = usePlaybackStore();
  isConnected.value = !!session;
  if (!volumeTimer) {
    isMuted.value = remotePlayer.isMuted;
    volumeLevel.value = remotePlayer.volumeLevel;
  }
  if (session) {
    // The browser of a computer escapes the name as HTML
    castDeviceName.value = chrome.cast.unescape(session.getCastDevice().friendlyName);
  }
  // Until a load lands, the TV reports the video before it
  if (playback.cast?.loading) {
    return;
  }
  const media = session?.getMediaSession();
  const { videoKey = '', quality = '', captions = true } = (media?.media?.customData ?? {}) as CustomData;
  const track = media?.media?.tracks?.[0];
  // `remotePlayer` has what we asked for before the TV confirms it, `media` has not
  playback.cast = media
    ? {
      videoKey,
      title: media.media?.metadata?.title ?? '',
      url: media.media?.contentId ?? '',
      quality,
      subtitleUrl: track?.trackContentId ?? null,
      loading: false,
      position: remotePlayer.currentTime,
      duration: remotePlayer.duration,
      paused: remotePlayer.isPaused,
      captions: track ? !!media.activeTrackIds?.length : captions,
    }
    : null;
}

// A TV reports only changes, so a joined session does not know its media until it asks
function requestStatus(session: cast.framework.CastSession, retry = true) {
  if (session.getMediaSession()) {
    return;
  }
  session
    .sendMessage(MEDIA_NAMESPACE, { type: 'GET_STATUS', requestId: ++statusRequestId })
    .catch(error => castLog('GET_STATUS failed', error));
  if (retry) {
    setTimeout(() => {
      if (context.getCurrentSession() === session) {
        requestStatus(session, false);
      }
    }, 2000);
  }
}

// Joins the last session if the browser still holds it, and does nothing otherwise.
// Never fall back to the device picker, which restarts the TV and stops its video
function rejoin() {
  if (isAwaitingDevice.value || context.getCurrentSession()) {
    return;
  }
  try {
    const sessionId = localStorage.getItem(SESSION_ID_KEY);
    if (sessionId) {
      castLog('rejoin');
      chrome.cast.requestSessionById(sessionId);
    }
  }
  catch (error) {
    castLog('rejoin failed', error);
  }
}

// The SDK's player holds on to the media of a session that dropped, also in the
// next one, so each session gets its own. It has to be there before the session
function createPlayer() {
  remotePlayer = new cast.framework.RemotePlayer();
  controller = new cast.framework.RemotePlayerController(remotePlayer);
  controller.addEventListener(cast.framework.RemotePlayerEventType.ANY_CHANGE, () => sync());
}

function onSessionState({ sessionState, session }: cast.framework.SessionStateEventData) {
  castLog('session state', sessionState);
  const { SESSION_STARTED, SESSION_RESUMED, SESSION_ENDED } = cast.framework.SessionState;
  // Which of the two a new session reports depends on the browser
  if (sessionState === SESSION_STARTED || sessionState === SESSION_RESUMED) {
    try {
      localStorage.setItem(SESSION_ID_KEY, session.getSessionId());
    }
    catch {
      // Without storage a later visit cannot rejoin
    }
    onSessionReady?.(session);
    requestStatus(session);
    sync();
  }
  else if (sessionState === SESSION_ENDED) {
    // The TV will never answer a load that is under way
    loadId++;
    usePlaybackStore().cast = null;
    // The SDK still has the session until this event is over
    sync(null);
    queueMicrotask(createPlayer);
  }
}

function configure() {
  context = cast.framework.CastContext.getInstance();
  context.setOptions({
    receiverApplicationId: chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
    autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
  });
  // While a command is unanswered the SDK's player shows nothing new, by default for 10 minutes
  Object.assign(chrome.cast.media.timeout, { load: 30_000, play: 5000, pause: 5000, seek: 5000 });
  createPlayer();
  context.addEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED, onSessionState);
  isAvailable.value = true;
  castLog('cast configured', context.getCastState());

  rejoin();
  // A desktop browser that just started has not found its devices yet
  setTimeout(rejoin, 3000);
  // A phone that slept lost its session, while the TV plays on
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      rejoin();
    }
  });
}

function initCast() {
  // The SDK reads this once, when it runs, and may call it without having loaded
  window.__onGCastApiAvailable = () => {
    if (window.cast?.framework && window.chrome?.cast) {
      configure();
    }
  };
  const script = document.createElement('script');
  script.src = SDK_URL;
  document.head.append(script);
}

function requestSession() {
  isAwaitingDevice.value = true;
  return new Promise<cast.framework.CastSession>((resolve, reject) => {
    // The SDK can leave its promise pending, but always reports the session
    onSessionReady = resolve;
    context.requestSession().catch(reject);
  }).finally(() => {
    onSessionReady = null;
    isAwaitingDevice.value = false;
  });
}

function buildLoadRequest({ videoKey, title, url, quality, subtitleUrl, position, paused, captions }: CastPlayback) {
  const { media } = chrome.cast;

  // Without a style some devices show subtitles in a monospaced font
  const textTrackStyle = Object.assign(new media.TextTrackStyle(), {
    fontGenericFamily: media.TextTrackFontGenericFamily.SANS_SERIF,
    fontScale: 1,
    foregroundColor: '#FFFFFFFF',
    backgroundColor: '#00000000',
    edgeType: media.TextTrackEdgeType.OUTLINE,
    edgeColor: '#000000FF',
  });
  const mediaInfo = Object.assign(new media.MediaInfo(url, 'video/mp4'), {
    metadata: Object.assign(new media.GenericMediaMetadata(), { title }),
    customData: { videoKey, quality, captions } satisfies CustomData,
    textTrackStyle,
  });
  const request = Object.assign(new media.LoadRequest(mediaInfo), { currentTime: position, autoplay: !paused });
  if (subtitleUrl) {
    mediaInfo.tracks = [Object.assign(new media.Track(SUBTITLE_TRACK_ID, media.TrackType.TEXT), {
      trackContentId: subtitleUrl,
      trackContentType: 'text/vtt',
      subtype: media.TextTrackType.SUBTITLES,
      name: 'Subtitles',
    })];
    request.activeTrackIds = captions ? [SUBTITLE_TRACK_ID] : [];
  }
  return request;
}

async function load(session: cast.framework.CastSession, file: MediaFile, video: Video, subtitleUrl: string | null) {
  const playback = usePlaybackStore();
  const id = ++loadId;
  const videoKey = video.languageAgnosticNaturalKey;
  // Another quality or language of the video on the TV goes on as it is there
  const { position, paused, captions } = playback.cast?.videoKey === videoKey
    ? playback.cast
    : { position: playback.position, paused: false, captions: true };
  playback.cast = {
    videoKey,
    title: video.title,
    url: file.progressiveDownloadURL,
    quality: file.label,
    subtitleUrl,
    loading: true,
    position,
    duration: 0,
    paused,
    captions,
  };
  try {
    await session.loadMedia(buildLoadRequest(playback.cast));
    castLog('media loaded');
  }
  catch (error) {
    if (id === loadId) {
      throw error;
    }
  }
  finally {
    // After a failure this shows what the TV is still playing
    if (id === loadId) {
      playback.cast.loading = false;
      sync();
    }
  }
  // Some TVs ignore the position in the request
  if (id === loadId && Math.abs(remotePlayer.currentTime - position) > 5) {
    seekTo(position);
  }
}

async function castMedia(file: MediaFile, video: Video, subtitleUrl: string | null) {
  // A double tap in the menu: the SDK refuses a second request
  if (isAwaitingDevice.value) {
    return;
  }
  castFailed.value = false;
  castLog('castMedia', context.getCastState());
  try {
    // The local player plays on until there is a session, so a dismissed picker changes nothing
    const session = context.getCurrentSession() ?? await requestSession();
    await load(session, file, video, subtitleUrl);
  }
  catch (error) {
    if (error !== 'cancel') {
      castFailed.value = true;
      reportCastError('failed to start playback', error);
    }
  }
}

function togglePlay() {
  controller.playOrPause();
}

function toggleMute() {
  clearTimeout(volumeTimer);
  volumeTimer = undefined;
  controller.muteOrUnmute();
}

function setVolume(level: number) {
  // Not with the SDK's player, which waits and then sends what the TV reported in between
  context.getCurrentSession()?.setVolume(level).catch(error => castLog('volume failed', error));
  if (remotePlayer.isMuted) {
    controller.muteOrUnmute();
  }
  isMuted.value = false;
  volumeLevel.value = level;
  // The TV still has to answer, first with the steps before this one
  clearTimeout(volumeTimer);
  volumeTimer = setTimeout(() => {
    volumeTimer = undefined;
    sync();
  }, 2000);
}

function seekTo(seconds: number) {
  remotePlayer.currentTime = seconds;
  controller.seek();
  sync();
}

function toggleCaptions() {
  const media = context.getCurrentSession()?.getMediaSession();
  if (!media) {
    return;
  }
  const trackIds = media.activeTrackIds?.length ? [] : [SUBTITLE_TRACK_ID];
  media.editTracksInfo(new chrome.cast.media.EditTracksInfoRequest(trackIds), () => {
    // A TV may leave an empty list out of its answer
    media.activeTrackIds = trackIds;
    sync();
  }, error => reportCastError('switching subtitles failed', error));
}

function stopCasting() {
  context.endCurrentSession(true);
}

export function useCast() {
  return {
    isAvailable,
    isAwaitingDevice,
    isConnected,
    castDeviceName,
    castFailed,
    isMuted,
    volumeLevel,
    initCast,
    castMedia,
    togglePlay,
    toggleMute,
    setVolume,
    seekTo,
    toggleCaptions,
    stopCasting,
  };
}
