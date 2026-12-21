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
  seek: vi.fn(),
  start(state = 'SESSION_STARTED') {
    this.session = {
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
          endCurrentSession: () => sdk.end(),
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
});

describe('useCast — readiness', () => {
  it('stays unavailable until the SDK reports itself ready, then configures once', () => {
    const { isAvailable, initCast } = useCast();
    installSdk();
    initCast();
    expect(isAvailable.value).toBe(false);

    window.dispatchEvent(new Event('castapiavailable'));
    expect(isAvailable.value).toBe(true);

    (window as unknown as CastWindow).__castApiReady = true;
    initCast();
    expect(sdk.setOptions).toHaveBeenCalledTimes(1);
  });
});

describe('useCast — casting', () => {
  it('starts a session, loads the media and mirrors the receiver into the store', async () => {
    const playback = usePlaybackStore();
    playback.setLocalReady(A);
    playback.updateLocal({ position: 42 });

    expect(await useCast().castMedia('https://example.org/a.mp4', A, 'https://example.org/a.vtt')).toBe(true);

    const request = sdk.loadMedia.mock.calls[0]![0] as { currentTime: number; media: { customData: unknown } };
    expect(request.currentTime).toBe(42);
    expect(request.media.customData).toEqual({ videoKey: 'vid-A' });
    expect(playback.cast).toEqual({ kind: 'active', videoKey: 'vid-A', position: 30, duration: 100, paused: false });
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
    expect(playback.cast.kind).toBe('idle');

    pick();
    await done;
    expect(useCast().isAwaitingDevice.value).toBe(false);
    expect(playback.isCastingVideo(A)).toBe(true);
  });

  it('treats a dismissed picker as a non-event', async () => {
    const playback = usePlaybackStore();
    sdk.requestSession.mockRejectedValue('cancel');

    expect(await useCast().castMedia('https://example.org/a.mp4', A)).toBe(false);
    expect(useCast().castError.value).toBeNull();
    expect(playback.cast.kind).toBe('idle');
  });

  it('surfaces a failed session start', async () => {
    sdk.requestSession.mockRejectedValue('session_error');

    expect(await useCast().castMedia('https://example.org/a.mp4', A)).toBe(false);
    expect(useCast().castError.value).toBe('session_error');
  });

  it('proceeds on the session event when requestSession never settles', async () => {
    sdk.requestSession.mockImplementation(() => new Promise(() => {}));

    const done = useCast().castMedia('https://example.org/a.mp4', A);
    // Chrome on Android: no receiver action, so a fresh session reports RESUMED
    sdk.start('SESSION_RESUMED');

    expect(await done).toBe(true);
    expect(usePlaybackStore().isCastingVideo(A)).toBe(true);
  });

  it('falls back to the video still on the receiver when a second load fails', async () => {
    const playback = usePlaybackStore();
    await useCast().castMedia('https://example.org/a.mp4', A);
    sdk.loadMedia.mockRejectedValue('load_failed');

    expect(await useCast().castMedia('https://example.org/b.mp4', B)).toBe(false);
    expect(useCast().castError.value).toBe('load_failed');
    expect(playback.isCastingVideo(A)).toBe(true);
  });

  it('goes idle when the session ends', async () => {
    const playback = usePlaybackStore();
    await useCast().castMedia('https://example.org/a.mp4', A);

    useCast().stopCasting();
    expect(playback.cast.kind).toBe('idle');
    expect(playback.lastCastPosition).toBe(30);
  });
});

describe('useCast — stopping', () => {
  it('abandons a load that is still in flight when the session ends', async () => {
    const playback = usePlaybackStore();
    sdk.loadMedia.mockImplementation(() => new Promise(() => {}));

    useCast().castMedia('https://example.org/a.mp4', A);
    await vi.waitFor(() => expect(playback.cast.kind).toBe('connecting'));

    useCast().stopCasting();
    expect(playback.cast.kind).toBe('idle');
  });
});

describe('useCast — joining a running session', () => {
  it('asks the receiver for its status and adopts the media it reports', () => {
    const playback = usePlaybackStore();
    sdk.start('SESSION_RESUMED');
    expect(playback.cast.kind).toBe('idle');
    expect(sdk.sendMessage).toHaveBeenCalledWith(
      'urn:x-cast:com.google.cast.media',
      expect.objectContaining({ type: 'GET_STATUS' }),
    );

    sdk.media = mediaOf('vid-B', { playerState: 'PAUSED', activeTrackIds: [] });
    sdk.onPlayerChange();

    expect(playback.cast).toEqual({ kind: 'active', videoKey: 'vid-B', position: 30, duration: 100, paused: true });
    expect(playback.isCastingVideo(B)).toBe(true);
    expect(useCast().captionsEnabled.value).toBe(false);
    expect(useCast().castDeviceName.value).toBe('Living room');
  });
});
