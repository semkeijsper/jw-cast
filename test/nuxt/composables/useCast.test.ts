import type { CastSession, CastWindow, MediaSession } from '~/types/cast';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCast } from '~/composables/useCast';
import { usePlaybackStore } from '~/stores/playback';
import { makeVideo } from '../../fixtures';

/**
 * Fake Cast SDK. `useCast` keeps its wiring at module level, so the context is
 * configured once (in the readiness spec) and every later spec drives the same
 * instance through `sdk`.
 */

const A = makeVideo('vid-A');
const B = makeVideo('vid-B');

function mediaOf(videoKey: string, patch: Partial<MediaSession> = {}): MediaSession {
  return {
    editTracksInfo: (_request, onSuccess) => onSuccess(),
    getEstimatedTime: () => 30,
    activeTrackIds: [1],
    playerState: 'PLAYING',
    media: { metadata: { title: videoKey }, tracks: [{} as never], duration: 100, customData: { videoKey } },
    ...patch,
  };
}

const sdk = {
  session: null as CastSession | null,
  media: null as MediaSession | null,
  onSessionState: (_event: { sessionState: string }) => {},
  onPlayerChange: () => {},
  requestSession: vi.fn(async (): Promise<string | null> => null),
  loadMedia: vi.fn(async (_request: unknown) => {}),
  sendMessage: vi.fn(async (_namespace: string, _message: unknown) => {}),
  setOptions: vi.fn(),
  requestSessionById: vi.fn(),
  endCurrentSession: vi.fn(),
  seek: vi.fn(),
  start(state = 'SESSION_STARTED') {
    this.session = {
      getSessionId: () => 'session-1',
      loadMedia: request => this.loadMedia(request),
      getMediaSession: () => this.media,
      sendMessage: (namespace, message) => this.sendMessage(namespace, message),
    };
    this.onSessionState({ sessionState: state });
  },
  end() {
    this.session = null;
    this.media = null;
    this.onSessionState({ sessionState: 'SESSION_ENDED' });
  },
};

function installSdk() {
  const w = window as unknown as CastWindow;
  const plain = class {} as never;
  w.cast = {
    framework: {
      CastContext: {
        getInstance: () => ({
          setOptions: sdk.setOptions,
          requestSession: () => sdk.requestSession(),
          getCurrentSession: () => sdk.session,
          endCurrentSession: () => sdk.endCurrentSession(),
          getCastState: () => 'NOT_CONNECTED',
          addEventListener: (_type, handler) => {
            sdk.onSessionState = handler;
          },
        }),
      },
      RemotePlayer: class {
        isMuted = false;
        volumeLevel = 1;
        currentTime = 0;
        duration = 0;
        canSeek = true;
        canPause = true;
        displayName = 'Living room';
      } as never,
      RemotePlayerController: class {
        addEventListener(_type: string, handler: () => void) {
          sdk.onPlayerChange = handler;
        }

        seek() {
          sdk.seek();
        }
      } as never,
      RemotePlayerEventType: { ANY_CHANGE: 'anyChanged' },
      CastContextEventType: { SESSION_STATE_CHANGED: 'sessionstatechanged' },
      SessionState: {
        SESSION_STARTED: 'SESSION_STARTED',
        SESSION_START_FAILED: 'SESSION_START_FAILED',
        SESSION_ENDED: 'SESSION_ENDED',
        SESSION_RESUMED: 'SESSION_RESUMED',
      },
    },
  };
  w.chrome = {
    cast: {
      media: {
        MediaInfo: class {
          constructor(public contentId: string) {}
        } as never,
        LoadRequest: class {
          constructor(public media: unknown) {}
        } as never,
        Track: plain,
        TrackType: { TEXT: 'TEXT' },
        TextTrackType: { SUBTITLES: 'SUBTITLES' },
        TextTrackStyle: plain,
        TextTrackFontGenericFamily: { SANS_SERIF: 'SANS_SERIF' },
        TextTrackEdgeType: { OUTLINE: 'OUTLINE' },
        EditTracksInfoRequest: plain,
        GenericMediaMetadata: plain,
      },
      AutoJoinPolicy: { ORIGIN_SCOPED: 'origin_scoped' },
      requestSessionById: (id: string) => sdk.requestSessionById(id),
    },
  };
}

beforeEach(() => {
  setActivePinia(createPinia());
  sdk.session = null;
  sdk.media = null;
  sdk.requestSession.mockReset().mockImplementation(async () => {
    sdk.start();
    return null;
  });
  sdk.loadMedia.mockReset().mockImplementation(async () => {
    sdk.media = mediaOf('vid-A');
  });
  sdk.sendMessage.mockReset().mockResolvedValue(undefined);
  sdk.requestSessionById.mockReset();
  sdk.endCurrentSession.mockReset().mockImplementation(() => sdk.end());
});

describe('useCast — readiness', () => {
  it('stays unavailable until the SDK reports itself ready, then configures once', () => {
    const { isAvailable, initCast } = useCast();
    localStorage.setItem('lastCast', JSON.stringify({ sessionId: 'earlier', expiresAt: Date.now() + 60_000 }));
    installSdk();
    initCast();
    expect(isAvailable.value).toBe(false);

    window.dispatchEvent(new Event('castapiavailable'));
    expect(isAvailable.value).toBe(true);

    (window as unknown as CastWindow).__castApiReady = true;
    initCast();
    expect(sdk.setOptions).toHaveBeenCalledTimes(1);

    // The cast remembered from an earlier visit is rejoined without a picker
    expect(sdk.requestSessionById).toHaveBeenCalledWith('earlier');
  });
});

describe('useCast — casting', () => {
  it('starts a session, loads the media and mirrors the receiver into the store', async () => {
    const playback = usePlaybackStore();
    playback.position = 42;

    expect(await useCast().castMedia('https://example.org/a.mp4', A, 'https://example.org/a.vtt')).toBe(true);

    const request = sdk.loadMedia.mock.calls[0]![0] as { currentTime: number; media: { customData: unknown } };
    expect(request.currentTime).toBe(42);
    expect(request.media.customData).toEqual({ videoKey: 'vid-A' });
    expect(playback.cast).toEqual({ videoKey: 'vid-A', loading: false, position: 30, duration: 100, paused: false });
    expect(useCast().captionsEnabled.value).toBe(true);
    // The receiver reported 0:30 for a load that asked for 0:42
    expect(sdk.seek).toHaveBeenCalledTimes(1);
  });

  it('leaves local playback alone while the device picker is open', async () => {
    const playback = usePlaybackStore();
    let pick = () => {};
    sdk.requestSession.mockImplementation(() => new Promise(resolve => {
      pick = () => {
        sdk.start();
        resolve(null);
      };
    }));

    const done = useCast().castMedia('https://example.org/a.mp4', A);
    expect(useCast().isAwaitingDevice.value).toBe(true);
    expect(playback.cast).toBeNull();

    pick();
    await done;
    expect(useCast().isAwaitingDevice.value).toBe(false);
    expect(playback.cast).toMatchObject({ videoKey: 'vid-A', loading: false });
  });

  it('treats a dismissed picker as a non-event', async () => {
    const playback = usePlaybackStore();
    sdk.requestSession.mockRejectedValue('cancel');

    expect(await useCast().castMedia('https://example.org/a.mp4', A)).toBe(false);
    expect(useCast().castError.value).toBeNull();
    expect(playback.cast).toBeNull();
  });

  it('surfaces a failed session start', async () => {
    // The SDK raises the failed state before it rejects
    sdk.requestSession.mockImplementation(async () => {
      sdk.onSessionState({ sessionState: 'SESSION_START_FAILED' });
      throw 'session_error';
    });

    expect(await useCast().castMedia('https://example.org/a.mp4', A)).toBe(false);
    expect(useCast().castError.value).toBe('session_error');
  });

  it('proceeds on the session event when requestSession never settles', async () => {
    sdk.requestSession.mockImplementation(() => new Promise(() => {}));

    const done = useCast().castMedia('https://example.org/a.mp4', A);
    // Chrome on Android: no receiver action, so a fresh session reports RESUMED
    sdk.start('SESSION_RESUMED');

    expect(await done).toBe(true);
    expect(usePlaybackStore().cast).toMatchObject({ videoKey: 'vid-A', loading: false });
  });

  it('falls back to the video still on the receiver when a second load fails', async () => {
    const playback = usePlaybackStore();
    await useCast().castMedia('https://example.org/a.mp4', A);
    sdk.loadMedia.mockRejectedValue('load_failed');

    expect(await useCast().castMedia('https://example.org/b.mp4', B)).toBe(false);
    expect(useCast().castError.value).toBe('load_failed');
    expect(playback.cast).toMatchObject({ videoKey: 'vid-A', loading: false });
  });

  it('goes idle when the session ends', async () => {
    const playback = usePlaybackStore();
    await useCast().castMedia('https://example.org/a.mp4', A);

    useCast().stopCasting();
    expect(playback.cast).toBeNull();
  });
});

describe('useCast — stopping', () => {
  it('abandons a load that is still in flight when the session ends', async () => {
    const playback = usePlaybackStore();
    sdk.loadMedia.mockImplementation(() => new Promise(() => {}));

    useCast().castMedia('https://example.org/a.mp4', A);
    await vi.waitFor(() => expect(playback.cast?.loading).toBe(true));

    useCast().stopCasting();
    expect(playback.cast).toBeNull();
  });
});

describe('useCast — joining a running session', () => {
  it('asks the receiver for its status and adopts the media it reports', () => {
    const playback = usePlaybackStore();
    sdk.start('SESSION_RESUMED');
    expect(playback.cast).toBeNull();
    expect(sdk.sendMessage).toHaveBeenCalledWith(
      'urn:x-cast:com.google.cast.media',
      expect.objectContaining({ type: 'GET_STATUS' }),
    );

    sdk.media = mediaOf('vid-B', { playerState: 'PAUSED', activeTrackIds: [] });
    sdk.onPlayerChange();

    expect(playback.cast).toEqual({ videoKey: 'vid-B', loading: false, position: 30, duration: 100, paused: true });
    expect(useCast().captionsEnabled.value).toBe(false);
    expect(useCast().castDeviceName.value).toBe('Living room');
  });
});

describe('useCast — rejoining an earlier cast', () => {
  it('remembers a running cast with its expected end, and forgets it once it is stopped', async () => {
    await useCast().castMedia('https://example.org/a.mp4', A);

    const remembered = JSON.parse(localStorage.getItem('lastCast')!);
    expect(remembered.sessionId).toBe('session-1');
    // 70 s of video left, plus the 20 minute grace
    expect(remembered.expiresAt - Date.now()).toBeGreaterThan(20 * 60_000);
    expect(remembered.expiresAt - Date.now()).toBeLessThan(22 * 60_000);

    // The receiver keeps reporting for a moment after a stop is asked for
    sdk.endCurrentSession.mockImplementation(() => {});
    useCast().stopCasting();
    sdk.onPlayerChange();
    expect(localStorage.getItem('lastCast')).toBeNull();

    sdk.end();
    expect(localStorage.getItem('lastCast')).toBeNull();
  });

  it('rejoins without a picker when the page comes back after the session dropped', async () => {
    await useCast().castMedia('https://example.org/a.mp4', A);
    sdk.requestSession.mockClear();

    sdk.end();
    expect(usePlaybackStore().cast).toBeNull();
    document.dispatchEvent(new Event('visibilitychange'));

    expect(sdk.requestSessionById).toHaveBeenCalledWith('session-1');
    expect(sdk.requestSession).not.toHaveBeenCalled();
  });

  it('leaves a session that exists alone', async () => {
    await useCast().castMedia('https://example.org/a.mp4', A);

    document.dispatchEvent(new Event('visibilitychange'));
    expect(sdk.requestSessionById).not.toHaveBeenCalled();
  });

  it('gives up on a cast that should have ended long ago', async () => {
    await useCast().castMedia('https://example.org/a.mp4', A);
    sdk.end();

    vi.useFakeTimers({ now: Date.now() + 60 * 60_000 });
    document.dispatchEvent(new Event('visibilitychange'));
    vi.useRealTimers();

    expect(sdk.requestSessionById).not.toHaveBeenCalled();
    expect(localStorage.getItem('lastCast')).toBeNull();
  });

  it('forgets the cast when the video finishes, and stays connected so it can be stopped', async () => {
    await useCast().castMedia('https://example.org/a.mp4', A);

    sdk.media = null;
    sdk.onPlayerChange();
    expect(localStorage.getItem('lastCast')).toBeNull();
    expect(useCast().isConnected.value).toBe(true);

    useCast().stopCasting();
    expect(useCast().isConnected.value).toBe(false);
  });
});

describe('useCast — overlapping loads', () => {
  it('does not report a load that a newer one replaced', async () => {
    let failFirst = (_reason: string) => {};
    sdk.loadMedia.mockImplementationOnce(() => new Promise((_resolve, reject) => {
      failFirst = reject;
    }));

    const first = useCast().castMedia('https://example.org/a.mp4', A);
    await vi.waitFor(() => expect(sdk.loadMedia).toHaveBeenCalledTimes(1));
    const second = useCast().castMedia('https://example.org/a-720.mp4', A);
    failFirst('load_cancelled');

    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(useCast().castError.value).toBeNull();
  });
});
